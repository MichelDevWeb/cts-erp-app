import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft,
  Truck,
  ShoppingCart,
  MapPin,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Building2,
  FileText,
} from 'lucide-react'
import { getOrderById, updateOrderStatus } from '@/api/orders'
import type { OrderStatus } from '@/types/database.types'
import { ShipmentFormModal } from '@/components/shipments/ShipmentFormModal'
import { InvoiceFormModal } from '@/components/invoices/InvoiceFormModal'

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isShipmentModalOpen, setIsShipmentModalOpen] = useState(false)
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false)

  const fetchOrderDetail = async () => {
    if (!id) return
    try {
      setLoading(true)
      const data = await getOrderById(id)
      setOrder(data)
    } catch (err: any) {
      console.error('Error fetching order:', err)
      setErrorMsg(err.message || 'Không thể tải chi tiết đơn hàng')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrderDetail()
  }, [id])

  const handleStatusChange = async (newStatus: OrderStatus) => {
    if (!id) return
    try {
      setUpdating(true)
      await updateOrderStatus(id, newStatus)
      await fetchOrderDetail()
    } catch (err: any) {
      alert('Không thể cập nhật trạng thái đơn hàng: ' + err.message)
    } finally {
      setUpdating(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
      case 'pending':
        return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs">Chờ duyệt / Nháp</Badge>
      case 'confirmed':
      case 'processing':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs">Đã xác nhận / Chuẩn bị</Badge>
      case 'shipped':
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-500/20 text-xs">Xe tải đang giao</Badge>
      case 'completed':
      case 'delivered':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">Đã giao thành công</Badge>
      case 'canceled':
      case 'cancelled':
        return <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-xs">Đã hủy</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-muted-foreground">
        Đang tải thông tin đơn hàng...
      </div>
    )
  }

  if (!order || errorMsg) {
    return (
      <div className="py-20 text-center max-w-md mx-auto space-y-4">
        <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
        <h2 className="text-lg font-bold">Không tìm thấy đơn hàng</h2>
        <p className="text-sm text-muted-foreground">{errorMsg || 'Đơn hàng không tồn tại hoặc đã bị xóa.'}</p>
        <Button onClick={() => navigate('/orders')} variant="outline">
          Quay lại danh sách đơn
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/orders')}
            className="h-9 w-9 rounded-full"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">Đơn Hàng {order.order_number}</h1>
              {getStatusBadge(order.status)}
            </div>
            <p className="text-xs text-muted-foreground">
              Ngày lập: {order.order_date ? new Date(order.order_date).toLocaleDateString('vi-VN') : '—'}
            </p>
          </div>
        </div>

        {/* Status transition actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick convert buttons */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsShipmentModalOpen(true)}
            className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
            title="Tạo chuyến xe điều vận điền sẵn dữ liệu đơn hàng này"
          >
            <Truck className="h-4 w-4" />
            <span>Điều Xe Giao Hàng</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsInvoiceModalOpen(true)}
            className="gap-1.5 border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
            title="Xuất hóa đơn bán hàng / HĐĐT cho đơn hàng này"
          >
            <FileText className="h-4 w-4" />
            <span>Xuất HĐĐT</span>
          </Button>

          {(order.status === 'draft' || order.status === 'pending') && (
            <Button
              size="sm"
              disabled={updating}
              onClick={() => handleStatusChange('confirmed')}
              className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Clock className="h-4 w-4" />
              Xác Nhận Đơn
            </Button>
          )}

          {(order.status === 'confirmed' || order.status === 'processing') && (
            <Button
              size="sm"
              disabled={updating}
              onClick={() => handleStatusChange('shipped')}
              className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Truck className="h-4 w-4" />
              Bốc Lên Xe & Giao Hàng
            </Button>
          )}

          {order.status === 'shipped' && (
            <Button
              size="sm"
              disabled={updating}
              onClick={() => handleStatusChange('completed')}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              Đã Giao Thành Công
            </Button>
          )}

          {order.status !== 'completed' && order.status !== 'delivered' && order.status !== 'canceled' && order.status !== 'cancelled' && (
            <Button
              variant="outline"
              size="sm"
              disabled={updating}
              onClick={() => {
                if (window.confirm('Bạn có chắc chắn muốn hủy đơn hàng này không?')) {
                  handleStatusChange('canceled')
                }
              }}
              className="gap-1.5 text-destructive hover:bg-destructive/10"
            >
              Hủy Đơn
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <FileText className="h-4 w-4" />
            In Phiếu
          </Button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Line items table */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-primary" />
                Chi Tiết Mặt Hàng Than Xuất Kho
              </CardTitle>
              <CardDescription>
                Danh sách các loại than và số lượng bao bì bốc dỡ
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-t">
                    <tr>
                      <th className="px-4 py-3">Tên Than / Quy Cách</th>
                      <th className="px-4 py-3 text-center">Số Lượng</th>
                      <th className="px-4 py-3 text-right">Đơn Giá</th>
                      <th className="px-4 py-3 text-right">Tải Trọng</th>
                      <th className="px-4 py-3 text-right">Thành Tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {(order.order_items || []).map((item: any) => (
                      <tr key={item.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-foreground">{item.product?.name || 'Mặt hàng than'}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {item.product?.sku} • {item.product?.unit} ({item.product?.weight_kg || item.weight_kg_each || 0} kg)
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-center font-bold">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs">
                          {item.unit_price ? `${item.unit_price.toLocaleString('vi-VN')} đ` : '0 đ'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold text-xs text-primary">
                          {item.weight_kg || item.total_weight_kg
                            ? `${(item.weight_kg || item.total_weight_kg).toLocaleString('vi-VN')} kg`
                            : item.product?.weight_kg
                            ? `${(item.product.weight_kg * item.quantity).toLocaleString('vi-VN')} kg`
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-sm">
                          {item.line_total
                            ? `${item.line_total.toLocaleString('vi-VN')} đ`
                            : `${(item.quantity * item.unit_price).toLocaleString('vi-VN')} đ`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t bg-muted/20 font-bold">
                    <tr>
                      <td colSpan={3} className="px-4 py-3 text-right text-xs text-muted-foreground uppercase">
                        Tổng Cộng:
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-primary">
                        {order.total_weight_kg ? `${order.total_weight_kg.toLocaleString('vi-VN')} kg` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-base text-foreground">
                        {order.total_amount ? `${order.total_amount.toLocaleString('vi-VN')} đ` : '0 đ'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {order.notes && (
                <div className="p-4 border-t text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Ghi chú đơn hàng: </span>
                  <span>{order.notes}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Customer & Delivery Info */}
        <div className="space-y-6">
          {/* Customer info card */}
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Khách Hàng & Điểm Giao
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Tên quán / Nhà hàng</p>
                <p className="font-bold text-foreground text-base">{order.customer?.name || 'Khách vãng lai'}</p>
                {order.customer?.business_type && (
                  <Badge variant="secondary" className="text-[10px] mt-1 font-normal">
                    {order.customer.business_type}
                  </Badge>
                )}
              </div>

              <div>
                <p className="text-xs text-muted-foreground">SĐT liên hệ</p>
                <p className="font-medium text-foreground">
                  {order.contact_phone || order.customer?.phone || '—'}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Địa chỉ giao than</p>
                <p className="font-medium text-foreground">
                  {order.delivery_address || order.customer?.address || '—'}
                </p>
              </div>

              {order.delivery_maps_url && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(order.delivery_maps_url, '_blank')}
                  className="w-full gap-2 text-xs"
                >
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  Mở Dẫn Đường Google Maps
                  <ExternalLink className="h-3 w-3 ml-auto" />
                </Button>
              )}

              {(order.customer?.delivery_notes || (order as any).curfew_notes) && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{order.customer?.delivery_notes || (order as any).curfew_notes}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Logistics summary card */}
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Truck className="h-4 w-4 text-primary" />
                Thông Số Vận Chuyển
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b">
                <span className="text-muted-foreground">Tổng tải trọng:</span>
                <span className="font-bold text-foreground">
                  {order.total_weight_kg ? `${order.total_weight_kg.toLocaleString('vi-VN')} kg` : '—'}
                  {order.total_weight_kg ? ` (${(order.total_weight_kg / 1000).toFixed(2)} tấn)` : ''}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b">
                <span className="text-muted-foreground">Phương tiện đề xuất:</span>
                <span className="font-bold text-primary">
                  {order.suggested_vehicle_type || 'Tự do'}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Trạng thái vận chuyển:</span>
                <span>{getStatusBadge(order.status)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions / Integration Card */}
          <Card className="border-border/80 bg-gradient-to-br from-card to-muted/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-500" />
                Nghiệp Vụ Liên Kết
              </CardTitle>
              <CardDescription className="text-xs">
                Thực hiện nhanh điều vận và xuất chứng từ cho đơn hàng này
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                variant="outline"
                className="w-full justify-start gap-2 h-9 text-xs border-primary/30 hover:bg-primary/5 text-foreground"
                onClick={() => setIsShipmentModalOpen(true)}
              >
                <Truck className="h-4 w-4 text-primary" />
                <span className="font-medium">Lập Chuyến Xe Điều Vận</span>
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start gap-2 h-9 text-xs border-blue-500/30 hover:bg-blue-500/5 text-foreground"
                onClick={() => setIsInvoiceModalOpen(true)}
              >
                <FileText className="h-4 w-4 text-blue-500" />
                <span className="font-medium">Lập Hóa Đơn / HĐĐT</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 1-Click Shipment Modal */}
      <ShipmentFormModal
        isOpen={isShipmentModalOpen}
        onClose={() => setIsShipmentModalOpen(false)}
        onSuccess={() => {
          fetchOrderDetail()
          setIsShipmentModalOpen(false)
        }}
        initialOrderId={order.id}
      />

      {/* 1-Click Invoice Modal */}
      <InvoiceFormModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        onSuccess={() => {
          fetchOrderDetail()
          setIsInvoiceModalOpen(false)
        }}
        initialOrderId={order.id}
      />
    </div>
  )
}
