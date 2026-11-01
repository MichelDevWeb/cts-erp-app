import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  ShoppingCart,
  Plus,
  Search,
  Truck,
  Clock,
  CheckCircle2,
  RefreshCw,
  Eye,
  FileText,
  Check,
  Printer,
  XCircle,
  ChevronDown,
  Copy,
  Trash2,
  AlertTriangle,
  Loader2,
  MoreHorizontal,
} from 'lucide-react'
import { PageContainer } from '@/components/layout/page'
import { TableActionIconButton } from '@/components/common/TableActionIconButton'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { getOrders, updateOrderStatus, deleteOrder, deleteOrders } from '@/api/orders'
import { OrderFormModal } from '@/components/orders/OrderFormModal'
import { ShipmentFormModal } from '@/components/shipments/ShipmentFormModal'
import { InvoiceFormModal } from '@/components/invoices/InvoiceFormModal'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { useTableSelection } from '@/hooks/useTableSelection'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

type Order = any

export function OrdersPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false)
  const [selectedOrderForShipment, setSelectedOrderForShipment] = useState<string | null>(null)
  const [isShipmentModalOpen, setIsShipmentModalOpen] = useState(false)
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<string | null>(null)
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false)
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)

  // Single delete modal state
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleQuickUpdateStatus = async (orderId: string, newStatus: any, e?: React.MouseEvent) => {
    e?.stopPropagation()
    try {
      setUpdatingOrderId(orderId)
      await updateOrderStatus(orderId, newStatus)
      toast.success(`Đã cập nhật trạng thái đơn sang "${newStatus}".`)
      await fetchOrders()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể cập nhật trạng thái đơn.')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  const handleQuickPrint = (order: Order, e?: React.MouseEvent) => {
    e?.stopPropagation()
    const printWindow = window.open('', '_blank', 'width=800,height=600')
    if (!printWindow) return

    const html = `
      <html>
        <head>
          <title>Phiếu Xuất Bán Than - ${order.order_number}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #1e293b; }
            .header { text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 20px; }
            .company { font-size: 16px; font-weight: bold; color: #0284c7; text-transform: uppercase; }
            .title { font-size: 20px; font-weight: 800; margin-top: 6px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; font-size: 13px; }
            .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-weight: bold; background: #e0f2fe; color: #0369a1; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
            th { background: #f8fafc; font-weight: 600; }
            .total { text-align: right; font-size: 15px; font-weight: bold; margin-top: 20px; }
            .footer { margin-top: 40px; display: flex; justify-content: space-between; text-align: center; font-size: 13px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="company">HỆ THỐNG PHÂN PHỐI THAN & NĂNG LƯỢNG CTS ERP</div>
            <div class="title">PHIẾU ĐƠN HÀNG XUẤT BÁN KIÊM LỆNH CÂN TẢI</div>
            <div>Mã đơn: <strong>${order.order_number}</strong> | Ngày lập: ${new Date(order.order_date).toLocaleDateString('vi-VN')}</div>
          </div>
          <div class="grid">
            <div>
              <p><strong>Khách hàng:</strong> ${order.customer?.name || 'Khách vãng lai'}</p>
              <p><strong>Số điện thoại:</strong> ${order.contact_phone || order.customer?.phone || '—'}</p>
              <p><strong>Địa chỉ giao than:</strong> ${order.delivery_address || order.customer?.address || 'Tại bãi kho'}</p>
            </div>
            <div>
              <p><strong>Trạng thái đơn:</strong> <span class="badge">${order.status}</span></p>
              <p><strong>Tổng tải trọng than:</strong> <strong>${order.total_weight_kg ? (order.total_weight_kg).toLocaleString('vi-VN') + ' kg (' + (order.total_weight_kg / 1000).toFixed(2) + ' tấn)' : '—'}</strong></p>
              <p><strong>Phương tiện điều xe:</strong> ${order.suggested_vehicle_type || 'Tự túc phương tiện'}</p>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>STT</th>
                <th>Mặt hàng than</th>
                <th>Quy cách / Đơn vị</th>
                <th style="text-align: right;">Số lượng</th>
                <th style="text-align: right;">Tải trọng</th>
                <th style="text-align: right;">Đơn giá</th>
                <th style="text-align: right;">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              ${(order.order_items || []).map((item: any, idx: number) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td><strong>${item.product?.name || 'Than hàng hóa'}</strong></td>
                  <td>${item.product?.unit || 'Bao'}</td>
                  <td style="text-align: right;">${item.quantity?.toLocaleString('vi-VN')}</td>
                  <td style="text-align: right;">${item.weight_kg ? item.weight_kg.toLocaleString('vi-VN') + ' kg' : '—'}</td>
                  <td style="text-align: right;">${item.unit_price?.toLocaleString('vi-VN')} đ</td>
                  <td style="text-align: right;"><strong>${item.line_total?.toLocaleString('vi-VN')} đ</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="total">
            Tổng cộng tiền thanh toán: <span style="color: #0284c7; font-size: 18px;">${order.total_amount?.toLocaleString('vi-VN')} VNĐ</span>
          </div>
          <div class="footer">
            <div>
              <p><strong>Người Lập Đơn</strong></p>
              <br/><br/><br/>
              <p>(Ký & ghi rõ họ tên)</p>
            </div>
            <div>
              <p><strong>Thủ Kho Bãi Cân</strong></p>
              <br/><br/><br/>
              <p>(Ký & xác nhận kg tải)</p>
            </div>
            <div>
              <p><strong>Tài Xế Nhận Hàng</strong></p>
              <br/><br/><br/>
              <p>(Ký & nhận lệnh xe)</p>
            </div>
          </div>
        </body>
      </html>
    `
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
    }, 250)
  }

  const fetchOrders = async () => {
    try {
      setLoading(true)
      const data = await getOrders()
      setOrders(data)
    } catch (err: any) {
      toast.error('Không thể tải danh sách đơn hàng.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrders()
  }, [])

  useEffect(() => {
    const action = searchParams.get('action')
    if (action === 'create') {
      setIsOrderModalOpen(true)
      setSearchParams((params) => {
        params.delete('action')
        return params
      })
    }
  }, [searchParams, setSearchParams])

  const filteredOrders = orders.filter((o) => {
    const q = search.toLowerCase()
    const matchesSearch =
      o.order_number?.toLowerCase().includes(q) ||
      o.customer?.name?.toLowerCase().includes(q) ||
      o.contact_phone?.toLowerCase().includes(q) ||
      o.customer?.phone?.toLowerCase().includes(q)

    const matchesStatus =
      statusFilter === 'all'
        ? true
        : o.status === statusFilter ||
          (statusFilter === 'draft' && o.status === 'pending') ||
          (statusFilter === 'confirmed' && o.status === 'processing') ||
          (statusFilter === 'completed' && o.status === 'delivered') ||
          (statusFilter === 'canceled' && o.status === 'cancelled')

    return matchesSearch && matchesStatus
  })

  // Table selection hook
  const {
    selectedIds,
    selectedIdList,
    selectedCount,
    isSelected,
    toggleSelect,
    clearSelection,
    toggleSelectAll,
    isAllSelected,
    isIndeterminate,
  } = useTableSelection(filteredOrders)

  // Quick stats
  const totalOrders = orders.length
  const pendingOrders = orders.filter((o) => o.status === 'draft' || o.status === 'confirmed' || o.status === 'pending' || o.status === 'processing').length
  const shippedOrders = orders.filter((o) => o.status === 'shipped').length
  const deliveredOrders = orders.filter((o) => o.status === 'completed' || o.status === 'delivered').length

  // Bulk delete execution
  const handleBulkDelete = async () => {
    try {
      setIsDeleting(true)
      await deleteOrders(selectedIdList)
      toast.success(`Đã xóa thành công ${selectedCount} đơn hàng.`)
      clearSelection()
      await fetchOrders()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa các đơn hàng đã chọn.')
    } finally {
      setIsDeleting(false)
    }
  }

  // Single delete execution
  const handleConfirmSingleDelete = async () => {
    if (!orderToDelete) return
    try {
      setIsDeleting(true)
      await deleteOrder(orderToDelete.id)
      toast.success(`Đã xóa đơn hàng ${orderToDelete.order_number} thành công.`)
      setOrderToDelete(null)
      await fetchOrders()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa đơn hàng.')
    } finally {
      setIsDeleting(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
      case 'pending':
        return <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-[10px] px-1.5 py-0.5">Chờ duyệt / Nháp</Badge>
      case 'confirmed':
      case 'processing':
        return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[10px] px-1.5 py-0.5">Đã xác nhận</Badge>
      case 'shipped':
        return <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20 text-[10px] px-1.5 py-0.5">Đang vận chuyển</Badge>
      case 'completed':
      case 'delivered':
        return <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] px-1.5 py-0.5">Đã hoàn tất</Badge>
      case 'canceled':
      case 'cancelled':
        return <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 text-[10px] px-1.5 py-0.5">Đã hủy</Badge>
      default:
        return <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">{status}</Badge>
    }
  }

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Danh Sách Đơn Hàng Xuất Bán
            </h1>
            <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-xs">
              {totalOrders} đơn hàng
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quản lý các đơn đặt hàng từ đối tác, theo dõi tải trọng và tiến độ bốc xếp giao nhận
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchOrders}
            disabled={loading}
            className="h-8 gap-1.5 text-xs"
            title="Làm mới danh sách đơn hàng"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>

          <Button
            size="sm"
            onClick={() => setIsOrderModalOpen(true)}
            className="h-8 gap-1.5 text-xs shadow-sm font-semibold"
            title="Mở biểu mẫu lập đơn xuất bán hàng hóa mới"
          >
            <Plus className="h-3.5 w-3.5" />
            Lập Đơn Bán Mới
          </Button>
        </div>
      </div>

      {/* KPI Cards (Compact Dense) */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Tổng Đơn Bán
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <ShoppingCart className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold">{totalOrders}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Tất cả các thời điểm</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Đang Chuẩn Bị Hàng
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600">
              <Clock className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold">{pendingOrders}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Cần thủ kho bốc xếp</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Xe Đang Giao Hàng
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600">
              <Truck className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold">{shippedOrders}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Đang trên đường đến điểm giao</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Đã Giao Thành Công
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold">{deliveredOrders}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Đã nghiệm thu biên bản</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Quick Status Tabs (Dense Toolbar) */}
      <div className="space-y-2 bg-card p-2.5 rounded-xl border border-border/80 shadow-2xs">
        {/* Quick Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-xs">
          <button
            onClick={() => setStatusFilter('all')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusFilter === 'all'
                ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Tất cả</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-background/20 font-bold">
              {orders.length}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('draft')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusFilter === 'draft'
                ? 'bg-amber-500 text-white shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Chờ duyệt / Nháp</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/20 text-amber-600 font-bold">
              {orders.filter((o) => o.status === 'draft' || o.status === 'pending').length}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('confirmed')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusFilter === 'confirmed'
                ? 'bg-blue-600 text-white shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Đã xác nhận</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-500/20 text-blue-600 font-bold">
              {orders.filter((o) => o.status === 'confirmed' || o.status === 'processing').length}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('shipped')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusFilter === 'shipped'
                ? 'bg-purple-600 text-white shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Đang giao hàng</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-purple-500/20 text-purple-600 font-bold">
              {orders.filter((o) => o.status === 'shipped').length}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('completed')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusFilter === 'completed'
                ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Đã hoàn tất</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-600 font-bold">
              {orders.filter((o) => o.status === 'completed' || o.status === 'delivered').length}
            </span>
          </button>
        </div>

        {/* Search input bar */}
        <div className="flex flex-col sm:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Tìm mã đơn, tên khách hàng, số điện thoại đối tác..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs bg-background"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-44 h-8 px-2.5 text-xs bg-background border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
          >
            <option value="all">Lọc: Tất cả trạng thái</option>
            <option value="draft">Chờ duyệt / Nháp</option>
            <option value="confirmed">Đã xác nhận / Chuẩn bị</option>
            <option value="shipped">Đang vận chuyển</option>
            <option value="completed">Đã giao thành công</option>
            <option value="canceled">Đã hủy đơn</option>
          </select>
        </div>
      </div>

      {/* Orders Table (Compact Dense View) */}
      <Card className="border-border/80 overflow-hidden shadow-xs">
        <CardContent className="p-0">
          {loading ? (
            <div className="py-10 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Đang tải danh sách đơn hàng...</span>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mx-auto mb-2">
                <ShoppingCart className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-semibold text-foreground">Không tìm thấy đơn hàng nào</p>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-sm mx-auto">
                Chưa có đơn hàng phù hợp với bộ lọc hiện tại. Bạn có thể lập đơn bán mới ngay bây giờ.
              </p>
              <Button
                size="sm"
                onClick={() => setIsOrderModalOpen(true)}
                className="mt-3 gap-1.5 text-xs h-7"
                title="Mở biểu mẫu lập đơn bán mới"
              >
                <Plus className="h-3 w-3" />
                Lập Đơn Bán Mới
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border/80">
                  <tr>
                    <th className="w-9 px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = isIndeterminate
                        }}
                        onChange={toggleSelectAll}
                        className="rounded border-border h-3.5 w-3.5 cursor-pointer text-primary focus:ring-primary"
                        aria-label="Chọn tất cả đơn hàng"
                      />
                    </th>
                    <th className="px-3 py-2">Mã Đơn</th>
                    <th className="px-3 py-2">Khách Hàng / Đối Tác</th>
                    <th className="px-3 py-2">Ngày Lập</th>
                    <th className="px-3 py-2 text-right">Tổng Tải Trọng</th>
                    <th className="px-3 py-2">Phương Tiện Chở</th>
                    <th className="px-3 py-2 text-right">Tổng Tiền</th>
                    <th className="px-3 py-2 text-center">Trạng Thái</th>
                    <th className="px-3 py-2 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredOrders.map((order) => {
                    const selected = isSelected(order.id)
                    return (
                      <tr
                        key={order.id}
                        className={cn(
                          'hover:bg-muted/30 transition-colors cursor-pointer',
                          selected && 'bg-primary/5 hover:bg-primary/10'
                        )}
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        <td className="w-9 px-2 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(e) => toggleSelect(order.id, e as any)}
                            className="rounded border-border h-3.5 w-3.5 cursor-pointer text-primary focus:ring-primary"
                            aria-label={`Chọn đơn ${order.order_number}`}
                          />
                        </td>
                        <td className="px-3 py-1.5 font-mono font-bold text-xs text-primary">
                          {order.order_number}
                        </td>
                        <td className="px-3 py-1.5">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-foreground text-xs leading-tight">
                              {order.customer?.name || 'Khách vãng lai'}
                            </p>
                            <p className="text-[11px] text-muted-foreground leading-tight">
                              {order.contact_phone || order.customer?.phone || '—'}
                            </p>
                          </div>
                        </td>
                        <td className="px-3 py-1.5 text-xs text-muted-foreground whitespace-nowrap">
                          {order.order_date ? new Date(order.order_date).toLocaleDateString('vi-VN') : '—'}
                        </td>
                        <td className="px-3 py-1.5 text-right font-bold text-xs text-foreground whitespace-nowrap">
                          {order.total_weight_kg ? `${order.total_weight_kg.toLocaleString('vi-VN')} kg` : '—'}
                          {order.total_weight_kg ? (
                            <span className="block text-[10px] text-muted-foreground font-normal">
                              ({(order.total_weight_kg / 1000).toFixed(2)} tấn)
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-1.5 text-xs text-muted-foreground">
                          {order.suggested_vehicle_type ? (
                            <div className="flex items-center gap-1.5">
                              <Truck className="h-3 w-3 text-primary shrink-0" />
                              <span className="truncate max-w-[130px]">{order.suggested_vehicle_type}</span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right font-bold text-xs text-foreground whitespace-nowrap">
                          {order.total_amount ? `${order.total_amount.toLocaleString('vi-VN')} đ` : '0 đ'}
                        </td>
                        <td className="px-3 py-1.5 text-center whitespace-nowrap">
                          {getStatusBadge(order.status)}
                        </td>
                        <td className="px-3 py-1.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {/* Primary 1-Click Status Flow Button */}
                            {(order.status === 'draft' || order.status === 'pending') && (
                              <TableActionIconButton
                                icon={<Check className="h-3.5 w-3.5" />}
                                label="Xác nhận đơn hàng"
                                colorScheme="blue"
                                disabled={updatingOrderId === order.id}
                                onClick={(e) => handleQuickUpdateStatus(order.id, 'confirmed', e)}
                              />
                            )}

                            {(order.status === 'confirmed' || order.status === 'processing') && (
                              <TableActionIconButton
                                icon={<Truck className="h-3.5 w-3.5" />}
                                label="Xuất bến vận chuyển"
                                colorScheme="purple"
                                disabled={updatingOrderId === order.id}
                                onClick={(e) => handleQuickUpdateStatus(order.id, 'shipped', e)}
                              />
                            )}

                            {order.status === 'shipped' && (
                              <TableActionIconButton
                                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                label="Hoàn tất đơn hàng"
                                colorScheme="emerald"
                                disabled={updatingOrderId === order.id}
                                onClick={(e) => handleQuickUpdateStatus(order.id, 'completed', e)}
                              />
                            )}

                            {/* Quick View Button */}
                            <TableActionIconButton
                              icon={<Eye className="h-3.5 w-3.5" />}
                              label="Xem chi tiết đơn"
                              colorScheme="default"
                              onClick={() => navigate(`/orders/${order.id}`)}
                            />

                            {/* Dropdown Menu Thao Tác Mở Rộng */}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <TableActionIconButton
                                  icon={<MoreHorizontal className="h-3.5 w-3.5" />}
                                  label="Thao tác mở rộng"
                                  colorScheme="default"
                                />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
                                <DropdownMenuLabel className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                  Nghiệp Vụ Liên Quan
                                </DropdownMenuLabel>

                                <DropdownMenuItem
                                  onClick={() => {
                                    setSelectedOrderForShipment(order.id)
                                    setIsShipmentModalOpen(true)
                                  }}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Truck className="h-3.5 w-3.5 text-primary shrink-0" />
                                  <div>
                                    <p className="font-medium text-xs">Điều xe vận chuyển</p>
                                    <p className="text-[10px] text-muted-foreground">
                                      Tải trọng: {order.total_weight_kg ? `${order.total_weight_kg.toLocaleString('vi-VN')} kg` : 'Chưa rõ'}
                                    </p>
                                  </div>
                                </DropdownMenuItem>

                                <DropdownMenuItem
                                  onClick={() => {
                                    setSelectedOrderForInvoice(order.id)
                                    setIsInvoiceModalOpen(true)
                                  }}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                  <div>
                                    <p className="font-medium text-xs">Xuất hóa đơn / HĐĐT</p>
                                    <p className="text-[10px] text-muted-foreground">
                                      Tổng tiền: {order.total_amount ? `${order.total_amount.toLocaleString('vi-VN')} đ` : '0 đ'}
                                    </p>
                                  </div>
                                </DropdownMenuItem>

                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                  Tiện Ích & In Ấn
                                </DropdownMenuLabel>

                                <DropdownMenuItem
                                  onClick={() => navigate(`/orders/${order.id}`)}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Eye className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <span className="text-xs">Xem chi tiết đơn hàng</span>
                                </DropdownMenuItem>

                                <DropdownMenuItem
                                  onClick={(e) => handleQuickPrint(order, e)}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Printer className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <span className="text-xs">In phiếu xuất kho</span>
                                </DropdownMenuItem>

                                <DropdownMenuItem
                                  onClick={() => {
                                    navigator.clipboard.writeText(order.order_number)
                                    toast.success(`Đã sao chép mã đơn ${order.order_number}`)
                                  }}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <span className="text-xs">Sao chép mã đơn hàng</span>
                                </DropdownMenuItem>

                                {order.status !== 'cancelled' && order.status !== 'completed' && (
                                  <DropdownMenuItem
                                    onClick={(e) => handleQuickUpdateStatus(order.id, 'cancelled', e)}
                                    className="cursor-pointer gap-2 py-1.5 text-amber-600 focus:text-amber-700"
                                  >
                                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                                    <span className="text-xs">Hủy đơn hàng này</span>
                                  </DropdownMenuItem>
                                )}

                                <DropdownMenuSeparator />

                                {/* Single Delete Action */}
                                <DropdownMenuItem
                                  onClick={() => setOrderToDelete(order)}
                                  className="cursor-pointer gap-2 py-1.5 text-destructive focus:text-destructive font-medium"
                                >
                                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                  <span className="text-xs">Xóa đơn hàng</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bulk Actions Floating Bar */}
      <BulkActionsBar
        selectedCount={selectedCount}
        entityLabel="đơn hàng"
        onClear={clearSelection}
        onDelete={handleBulkDelete}
        isDeleting={isDeleting}
      />

      {/* Single Delete Confirmation Modal */}
      <Dialog open={!!orderToDelete} onOpenChange={(open: boolean) => !open && setOrderToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-1.5">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle className="text-center text-base">
              Xóa đơn hàng {orderToDelete?.order_number}
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Bạn có chắc chắn muốn xóa vĩnh viễn đơn hàng{' '}
              <strong className="text-foreground">{orderToDelete?.order_number}</strong> của khách hàng{' '}
              <strong className="text-foreground">{orderToDelete?.customer?.name || 'Khách vãng lai'}</strong>?
              <br />
              <span className="text-[11px] text-amber-600 dark:text-amber-400 mt-2 block font-medium">
                ⚠️ Các phiếu điều xe gắn liền với đơn hàng này sẽ bị dọn dẹp theo.
              </span>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex sm:justify-center gap-2 mt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOrderToDelete(null)}
              disabled={isDeleting}
              className="w-full sm:w-auto text-xs"
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmSingleDelete}
              disabled={isDeleting}
              className="w-full sm:w-auto text-xs gap-1.5"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Đang xóa...
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  Xác nhận xóa
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal create order */}
      <OrderFormModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        onSuccess={fetchOrders}
      />

      {/* Modal 1-Click Shipment */}
      <ShipmentFormModal
        isOpen={isShipmentModalOpen}
        onClose={() => {
          setIsShipmentModalOpen(false)
          setSelectedOrderForShipment(null)
        }}
        onSuccess={() => {
          fetchOrders()
          setIsShipmentModalOpen(false)
          setSelectedOrderForShipment(null)
        }}
        initialOrderId={selectedOrderForShipment || undefined}
      />

      {/* Modal 1-Click Invoice */}
      <InvoiceFormModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false)
          setSelectedOrderForInvoice(null)
        }}
        onSuccess={() => {
          fetchOrders()
          setIsInvoiceModalOpen(false)
          setSelectedOrderForInvoice(null)
        }}
        initialOrderId={selectedOrderForInvoice || undefined}
      />
    </PageContainer>
  )
}
