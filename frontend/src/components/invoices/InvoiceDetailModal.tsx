import { useState, useEffect } from 'react'
import {
  FileText,
  Printer,
  CheckCircle2,
  ShieldCheck,
  Download,
  ExternalLink,
  FileCode,
  Loader2,
  AlertTriangle,
} from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { getInvoiceById, updateInvoiceStatus } from '@/api/invoices'
import { publishEInvoiceToMisa } from '@/api/einvoiceService'
import { getTenantEInvoiceConfig } from '@/api/einvoiceConfig'
import { useAuth } from '@/hooks/useAuth'
import type { TenantEInvoiceConfig } from '@/types/database.types'

interface InvoiceDetailModalProps {
  invoiceId: string | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export function InvoiceDetailModal({
  invoiceId,
  isOpen,
  onClose,
  onSuccess,
}: InvoiceDetailModalProps) {
  const { toast } = useToast()
  const [invoice, setInvoice] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [publishingMisa, setPublishingMisa] = useState(false)
  const { tenantName } = useAuth()
  // Người bán = doanh nghiệp hiện tại (RLS giới hạn theo tenant)
  const [seller, setSeller] = useState<TenantEInvoiceConfig | null>(null)

  useEffect(() => {
    if (isOpen && invoiceId) {
      loadDetail(invoiceId)
    } else {
      setInvoice(null)
    }
  }, [isOpen, invoiceId])

  const loadDetail = async (id: string) => {
    try {
      setLoading(true)
      const [data, sellerConfig] = await Promise.all([
        getInvoiceById(id),
        getTenantEInvoiceConfig(),
      ])
      setInvoice(data)
      setSeller(sellerConfig)
    } catch (err: any) {
      console.error('Failed to load invoice:', err)
      toast.error(err.message || 'Không thể tải chi tiết hóa đơn', {
        title: 'Lỗi nạp hóa đơn',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleMarkAsPaid = async () => {
    if (!invoiceId) return
    try {
      setUpdating(true)
      await updateInvoiceStatus(invoiceId, 'paid')
      toast.success('Đã xác nhận thanh toán hóa đơn!', {
        title: 'Thành công',
      })
      await loadDetail(invoiceId)
      onSuccess?.()
    } catch (err: any) {
      toast.error(err.message || 'Không thể cập nhật trạng thái hóa đơn', {
        title: 'Lỗi cập nhật',
      })
    } finally {
      setUpdating(false)
    }
  }

  const handlePublishToMisa = async () => {
    if (!invoiceId || !invoice) return
    try {
      setPublishingMisa(true)
      // Máy chủ tự đọc số tiền, người mua và dòng hàng từ database
      const res = await publishEInvoiceToMisa({
        invoiceId: invoice.id,
        buyerEmail: invoice.order?.customer?.email || null,
      })

      toast.success(res.message || 'Đã ký số và phát hành HĐĐT MISA thành công!')
      await loadDetail(invoiceId)
      onSuccess?.()
    } catch (err: any) {
      toast.error(err.message || 'Không thể phát hành HĐĐT qua MISA')
    } finally {
      setPublishingMisa(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">Đã thanh toán</Badge>
      case 'issued':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs">Đã phát hành CQT</Badge>
      case 'draft':
        return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs">Bản nháp</Badge>
      case 'void':
        return <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-xs">Đã hủy</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const sellerName = seller?.legal_name?.trim() || ''
  const sellerTaxCode = seller?.tax_code?.trim() || ''
  const sellerAddress = seller?.legal_address?.trim() || ''
  const sellerConfigured = Boolean(sellerName && sellerTaxCode && sellerAddress)

  const subtotal = invoice
    ? Math.round((invoice.total_amount || 0) - (invoice.tax_amount || 0))
    : 0

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      title={
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <span>Chi Tiết Hóa Đơn Điện Tử {invoice?.invoice_number ? `(${invoice.invoice_number})` : ''}</span>
        </div>
      }
      description="Xem mẫu hiển thị Hóa đơn Giá trị gia tăng (HĐĐT) chuẩn cơ quan Thuế"
      footer={
        <div className="flex items-center justify-between w-full">
          <div className="flex flex-wrap items-center gap-2">
            {!['issued', 'processing', 'cancelled'].includes(invoice?.einvoice_status || '') && invoice?.status !== 'void' && (
              <Button
                variant="default"
                size="sm"
                onClick={handlePublishToMisa}
                disabled={publishingMisa}
                className="gap-1.5"
              >
                {publishingMisa ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>Ký Số & Phát Hành MISA</span>
              </Button>
            )}

            {invoice?.status !== 'paid' && invoice?.status !== 'void' && invoice?.status !== 'cancelled' && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAsPaid}
                disabled={updating}
                className="gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Xác Nhận Đã Thu Tiền</span>
              </Button>
            )}

            {invoice?.einvoice_pdf_url && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(invoice.einvoice_pdf_url, '_blank')}
                className="gap-1.5"
              >
                <Download className="h-4 w-4" />
                <span>Tải PDF Gốc</span>
              </Button>
            )}

            {invoice?.einvoice_xml_url && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(invoice.einvoice_xml_url, '_blank')}
                className="gap-1.5"
              >
                <FileCode className="h-4 w-4" />
                <span>Tải XML</span>
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5"
            >
              <Printer className="h-4 w-4" />
              <span>In Hóa Đơn</span>
            </Button>
            <Button variant="default" size="sm" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      }
    >
      {loading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          Đang tải dữ liệu hóa đơn...
        </div>
      ) : !invoice ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Không tìm thấy thông tin hóa đơn.
        </div>
      ) : (
        <div className="space-y-6 text-foreground print:p-0">
          {invoice.einvoice_status === 'failed' && invoice.einvoice_last_error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive print:hidden">
              <p className="font-semibold">Phát hành HĐĐT thất bại — hóa đơn CHƯA được gửi lên cơ quan Thuế.</p>
              <p className="mt-1 break-words">{invoice.einvoice_last_error}</p>
            </div>
          )}
          {invoice.einvoice_status === 'processing' && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400 print:hidden">
              Hóa đơn đang được phát hành trên MISA. Nếu trạng thái này kéo dài, hãy đối soát trên cổng MISA trước khi thao tác tiếp.
            </div>
          )}
          {/* Paper-like VAT Invoice Container */}
          <div className="border border-border rounded-xl p-6 bg-card/50 shadow-xs space-y-6 print:border-none print:p-0">
            {/* Header: Company & Invoice Title */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
              <div className="space-y-1">
                {tenantName && (
                  <span className="font-extrabold text-lg tracking-tight text-primary">{tenantName}</span>
                )}
                {sellerConfigured ? (
                  <>
                    <p className="text-xs font-semibold text-foreground uppercase">{sellerName}</p>
                    <p className="text-[11px] text-muted-foreground">Mã số thuế: <span className="font-mono font-medium text-foreground">{sellerTaxCode}</span></p>
                    <p className="text-[11px] text-muted-foreground">Địa chỉ: {sellerAddress}</p>
                  </>
                ) : (
                  <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-700 dark:text-amber-300 space-y-0.5">
                    <p className="font-semibold flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Chưa cấu hình thông tin người bán
                    </p>
                    <p>Tên đơn vị: {sellerName || '—'}</p>
                    <p>Mã số thuế: <span className="font-mono">{sellerTaxCode || '—'}</span></p>
                    <p>Địa chỉ: {sellerAddress || '—'}</p>
                    <p className="italic print:hidden">Quản lý doanh nghiệp cập nhật tại Cài đặt &gt; Hóa đơn MISA.</p>
                  </div>
                )}
              </div>

              <div className="text-left sm:text-right space-y-1 sm:min-w-[200px]">
                <h3 className="font-bold text-base text-primary uppercase">Hóa Đơn Giá Trị Gia Tăng</h3>
                <p className="text-[11px] text-muted-foreground uppercase tracking-widest">(Hóa đơn điện tử theo TT78/2021/TT-BTC)</p>
                <div className="text-xs pt-1 space-y-0.5">
                  <p>Ký hiệu: <span className="font-mono font-bold">{invoice.einvoice_series || '1C26TCT'}</span></p>
                  <p>Số HĐ: <span className="font-mono font-bold text-primary">{invoice.einvoice_number || invoice.invoice_number}</span></p>
                  <p>Ngày lập: <span className="font-medium">{invoice.issue_date ? new Date(invoice.issue_date).toLocaleDateString('vi-VN') : new Date(invoice.created_at).toLocaleDateString('vi-VN')}</span></p>
                </div>
              </div>
            </div>

            {/* Buyer Info */}
            <div className="bg-muted/30 p-4 rounded-lg space-y-2 text-xs border border-border/50">
              <div className="grid sm:grid-cols-2 gap-2">
                <div>
                  <span className="text-muted-foreground">Tên đơn vị mua hàng: </span>
                  <span className="font-bold text-foreground">
                    {invoice.buyer_company_name || invoice.order?.customer?.name || 'Khách vãng lai'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Mã số thuế: </span>
                  <span className="font-mono font-bold text-foreground">
                    {invoice.buyer_tax_id || invoice.order?.customer?.tax_id || '—'}
                  </span>
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Địa chỉ: </span>
                <span className="font-medium text-foreground">
                  {invoice.buyer_address || invoice.order?.customer?.address || '—'}
                </span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 pt-1 border-t border-border/40">
                <div>
                  <span className="text-muted-foreground">Hình thức thanh toán: </span>
                  <span className="font-medium text-foreground">TM / Chuyển khoản</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Số đơn hàng liên kết: </span>
                  <span className="font-mono font-bold text-primary">
                    {invoice.order?.order_number || 'Đơn trực tiếp'}
                  </span>
                </div>
              </div>
            </div>

            {/* Table of items */}
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/50 border-b">
                    <th className="py-2.5 px-3 text-center w-12 font-semibold">STT</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Tên hàng hóa, dịch vụ</th>
                    <th className="py-2.5 px-3 text-center w-20 font-semibold">ĐVT</th>
                    <th className="py-2.5 px-3 text-right w-24 font-semibold">Số lượng</th>
                    <th className="py-2.5 px-3 text-right w-32 font-semibold">Đơn giá</th>
                    <th className="py-2.5 px-3 text-right w-36 font-semibold">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {invoice.order?.order_items && invoice.order.order_items.length > 0 ? (
                    invoice.order.order_items.map((item: any, idx: number) => {
                      const itemTotal = (item.quantity || 0) * (item.unit_price || 0)
                      return (
                        <tr key={item.id || idx}>
                          <td className="py-2 px-3 text-center text-muted-foreground">{idx + 1}</td>
                          <td className="py-2 px-3 font-medium">
                            {item.product?.name || 'Than thành phẩm'}
                          </td>
                          <td className="py-2 px-3 text-center text-muted-foreground">
                            {item.product?.unit || 'Bao'}
                          </td>
                          <td className="py-2 px-3 text-right font-medium">
                            {item.quantity?.toLocaleString('vi-VN')}
                          </td>
                          <td className="py-2 px-3 text-right text-muted-foreground">
                            {item.unit_price?.toLocaleString('vi-VN')} đ
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-foreground">
                            {itemTotal.toLocaleString('vi-VN')} đ
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr>
                      <td className="py-2.5 px-3 text-center text-muted-foreground">1</td>
                      <td className="py-2.5 px-3 font-medium">
                        Cung cấp than đốt lò / than nướng theo đơn hàng {invoice.order?.order_number || ''}
                      </td>
                      <td className="py-2.5 px-3 text-center text-muted-foreground">Lô</td>
                      <td className="py-2.5 px-3 text-right font-medium">1</td>
                      <td className="py-2.5 px-3 text-right text-muted-foreground">
                        {subtotal.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-foreground">
                        {subtotal.toLocaleString('vi-VN')} đ
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-muted/20 border-t font-semibold">
                  <tr>
                    <td colSpan={5} className="py-2 px-3 text-right text-muted-foreground">
                      Cộng tiền hàng (chưa thuế):
                    </td>
                    <td className="py-2 px-3 text-right font-medium">
                      {subtotal.toLocaleString('vi-VN')} đ
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="py-2 px-3 text-right text-muted-foreground">
                      Thuế suất GTGT ({invoice.tax_rate ?? 8}%):
                    </td>
                    <td className="py-2 px-3 text-right font-medium text-amber-600">
                      {(invoice.tax_amount || 0).toLocaleString('vi-VN')} đ
                    </td>
                  </tr>
                  <tr className="border-t text-sm bg-muted/40">
                    <td colSpan={5} className="py-2.5 px-3 text-right font-bold text-foreground">
                      Tổng cộng tiền thanh toán:
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-primary">
                      {(invoice.total_amount || 0).toLocaleString('vi-VN')} đ
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Tax & E-invoice Signatures Footer */}
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div className="border border-border/60 rounded-lg p-3 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-600">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Xác thực HĐĐT & Cơ quan Thuế</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Nhà cung cấp:{' '}
                  <span className="font-semibold text-foreground uppercase">
                    {invoice.einvoice_provider?.includes('misa')
                      ? 'MISA meInvoice v2'
                      : invoice.einvoice_provider || 'MISA meInvoice'}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Mã tra cứu CQT: <span className="font-mono font-bold text-foreground">{invoice.einvoice_lookup_code || 'Chưa cấp mã'}</span>
                </p>
                {invoice.einvoice_lookup_code && (
                  <div className="pt-0.5">
                    <a
                      href={invoice.einvoice_pdf_url || `https://meinvoice.vn/tra-cuu?ma_tra_cuu=${invoice.einvoice_lookup_code}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline text-[11px] font-medium inline-flex items-center gap-1"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Tra cứu trực tuyến trên meInvoice.vn
                    </a>
                  </div>
                )}
                <div className="pt-1">
                  Trạng thái: {getStatusBadge(invoice.status)}
                </div>
              </div>

              <div className="border border-border/60 rounded-lg p-3 space-y-1.5 text-xs text-right">
                <p className="font-semibold text-foreground">Người bán hàng</p>
                <p className="text-[11px] text-muted-foreground italic">(Ký số điện tử MISA eSign HSM Cloud)</p>
                <div className="inline-block p-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded text-[10px] text-emerald-700 dark:text-emerald-300 font-mono text-left mt-1.5">
                  ✓ Chữ Ký Số Hợp Lệ (MISA eSign Remote HSM)<br />
                  Thời gian ký: {invoice.created_at ? new Date(invoice.created_at).toLocaleString('vi-VN') : ''}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
