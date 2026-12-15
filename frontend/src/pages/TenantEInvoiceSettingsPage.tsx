import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Save,
  RefreshCw,
  ExternalLink,
  Lock,
  Server,
  KeyRound,
  Sparkles,
  Info,
  Radio,
  FileCode,
  LayoutTemplate,
  Building2,
} from 'lucide-react'
import { PageContainer, PageHeader } from '@/components/layout/page'
import { getTenantEInvoiceConfig, saveTenantEInvoiceConfig } from '@/api/einvoiceConfig'
import { testMisaConnection } from '@/api/einvoiceService'
import { toast } from '@/lib/toast'
import type { TenantEInvoiceConfig } from '@/types/database.types'

export function TenantEInvoiceSettingsPage() {
  const navigate = useNavigate()
  const { isManager: canEdit } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{
    tested: boolean
    success: boolean
    message: string
  } | null>(null)

  // Form State
  const [provider, setProvider] = useState<'misa' | 'sandbox'>('misa')
  const [isSandbox, setIsSandbox] = useState<boolean>(true)
  const [taxCode, setTaxCode] = useState<string>('')
  const [appId, setAppId] = useState<string>('')
  const [username, setUsername] = useState<string>('')
  // Mật khẩu mới (không bao giờ tải mật khẩu đã lưu về trình duyệt)
  const [password, setPassword] = useState<string>('')
  const [hasSavedPassword, setHasSavedPassword] = useState<boolean>(false)
  const [invoiceTemplateCode, setInvoiceTemplateCode] = useState<string>('1/001')
  const [invoiceSeries, setInvoiceSeries] = useState<string>('C26TML')
  const [esignType, setEsignType] = useState<'hsm_cloud' | 'usb_token'>('hsm_cloud')
  const [esignSerial, setEsignSerial] = useState<string>('')
  // Thông tin người bán in trên hóa đơn GTGT
  const [legalName, setLegalName] = useState<string>('')
  const [legalAddress, setLegalAddress] = useState<string>('')

  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
    try {
      setLoading(true)
      const config = await getTenantEInvoiceConfig()
      if (config) {
        setProvider((config.provider as any) || 'misa')
        setIsSandbox(config.is_sandbox ?? true)
        setTaxCode(config.tax_code || '')
        setAppId(config.app_id || '')
        setUsername(config.username || '')
        setPassword('')
        setHasSavedPassword(Boolean(config.password_secret_id))
        setInvoiceTemplateCode(config.invoice_template_code || '1/001')
        setInvoiceSeries(config.invoice_series || 'C26TML')
        setEsignType((config.esign_type as any) || 'hsm_cloud')
        setEsignSerial(config.esign_serial || '')
        setLegalName(config.legal_name || '')
        setLegalAddress(config.legal_address || '')
      }
    } catch (err) {
      console.error('Error loading einvoice config:', err)
      toast.error('Không thể tải cấu hình hóa đơn điện tử')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!canEdit) {
      toast.error('Chỉ quản lý doanh nghiệp mới được thay đổi cấu hình hóa đơn điện tử')
      return
    }
    if (!taxCode.trim()) {
      toast.error('Vui lòng nhập Mã số thuế doanh nghiệp')
      return
    }
    if (!password && !hasSavedPassword) {
      toast.error('Vui lòng nhập mật khẩu tài khoản meInvoice')
      return
    }

    try {
      setSaving(true)
      const saved = await saveTenantEInvoiceConfig({
        provider,
        is_sandbox: isSandbox,
        tax_code: taxCode.trim(),
        app_id: appId.trim() || null,
        username: username.trim(),
        invoice_template_code: invoiceTemplateCode.trim() || '1/001',
        invoice_series: invoiceSeries.trim() || 'C26TML',
        esign_type: esignType,
        esign_serial: esignSerial.trim() || null,
        legal_name: legalName.trim() || null,
        legal_address: legalAddress.trim() || null,
      }, password || undefined)
      setPassword('')
      setHasSavedPassword(Boolean(saved?.password_secret_id))
      toast.success('Đã lưu cấu hình MISA meInvoice & eSign thành công!')
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Lỗi khi lưu cấu hình')
    } finally {
      setSaving(false)
    }
  }

  const handleTestConnection = async () => {
    if (!taxCode.trim()) {
      toast.error('Vui lòng nhập Mã số thuế trước khi kiểm tra')
      return
    }
    if (!username.trim()) {
      toast.error('Vui lòng nhập Tài khoản meInvoice trước khi kiểm tra')
      return
    }

    try {
      setTesting(true)
      setTestResult(null)
      const res = await testMisaConnection({
        tax_code: taxCode,
        username,
        password: password || undefined,
        app_id: appId,
        is_sandbox: isSandbox,
      })

      setTestResult({
        tested: true,
        success: res.success,
        message: res.message,
      })

      if (res.success) {
        toast.success(res.message)
      } else {
        toast.error(res.message)
      }
    } catch (err: any) {
      setTestResult({
        tested: true,
        success: false,
        message: err.message || 'Không thể kết nối tới máy chủ MISA',
      })
      toast.error(err.message || 'Lỗi kiểm tra kết nối')
    } finally {
      setTesting(false)
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Cấu Hình Hóa Đơn Điện Tử MISA & eSign"
        description="Kết nối trực tiếp dịch vụ MISA meInvoice v2 và Chữ ký số đám mây MISA eSign Cloud (HSM) để phát hành hóa đơn có mã Cơ quan Thuế"
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/settings/modules')}
              className="gap-1.5 text-xs"
            >
              <LayoutTemplate className="h-4 w-4" />
              Cài đặt Modules
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestConnection}
              disabled={testing || loading || !canEdit}
              className="gap-2 text-xs"
            >
              {testing ? (
                <RefreshCw className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <Server className="h-4 w-4 text-emerald-600" />
              )}
              Kiểm tra kết nối
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handleSave()}
              disabled={saving || loading || !canEdit}
              className="gap-2 bg-primary text-primary-foreground"
            >
              {saving ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Lưu cấu hình
            </Button>
          </div>
        }
      />

      {/* Thông báo kết quả kiểm tra kết nối */}
      {testResult && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 transition-all ${
            testResult.success
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
              : 'bg-destructive/10 border-destructive/30 text-destructive dark:text-red-300'
          }`}
        >
          {testResult.success ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          )}
          <div className="text-sm flex-1">
            <p className="font-semibold">
              {testResult.success ? 'Kiểm tra thành công' : 'Kiểm tra thất bại'}
            </p>
            <p className="mt-0.5 opacity-90">{testResult.message}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cột Trái: Form thông tin cấu hình (2 cột) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 0: Thông tin người bán in trên hóa đơn GTGT */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Thông Tin Người Bán Trên Hóa Đơn
              </CardTitle>
              <CardDescription className="text-xs">
                Ghi đúng như Giấy chứng nhận đăng ký doanh nghiệp. Hiển thị ở phần "Đơn vị bán hàng" trên hóa đơn GTGT.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Tên Doanh Nghiệp (Tên Pháp Lý)
                </label>
                <Input
                  placeholder="VD: CÔNG TY TNHH THƯƠNG MẠI ABC"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  maxLength={400}
                  disabled={!canEdit}
                  className="text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Địa Chỉ Trụ Sở
                </label>
                <Input
                  placeholder="VD: Số 1 Đường A, Phường B, Quận C, TP. Hồ Chí Minh"
                  value={legalAddress}
                  onChange={(e) => setLegalAddress(e.target.value)}
                  maxLength={400}
                  disabled={!canEdit}
                  className="text-sm"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Mã số thuế người bán lấy từ ô <strong>Mã Số Thuế Doanh Nghiệp</strong> bên dưới.
              </p>
            </CardContent>
          </Card>

          {/* Card 1: Chế độ môi trường & Tài khoản meInvoice */}
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Môi Trường & Tài Khoản Cổng meInvoice v2
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Thông tin kết nối xác thực API do MISA cung cấp
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className={
                    isSandbox
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }
                >
                  {isSandbox ? 'Môi trường Thử Nghiệm (Sandbox)' : 'Môi trường Thật (Production)'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Chọn Sandbox hay Production */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-muted/40 rounded-xl border border-border/80">
                <button
                  type="button"
                  onClick={() => setIsSandbox(true)}
                  className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-all ${
                    isSandbox
                      ? 'bg-background border-primary shadow-sm'
                      : 'border-transparent hover:bg-background/50'
                  }`}
                >
                  <div
                    className={`h-4 w-4 rounded-full border mt-0.5 flex items-center justify-center ${
                      isSandbox ? 'border-primary' : 'border-muted-foreground'
                    }`}
                  >
                    {isSandbox && <div className="h-2 w-2 rounded-full bg-primary" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Sandbox (Thử nghiệm)</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Dùng để ký thử hóa đơn mẫu, không phát sinh nghĩa vụ thuế với CQT
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIsSandbox(false)}
                  className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-all ${
                    !isSandbox
                      ? 'bg-background border-primary shadow-sm'
                      : 'border-transparent hover:bg-background/50'
                  }`}
                >
                  <div
                    className={`h-4 w-4 rounded-full border mt-0.5 flex items-center justify-center ${
                      !isSandbox ? 'border-primary' : 'border-muted-foreground'
                    }`}
                  >
                    {!isSandbox && <div className="h-2 w-2 rounded-full bg-primary" />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Production (Chính thức)</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Ký số bằng chứng thư thật và gửi trực tiếp Tổng Cục Thuế
                    </p>
                  </div>
                </button>
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Mã Số Thuế Doanh Nghiệp <span className="text-destructive">*</span>
                  </label>
                  <Input
                    placeholder="VD: 0312345678"
                    value={taxCode}
                    onChange={(e) => setTaxCode(e.target.value)}
                    className="font-mono text-sm"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Mã số thuế của công ty đăng ký với meInvoice
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5 flex items-center gap-1.5">
                    Mã Đối Tác Tích Hợp (AppID)
                    <Badge variant="secondary" className="text-[10px] py-0 px-1.5">MISA cấp</Badge>
                  </label>
                  <Input
                    placeholder="VD: b7d48341-2a1e-4cb8-9b88-18e5e6a98123"
                    value={appId}
                    onChange={(e) => setAppId(e.target.value)}
                    className="font-mono text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Chuỗi UUID do hỗ trợ kỹ thuật MISA cung cấp khi đăng ký tích hợp
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Tài Khoản Đăng Nhập meInvoice <span className="text-destructive">*</span>
                  </label>
                  <Input
                    placeholder="Email hoặc tên đăng nhập"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Mật Khẩu Tài Khoản meInvoice
                  </label>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder={hasSavedPassword ? 'Đã lưu an toàn — để trống nếu không đổi' : 'Nhập mật khẩu meInvoice'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="text-sm"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Mật khẩu được mã hóa trong Supabase Vault và không bao giờ hiển thị lại.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Mẫu số, Ký hiệu Hóa đơn & Chữ ký số MISA eSign */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <FileCode className="h-4 w-4 text-primary" />
                Mẫu Số, Ký Hiệu & Chứng Thư Số MISA eSign
              </CardTitle>
              <CardDescription className="text-xs">
                Khai báo theo đúng Tờ khai 01/ĐKTĐ-HĐĐT đã được Cơ quan Thuế duyệt
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Mẫu Số Hóa Đơn
                  </label>
                  <Input
                    placeholder="VD: 1/001"
                    value={invoiceTemplateCode}
                    onChange={(e) => setInvoiceTemplateCode(e.target.value)}
                    className="font-mono text-sm"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Mặc định mẫu GTGT phổ biến: <code>1/001</code>
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Ký Hiệu Hóa Đơn (Thông tư 78) <span className="text-destructive">*</span>
                  </label>
                  <Input
                    placeholder="VD: C26TML"
                    value={invoiceSeries}
                    onChange={(e) => setInvoiceSeries(e.target.value.toUpperCase())}
                    className="font-mono text-sm uppercase font-semibold"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Ví dụ: <code>C26TML</code> (C = Có mã CQT, 26 = năm 2026, T = HĐĐT)
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Hình Thức Chữ Ký Số
                  </label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={esignType}
                    onChange={(e: any) => setEsignType(e.target.value)}
                  >
                    <option value="hsm_cloud">MISA eSign Cloud (Remote HSM - Khuyến nghị)</option>
                    <option value="usb_token">USB Token cắm máy trạm</option>
                  </select>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Cloud HSM cho phép ký tự động trên máy chủ, không phụ thuộc máy tính cá nhân
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Serial Chứng Thư Số eSign (Tùy chọn)
                  </label>
                  <Input
                    placeholder="VD: 5404123849102938472910..."
                    value={esignSerial}
                    onChange={(e) => setEsignSerial(e.target.value)}
                    className="font-mono text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Để trống nếu doanh nghiệp chỉ có 1 chứng thư số duy nhất trên eSign Cloud
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cột Phải: Hướng dẫn nhanh & Trạng thái dịch vụ (1 cột) */}
        <div className="space-y-6">
          <Card className="bg-primary/5 border-primary/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2 text-primary">
                <Sparkles className="h-4 w-4" />
                Quy Trình Tự Động Hóa HĐĐT
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs space-y-3 leading-relaxed text-muted-foreground">
              <div className="flex items-start gap-2">
                <div className="h-5 w-5 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </div>
                <p>
                  Khi bấm <strong>"Phát hành hóa đơn"</strong>, hệ thống tự động tổng hợp tiền hàng và thuế suất từ Đơn hàng đã chọn.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <div className="h-5 w-5 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </div>
                <p>
                  Gửi dữ liệu sang cổng <strong>MISA meInvoice</strong> và thực hiện ký số đám mây qua <strong>MISA eSign Cloud HSM</strong>.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <div className="h-5 w-5 rounded-full bg-primary/20 text-primary font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </div>
                <p>
                  MISA gửi cấp mã CQT và trả về <strong>Số hóa đơn</strong>, <strong>Link PDF</strong> bản thể hiện để in hoặc gửi ngay cho đối tác.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Info className="h-4 w-4 text-muted-foreground" />
                Cần Hỗ Trợ Từ MISA?
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs space-y-2 text-muted-foreground leading-relaxed">
              <p>
                Nếu bạn chưa có <strong>AppID</strong>, hãy gọi tổng đài kỹ thuật MISA (1900 8677) hoặc liên hệ đại diện kinh doanh MISA phụ trách hợp đồng meInvoice để được cấp mã tích hợp API bên thứ ba.
              </p>
              <div className="pt-2 border-t border-border/80 flex flex-col gap-1.5">
                <a
                  href="https://meinvoice.vn"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1.5 font-medium"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Đăng nhập Portal meInvoice.vn
                </a>
                <a
                  href="https://esign.misa.vn"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1.5 font-medium"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Quản lý chứng thư số MISA eSign
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  )
}
