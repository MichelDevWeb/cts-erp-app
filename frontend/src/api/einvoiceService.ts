import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabaseClient'

/**
 * Mọi thao tác với MISA meInvoice đi qua Edge Function `misa-einvoice`.
 * Trình duyệt KHÔNG gửi mật khẩu đã lưu, KHÔNG tự sinh số hóa đơn và KHÔNG
 * tự đánh dấu hóa đơn "đã phát hành": máy chủ làm việc đó sau khi MISA xác nhận.
 */

export interface MisaTestResult {
  success: boolean
  message: string
  details?: {
    testedAt?: string
    mode?: 'sandbox' | 'production'
  }
}

export interface MisaTestCredentials {
  tax_code?: string
  username?: string
  /** Bỏ trống để dùng mật khẩu đã lưu trong Vault */
  password?: string
  app_id?: string | null
  is_sandbox?: boolean
}

export interface PublishInvoiceResult {
  success: boolean
  invoiceNumber?: string
  invoiceSeries?: string
  lookupCode?: string
  pdfUrl?: string | null
  xmlUrl?: string | null
  mode?: 'sandbox' | 'production'
  message: string
}

async function invokeMisa<T extends { success: boolean; message: string }>(
  body: Record<string, unknown>
): Promise<T> {
  const { data, error } = await supabase.functions.invoke('misa-einvoice', { body })

  if (error) {
    // Lấy thông báo lỗi chi tiết mà Edge Function trả về
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null)
      throw new Error(payload?.message || 'Máy chủ hóa đơn điện tử trả về lỗi')
    }
    throw new Error(
      'Không kết nối được dịch vụ hóa đơn điện tử. Vui lòng kiểm tra Edge Function "misa-einvoice" đã được triển khai.'
    )
  }

  if (!data?.success) {
    throw new Error(data?.message || 'Thao tác hóa đơn điện tử thất bại')
  }
  return data as T
}

/**
 * Kiểm tra kết nối tới cổng MISA meInvoice v2 (chỉ quản lý doanh nghiệp).
 */
export async function testMisaConnection(credentials: MisaTestCredentials): Promise<MisaTestResult> {
  if (!credentials.tax_code?.trim()) {
    throw new Error('Vui lòng nhập Mã số thuế doanh nghiệp')
  }
  if (!credentials.username?.trim()) {
    throw new Error('Vui lòng nhập Tài khoản meInvoice')
  }

  return invokeMisa<MisaTestResult>({
    action: 'test_connection',
    credentials: {
      tax_code: credentials.tax_code.trim(),
      username: credentials.username.trim(),
      password: credentials.password || undefined,
      app_id: credentials.app_id?.trim() || undefined,
      is_sandbox: credentials.is_sandbox ?? true,
    },
  })
}

/**
 * Phát hành và ký số hóa đơn điện tử qua MISA meInvoice.
 * Máy chủ đọc số tiền, người mua và dòng hàng từ database.
 */
export async function publishEInvoiceToMisa(params: {
  invoiceId: string
  buyerEmail?: string | null
}): Promise<PublishInvoiceResult> {
  return invokeMisa<PublishInvoiceResult>({
    action: 'publish_invoice',
    invoiceId: params.invoiceId,
    buyerEmail: params.buyerEmail || undefined,
  })
}

/**
 * Hủy hóa đơn điện tử trên MISA meInvoice (chỉ quản lý doanh nghiệp).
 * Trạng thái nội bộ chỉ đổi sau khi MISA chấp nhận hủy.
 */
export async function cancelEInvoiceOnMisa(
  invoiceId: string,
  reason = 'Hủy hóa đơn theo thỏa thuận hai bên'
): Promise<{ success: boolean; message: string }> {
  return invokeMisa({ action: 'cancel_invoice', invoiceId, reason })
}
