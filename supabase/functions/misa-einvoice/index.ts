// Supabase Edge Function: misa-einvoice
// Backend proxy bảo mật kết nối Cổng MISA meInvoice v2 và MISA eSign Cloud HSM.
//
// Nguyên tắc bảo mật:
//  - Bắt buộc JWT của người dùng đăng nhập; tenant_id và vai trò lấy từ DB,
//    KHÔNG tin bất kỳ tenant/config nào trình duyệt gửi lên.
//  - Mật khẩu MISA được đọc từ Supabase Vault qua RPC get_einvoice_credentials
//    (chỉ service_role gọi được), không bao giờ trả về trình duyệt.
//  - Dữ liệu hóa đơn (số tiền, người mua, dòng hàng) được đọc từ DB.
//  - Chỉ đánh dấu hóa đơn "issued" khi MISA trả về số hóa đơn thật.
//    Không có chế độ "giả lập" sinh số ngẫu nhiên.
//
// Biến môi trường:
//  - SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: Supabase tự cung cấp.
//  - ALLOWED_ORIGINS (tùy chọn): danh sách origin, phân tách bằng dấu phẩy,
//    ví dụ "https://erp.example.com,http://localhost:5173". Bỏ trống = '*'.
//  - MISA_SANDBOX_BASE_URL / MISA_PRODUCTION_BASE_URL (tùy chọn).

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.89.0'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const MISA_SANDBOX_BASE_URL = Deno.env.get('MISA_SANDBOX_BASE_URL') ?? 'https://testapi.meinvoice.vn'
const MISA_PRODUCTION_BASE_URL = Deno.env.get('MISA_PRODUCTION_BASE_URL') ?? 'https://api.meinvoice.vn'
const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

type Role = 'admin' | 'manager' | 'staff' | 'guest' | 'customer'

interface Caller {
  userId: string
  tenantId: string
  role: Role
}

interface MisaCredentials {
  tax_code: string
  username: string
  password: string | null
  app_id: string | null
  is_sandbox: boolean
  invoice_series: string
  invoice_template_code: string
  esign_type: string
  esign_serial: string | null
  // Người bán (tenant_einvoice_configs.legal_name / legal_address, migration 013)
  legal_name: string | null
  legal_address: string | null
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

// -----------------------------------------------------------------------------
// HTTP helpers
// -----------------------------------------------------------------------------
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const allowOrigin =
    ALLOWED_ORIGINS.length === 0 ? '*' : ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0]
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  })
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

// -----------------------------------------------------------------------------
// Auth: who is calling, which tenant, which role
// -----------------------------------------------------------------------------
async function authenticate(req: Request, admin: SupabaseClient): Promise<Caller> {
  const authHeader = req.headers.get('Authorization') ?? ''
  const jwt = authHeader.replace(/^Bearer\s+/i, '')
  if (!jwt) throw new HttpError(401, 'Thiếu thông tin đăng nhập')

  const { data: userData, error: userError } = await admin.auth.getUser(jwt)
  if (userError || !userData?.user) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn')

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, role, tenant_id, tenant:tenants(is_locked)')
    .eq('id', userData.user.id)
    .single()

  if (profileError || !profile) throw new HttpError(403, 'Không tìm thấy hồ sơ người dùng')
  if (!profile.tenant_id) throw new HttpError(403, 'Tài khoản chưa thuộc doanh nghiệp nào')

  const role = profile.role as Role
  const tenant = Array.isArray(profile.tenant) ? profile.tenant[0] : profile.tenant
  if (tenant?.is_locked && role !== 'admin') throw new HttpError(403, 'Doanh nghiệp đang bị khóa')

  return { userId: profile.id, tenantId: profile.tenant_id, role }
}

function requireRole(caller: Caller, roles: Role[], message: string) {
  if (!roles.includes(caller.role)) throw new HttpError(403, message)
}

async function loadCredentials(admin: SupabaseClient, tenantId: string): Promise<MisaCredentials | null> {
  const { data, error } = await admin.rpc('get_einvoice_credentials', { p_tenant_id: tenantId })
  if (error) throw new HttpError(500, `Không đọc được cấu hình MISA: ${error.message}`)
  if (!data) return null
  return {
    tax_code: str(data.tax_code),
    username: str(data.username),
    password: data.password ?? null,
    app_id: str(data.app_id) || null,
    is_sandbox: data.is_sandbox ?? true,
    invoice_series: str(data.invoice_series) || 'C26TML',
    invoice_template_code: str(data.invoice_template_code) || '1/001',
    esign_type: str(data.esign_type) || 'hsm_cloud',
    esign_serial: str(data.esign_serial) || null,
    legal_name: str(data.legal_name) || null,
    legal_address: str(data.legal_address) || null,
  }
}

// -----------------------------------------------------------------------------
// MISA API
// -----------------------------------------------------------------------------
function misaBaseUrl(creds: MisaCredentials): string {
  return creds.is_sandbox ? MISA_SANDBOX_BASE_URL : MISA_PRODUCTION_BASE_URL
}

async function getMisaAccessToken(creds: MisaCredentials): Promise<string> {
  if (!creds.tax_code || !creds.username || !creds.password) {
    throw new HttpError(400, 'Thiếu Mã số thuế, Tài khoản hoặc Mật khẩu meInvoice')
  }
  if (!creds.is_sandbox && !creds.app_id) {
    throw new HttpError(400, 'Môi trường Production yêu cầu AppID do MISA cấp')
  }

  const res = await fetch(`${misaBaseUrl(creds)}/api/v2/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: creds.username,
      password: creds.password,
      taxcode: creds.tax_code,
      appid: creds.app_id ?? '',
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new HttpError(502, `MISA từ chối xác thực (${res.status}): ${text || 'Sai tài khoản/mật khẩu/AppID'}`)
  }

  const body = await res.json().catch(() => null)
  const token = body?.token || body?.access_token || body?.data?.token || body?.Data?.Token
  if (!token) throw new HttpError(502, 'MISA không trả về token xác thực')
  return String(token)
}

function pick(obj: any, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = obj?.[key] ?? obj?.data?.[key] ?? obj?.Data?.[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value)
  }
  return null
}

// -----------------------------------------------------------------------------
// Actions
// -----------------------------------------------------------------------------
async function testConnection(admin: SupabaseClient, caller: Caller, body: any) {
  requireRole(caller, ['manager', 'admin'], 'Chỉ quản lý doanh nghiệp mới được kiểm tra kết nối MISA')

  const stored = await loadCredentials(admin, caller.tenantId)
  const input = body?.credentials ?? {}

  // Cho phép thử thông tin chưa lưu; mật khẩu bỏ trống = dùng mật khẩu đã lưu.
  const creds: MisaCredentials = {
    tax_code: str(input.tax_code) || stored?.tax_code || '',
    username: str(input.username) || stored?.username || '',
    password: (typeof input.password === 'string' && input.password) || stored?.password || null,
    app_id: str(input.app_id) || stored?.app_id || null,
    is_sandbox: typeof input.is_sandbox === 'boolean' ? input.is_sandbox : stored?.is_sandbox ?? true,
    invoice_series: stored?.invoice_series ?? 'C26TML',
    invoice_template_code: stored?.invoice_template_code ?? '1/001',
    esign_type: stored?.esign_type ?? 'hsm_cloud',
    esign_serial: stored?.esign_serial ?? null,
    legal_name: stored?.legal_name ?? null,
    legal_address: stored?.legal_address ?? null,
  }

  await getMisaAccessToken(creds)

  return {
    success: true,
    message: creds.is_sandbox
      ? 'Kết nối MISA meInvoice (môi trường thử nghiệm) thành công!'
      : 'Xác thực tài khoản MISA meInvoice (Production) thành công!',
    details: {
      mode: creds.is_sandbox ? 'sandbox' : 'production',
      testedAt: new Date().toISOString(),
    },
  }
}

async function publishInvoice(admin: SupabaseClient, caller: Caller, body: any) {
  requireRole(caller, ['staff', 'manager', 'admin'], 'Bạn không có quyền phát hành hóa đơn điện tử')

  const invoiceId = str(body?.invoiceId)
  if (!invoiceId) throw new HttpError(400, 'Thiếu mã hóa đơn')

  const creds = await loadCredentials(admin, caller.tenantId)
  if (!creds) throw new HttpError(400, 'Doanh nghiệp chưa cấu hình kết nối MISA meInvoice')

  // Khóa hóa đơn ở trạng thái "processing" (nguyên tử) để chống phát hành 2 lần.
  const { data: invoice, error: claimError } = await admin
    .from('invoices')
    .update({ einvoice_status: 'processing', einvoice_last_error: null })
    .eq('id', invoiceId)
    .eq('tenant_id', caller.tenantId)
    .neq('status', 'void')
    .or('einvoice_status.is.null,einvoice_status.in.(not_issued,failed)')
    .select('*')
    .maybeSingle()

  if (claimError) throw new HttpError(500, `Không thể khóa hóa đơn: ${claimError.message}`)
  if (!invoice) {
    throw new HttpError(409, 'Hóa đơn không tồn tại, đã bị hủy, đã phát hành hoặc đang được phát hành')
  }

  try {
    let items: Array<{ quantity: number; unit_price: number; product: { name: string; unit: string } | null }> = []
    if (invoice.order_id) {
      const { data: orderItems, error: itemsError } = await admin
        .from('order_items')
        .select('quantity, unit_price, product:products(name, unit)')
        .eq('order_id', invoice.order_id)
      if (itemsError) throw new HttpError(500, `Không đọc được dòng hàng: ${itemsError.message}`)
      items = (orderItems ?? []) as any
    }

    const taxRate = Number(invoice.tax_rate ?? 0)
    const totalAmount = Number(invoice.total_amount ?? 0)
    const taxAmount = Number(invoice.tax_amount ?? 0)
    const subtotal = totalAmount - taxAmount
    if (!(totalAmount > 0)) throw new HttpError(400, 'Tổng tiền hóa đơn phải lớn hơn 0')
    if (!str(invoice.buyer_company_name)) throw new HttpError(400, 'Hóa đơn thiếu tên đơn vị mua hàng')

    const lines =
      items.length > 0
        ? items.map((item, idx) => {
            const quantity = Number(item.quantity) || 0
            const unitPrice = Number(item.unit_price) || 0
            const amount = Math.round(quantity * unitPrice)
            return {
              ItemType: 1,
              LineNumber: idx + 1,
              ItemName: item.product?.name || 'Hàng hóa',
              UnitName: item.product?.unit || '',
              Quantity: quantity,
              UnitPrice: unitPrice,
              Amount: amount,
              VATRate: taxRate,
              VATAmount: Math.round((amount * taxRate) / 100),
            }
          })
        : [
            {
              ItemType: 1,
              LineNumber: 1,
              ItemName: str(invoice.notes) || 'Hàng hóa theo hợp đồng bán hàng',
              UnitName: '',
              Quantity: 1,
              UnitPrice: subtotal,
              Amount: subtotal,
              VATRate: taxRate,
              VATAmount: taxAmount,
            },
          ]

    const invoicePayload = {
      RefID: invoice.id,
      InvTemplateNo: creds.invoice_template_code,
      InvSeries: creds.invoice_series,
      InvDate: new Date().toISOString().slice(0, 10),
      // Người bán: lấy theo doanh nghiệp đang phát hành, không bao giờ hardcode.
      // MISA cũng có thông tin người bán theo tài khoản đã đăng ký; gửi kèm để
      // đối chiếu. Trường trống bị bỏ khỏi JSON (undefined).
      SellerTaxCode: creds.tax_code,
      SellerLegalName: creds.legal_name ?? undefined,
      SellerAddress: creds.legal_address ?? undefined,
      BuyerLegalName: invoice.buyer_company_name,
      BuyerTaxCode: invoice.buyer_tax_id || '',
      BuyerAddress: invoice.buyer_address || '',
      BuyerEmail: str(body?.buyerEmail),
      PaymentMethodName: 'TM/CK',
      TotalSaleAmount: subtotal,
      VATRate: taxRate,
      VATAmount: taxAmount,
      TotalAmount: totalAmount,
      SignConfig: {
        SignType: creds.esign_type,
        CertSerial: creds.esign_serial ?? undefined,
        AutoSendToTaxAuthority: true,
      },
      OriginalItems: lines,
    }

    const token = await getMisaAccessToken(creds)
    const publishRes = await fetch(`${misaBaseUrl(creds)}/api/v2/invoices/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(invoicePayload),
    })

    if (!publishRes.ok) {
      const text = await publishRes.text()
      throw new HttpError(502, `MISA từ chối phát hành (${publishRes.status}): ${text || 'Dữ liệu không hợp lệ'}`)
    }

    const pub = await publishRes.json().catch(() => null)
    const invoiceNumber = pick(pub, 'InvNo', 'invoiceNumber')
    const lookupCode = pick(pub, 'TransactionID', 'lookupCode')
    if (!invoiceNumber || !lookupCode) {
      // Không có số hóa đơn thật => KHÔNG được coi là đã phát hành.
      throw new HttpError(502, 'MISA không trả về số hóa đơn / mã tra cứu. Hãy kiểm tra trên cổng MISA trước khi thử lại.')
    }
    const pdfUrl = pick(pub, 'PdfUrl', 'pdfUrl')
    const xmlUrl = pick(pub, 'XmlUrl', 'xmlUrl')

    const { error: saveError } = await admin
      .from('invoices')
      .update({
        einvoice_status: 'issued',
        einvoice_provider: creds.is_sandbox ? 'misa_sandbox' : 'misa_production',
        einvoice_series: creds.invoice_series,
        einvoice_number: invoiceNumber,
        einvoice_lookup_code: lookupCode,
        einvoice_pdf_url: pdfUrl,
        einvoice_xml_url: xmlUrl,
        einvoice_issued_at: new Date().toISOString(),
        einvoice_last_error: null,
        status: invoice.status === 'paid' ? 'paid' : 'issued',
      })
      .eq('id', invoice.id)

    if (saveError) {
      // MISA đã phát hành nhưng lưu DB lỗi: giữ trạng thái processing để đối soát thủ công.
      console.error('MISA issued but DB update failed', { invoiceId: invoice.id, invoiceNumber, lookupCode, saveError })
      return {
        success: false,
        message: `MISA đã phát hành (Số ${invoiceNumber}, mã tra cứu ${lookupCode}) nhưng không lưu được vào hệ thống. Vui lòng liên hệ quản trị để đối soát.`,
      }
    }

    return {
      success: true,
      invoiceNumber,
      invoiceSeries: creds.invoice_series,
      lookupCode,
      pdfUrl,
      xmlUrl,
      mode: creds.is_sandbox ? 'sandbox' : 'production',
      message: creds.is_sandbox
        ? `Đã phát hành hóa đơn trên môi trường THỬ NGHIỆM MISA (Ký hiệu ${creds.invoice_series}, Số ${invoiceNumber}). Hóa đơn này không có giá trị pháp lý.`
        : `Đã phát hành hóa đơn điện tử thành công (Ký hiệu ${creds.invoice_series}, Số ${invoiceNumber}).`,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi không xác định khi phát hành'
    await admin
      .from('invoices')
      .update({ einvoice_status: 'failed', einvoice_last_error: message.slice(0, 1000) })
      .eq('id', invoice.id)
      .eq('einvoice_status', 'processing')
    throw err
  }
}

async function cancelInvoice(admin: SupabaseClient, caller: Caller, body: any) {
  requireRole(caller, ['manager', 'admin'], 'Chỉ quản lý doanh nghiệp mới được hủy hóa đơn điện tử')

  const invoiceId = str(body?.invoiceId)
  const reason = str(body?.reason) || 'Hủy hóa đơn theo thỏa thuận hai bên'
  if (!invoiceId) throw new HttpError(400, 'Thiếu mã hóa đơn')

  const { data: invoice, error } = await admin
    .from('invoices')
    .select('id, einvoice_status, einvoice_lookup_code')
    .eq('id', invoiceId)
    .eq('tenant_id', caller.tenantId)
    .maybeSingle()

  if (error) throw new HttpError(500, error.message)
  if (!invoice) throw new HttpError(404, 'Không tìm thấy hóa đơn')
  if (invoice.einvoice_status !== 'issued' || !invoice.einvoice_lookup_code) {
    throw new HttpError(409, 'Chỉ hủy được hóa đơn điện tử đã phát hành')
  }

  const creds = await loadCredentials(admin, caller.tenantId)
  if (!creds) throw new HttpError(400, 'Doanh nghiệp chưa cấu hình kết nối MISA meInvoice')

  const token = await getMisaAccessToken(creds)
  const cancelRes = await fetch(`${misaBaseUrl(creds)}/api/v2/invoices/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      TransactionID: invoice.einvoice_lookup_code,
      RefID: invoice.id,
      CancelReason: reason,
      CancelDate: new Date().toISOString().slice(0, 10),
    }),
  })

  if (!cancelRes.ok) {
    const text = await cancelRes.text()
    throw new HttpError(502, `MISA từ chối hủy hóa đơn (${cancelRes.status}): ${text}`)
  }

  const { error: saveError } = await admin
    .from('invoices')
    .update({ status: 'void', einvoice_status: 'cancelled', einvoice_last_error: null })
    .eq('id', invoice.id)
  if (saveError) throw new HttpError(500, `MISA đã hủy nhưng không lưu được trạng thái: ${saveError.message}`)

  return { success: true, message: 'Đã hủy hóa đơn điện tử trên MISA meInvoice.' }
}

// -----------------------------------------------------------------------------
// Entry point
// -----------------------------------------------------------------------------
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  if (req.method !== 'POST') return json(req, { success: false, message: 'Method not allowed' }, 405)

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json(req, { success: false, message: 'Edge Function chưa được cấu hình biến môi trường' }, 500)
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  try {
    const caller = await authenticate(req, admin)
    const body = await req.json().catch(() => ({}))

    switch (body?.action) {
      case 'test_connection':
        return json(req, await testConnection(admin, caller, body))
      case 'publish_invoice':
        return json(req, await publishInvoice(admin, caller, body))
      case 'cancel_invoice':
        return json(req, await cancelInvoice(admin, caller, body))
      default:
        throw new HttpError(400, `Hành động '${String(body?.action)}' không được hỗ trợ`)
    }
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500
    const message = err instanceof Error ? err.message : 'Lỗi xử lý máy chủ'
    if (status >= 500) console.error('misa-einvoice error', err)
    return json(req, { success: false, message }, status)
  }
})
