import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Truck,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Scale,
  User,
  Navigation,
  Copy,
  Check,
  LayoutGrid,
  List,
  FileCheck,
  Printer,
  ChevronDown,
  MapPin,
  Trash2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  MoreHorizontal,
} from 'lucide-react'
import {
  PageContainer,
  PageHeader,
  PageStatsGrid,
  PageStatCard,
  PageFilterBar,
  DataTableWrapper,
} from '@/components/layout/page'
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
import { Select } from '@/components/ui/select'
import { getShipments, updateShipmentStatus, deleteShipment, deleteShipments } from '@/api/shipments'
import { ShipmentFormModal } from '@/components/shipments/ShipmentFormModal'
import { ShipmentTrackingModal } from '@/components/shipments/ShipmentTrackingModal'
import { ProofOfDeliveryModal } from '@/components/shipments/ProofOfDeliveryModal'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { useTableSelection } from '@/hooks/useTableSelection'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

export function ShipmentsPage() {
  const { toast } = useToast()
  const [shipments, setShipments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table')
  const [updatingShipmentId, setUpdatingShipmentId] = useState<string | null>(null)

  // Single delete state
  const [shipmentToDelete, setShipmentToDelete] = useState<any | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [trackingShipment, setTrackingShipment] = useState<any | null>(null)
  const [podShipment, setPodShipment] = useState<any | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleAdvanceMilestone = async (s: any, nextStatus: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      setUpdatingShipmentId(s.id)
      await updateShipmentStatus(s.id, nextStatus, {
        title,
        description: `Cập nhật tiến trình bởi điều phối viên lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`,
        location: s.pickup_address || 'Bãi than kho Khánh Hội',
      })
      toast.success(`Đã cập nhật tiến trình chuyến ${s.shipment_number}: ${title}!`)
      await loadShipments()
    } catch (err: any) {
      toast.error(err.message || 'Không thể cập nhật tiến trình chuyến xe')
    } finally {
      setUpdatingShipmentId(null)
    }
  }

  const loadShipments = async () => {
    try {
      setLoading(true)
      const data = await getShipments()
      setShipments(data || [])
    } catch (err) {
      console.error('Error fetching shipments:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadShipments()
  }, [])

  const filteredShipments = shipments.filter((s) => {
    const matchesSearch =
      (s.shipment_number || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.order?.customer?.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.driver_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.license_plate || '').toLowerCase().includes(search.toLowerCase())

    const matchesStatus =
      statusFilter === 'all' ? true : s.status === statusFilter

    return matchesSearch && matchesStatus
  })

  // KPIs
  const totalCount = shipments.length
  const pendingCount = shipments.filter((s) => s.status === 'pending').length
  const loadingCount = shipments.filter((s) => s.status === 'loading').length
  const inTransitCount = shipments.filter(
    (s) => s.status === 'in_transit' || s.status === 'out_for_delivery'
  ).length
  const deliveredCount = shipments.filter((s) => s.status === 'delivered').length
  const totalInTransitWeightKg = shipments
    .filter((s) => s.status === 'in_transit' || s.status === 'out_for_delivery')
    .reduce((acc, cur) => acc + (cur.total_weight_kg || 0), 0)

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
  } = useTableSelection(filteredShipments)

  // Bulk delete execution
  const handleBulkDelete = async () => {
    try {
      setIsDeleting(true)
      await deleteShipments(selectedIdList)
      toast.success(`Đã xóa thành công ${selectedCount} chuyến xe.`)
      clearSelection()
      await loadShipments()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa các chuyến xe đã chọn.')
    } finally {
      setIsDeleting(false)
    }
  }

  // Single delete execution
  const handleConfirmSingleDelete = async () => {
    if (!shipmentToDelete) return
    try {
      setIsDeleting(true)
      await deleteShipment(shipmentToDelete.id)
      toast.success(`Đã xóa chuyến vận chuyển ${shipmentToDelete.shipment_number || ''} thành công.`)
      setShipmentToDelete(null)
      await loadShipments()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa chuyến xe.')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleCopyLink = (shipment: any, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!shipment.public_tracking_token) return
    const url = `${window.location.origin}/track/${shipment.public_tracking_token}`
    navigator.clipboard.writeText(url)
    setCopiedId(shipment.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'delivered':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Đã giao thành công
          </Badge>
        )
      case 'in_transit':
      case 'out_for_delivery':
        return (
          <Badge className="bg-purple-500/10 text-purple-600 border-purple-500/20 text-xs animate-pulse">
            <Truck className="h-3 w-3 mr-1" />
            Đang vận chuyển
          </Badge>
        )
      case 'loading':
        return (
          <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs">
            <Scale className="h-3 w-3 mr-1" />
            Đang bốc than
          </Badge>
        )
      case 'pending':
        return (
          <Badge variant="outline" className="bg-slate-500/10 text-slate-600 border-slate-500/20 text-xs">
            <Clock className="h-3 w-3 mr-1" />
            Chuẩn bị xuất kho
          </Badge>
        )
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  // Kanban column definitions
  const kanbanColumns = [
    { key: 'pending', title: 'Chuẩn bị xuất bến', badgeBg: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
    { key: 'loading', title: 'Đang bốc dỡ than', badgeBg: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
    { key: 'in_transit', title: 'Đang trên đường giao', badgeBg: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
    { key: 'delivered', title: 'Đã giao & Nghiệm thu', badgeBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  ]

  return (
    <PageContainer>
      {/* Header */}
      <PageHeader
        title="Điều Phối Vận Chuyển & Giao Hàng"
        description="Phân bổ tải trọng xe, theo dõi lộ trình 5 bước Grab-style, chụp ảnh PoD và cấp link tra cứu công khai"
        badge={`${totalCount} Chuyến xe`}
        actions={
          <div className="flex items-center gap-2">
            {/* View mode switcher */}
            <div className="flex items-center rounded-lg border border-border bg-card p-0.5 shadow-2xs">
              <Button
                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('table')}
                className="h-7 px-2.5 text-xs gap-1 cursor-pointer font-medium"
              >
                <List className="h-3 w-3" />
                Bảng Danh Sách
              </Button>
              <Button
                variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('kanban')}
                className="h-7 px-2.5 text-xs gap-1 cursor-pointer font-medium"
              >
                <LayoutGrid className="h-3 w-3" />
                Kanban
              </Button>
            </div>

            <Button
              onClick={() => setShowCreateModal(true)}
              size="sm"
              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer shadow-2xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Tạo Chuyến Giao Mới
            </Button>
          </div>
        }
      />

      {/* KPI Cards (Micro-dense) */}
      <PageStatsGrid columns={4}>
        <PageStatCard
          label="Xe Đang Trên Đường"
          value={`${inTransitCount} Tuyến`}
          subtitle="Đang di chuyển đến điểm giao"
          icon={Truck}
          variant="purple"
        />
        <PageStatCard
          label="Khối Lượng Đang Chở"
          value={`${(totalInTransitWeightKg / 1000).toFixed(1)} Tấn`}
          subtitle={`≈ ${totalInTransitWeightKg.toLocaleString('vi-VN')} kg than`}
          icon={Scale}
          variant="amber"
        />
        <PageStatCard
          label="Giao Thành Công"
          value={`${deliveredCount} Chuyến`}
          subtitle="Đã có ảnh nghiệm thu & chữ ký"
          icon={CheckCircle2}
          variant="emerald"
        />
        <PageStatCard
          label="Tổng Chuyến Xe"
          value={`${totalCount} Chuyến`}
          subtitle="Đã được lên kế hoạch"
          icon={Navigation}
          variant="default"
        />
      </PageStatsGrid>

      {/* Quick Status Filter Tabs with Counts */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
        {[
          { key: 'all', label: 'Tất cả', count: totalCount },
          { key: 'pending', label: 'Chuẩn bị xe', count: pendingCount },
          { key: 'loading', label: 'Đang bốc than', count: shipments.filter((s) => s.status === 'loading').length },
          { key: 'in_transit', label: 'Đang giao', count: inTransitCount },
          { key: 'delivered', label: 'Đã giao', count: deliveredCount },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer',
              statusFilter === tab.key
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50'
            )}
          >
            <span>{tab.label}</span>
            <span
              className={cn(
                'text-[10px] px-1.5 py-0.2 rounded-full font-mono',
                statusFilter === tab.key
                  ? 'bg-primary-foreground/20 text-primary-foreground'
                  : 'bg-background text-foreground'
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <PageFilterBar>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Tìm theo mã chuyến, tên tài xế, biển số xe..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-8 text-xs bg-muted/40"
              />
            </div>

            <div className="w-full sm:w-56 shrink-0">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                title="Lọc chuyến xe theo trạng thái vận chuyển"
                className="h-8 text-xs"
              >
                <option value="all">Tất cả trạng thái ({totalCount})</option>
                <option value="pending">Chuẩn bị xuất kho</option>
                <option value="loading">Đang bốc dỡ than</option>
                <option value="in_transit">Đang vận chuyển trên đường</option>
                <option value="delivered">Đã giao thành công</option>
              </Select>
            </div>
          </div>
        </div>
      </PageFilterBar>

      {/* Main View: Table vs Kanban */}
      {viewMode === 'table' ? (
        <DataTableWrapper
          loading={loading}
          loadingMessage="Đang tải danh sách chuyến vận chuyển..."
          empty={filteredShipments.length === 0}
          emptyTitle="Chưa có chuyến vận chuyển nào"
          emptyDescription="Chuyến giao sẽ được tạo khi bạn xuất kho đơn hàng hoặc bấm 'Tạo Chuyến Giao Mới' ở trên."
          emptyAction={
            <Button
              size="sm"
              onClick={() => setShowCreateModal(true)}
              className="mt-3 gap-1.5 text-xs h-7"
            >
              <Plus className="h-3 w-3" />
              Tạo Chuyến Giao Mới
            </Button>
          }
        >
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
                      aria-label="Chọn tất cả chuyến xe"
                    />
                  </th>
                  <th className="px-3 py-2">Mã Chuyến / Đơn</th>
                  <th className="px-3 py-2">Khách Hàng & Điểm Đến</th>
                  <th className="px-3 py-2">Tài Xế & Biển Số</th>
                  <th className="px-3 py-2 text-right">Tải Trọng</th>
                  <th className="px-3 py-2 text-center">Trạng Thái</th>
                  <th className="px-3 py-2 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                    {filteredShipments.map((s) => {
                      const weightKg = Number(s.total_weight_kg || 0)
                      const selected = isSelected(s.id)
                      return (
                        <tr
                          key={s.id}
                          onClick={() => setTrackingShipment(s)}
                          className={cn(
                            'hover:bg-muted/30 transition-colors cursor-pointer',
                            selected && 'bg-primary/5 hover:bg-primary/10'
                          )}
                        >
                          <td className="w-9 px-2 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={(e) => toggleSelect(s.id, e as any)}
                              className="rounded border-border h-3.5 w-3.5 cursor-pointer text-primary focus:ring-primary"
                              aria-label={`Chọn chuyến ${s.shipment_number}`}
                            />
                          </td>
                          <td className="px-3 py-1.5 whitespace-nowrap">
                            <span className="font-mono font-bold text-xs text-primary">
                              {s.shipment_number || 'GH-CHUA-CAP'}
                            </span>
                            {s.order?.order_number && (
                              <span className="block text-[10px] text-muted-foreground font-mono">
                                Đơn: {s.order.order_number}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-1.5">
                            <p className="font-semibold text-foreground text-xs leading-tight">
                              {s.order?.customer?.name || 'Khách nhận hàng'}
                            </p>
                            <p className="text-[11px] text-muted-foreground line-clamp-1 leading-tight">
                              {s.delivery_address || '—'}
                            </p>
                          </td>
                          <td className="px-3 py-1.5">
                            <div className="space-y-0.5">
                              <p className="font-semibold text-xs text-foreground flex items-center gap-1.5 leading-tight">
                                <User className="h-3 w-3 text-muted-foreground" />
                                {s.driver_name || 'Chưa gán tài xế'}
                              </p>
                              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-mono leading-tight">
                                <span>{s.license_plate || '—'}</span>
                                {s.driver_phone && (
                                  <>
                                    <span>•</span>
                                    <span>{s.driver_phone}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-1.5 text-right font-bold text-xs text-foreground whitespace-nowrap">
                            {weightKg >= 1000 ? (
                              <div>
                                {(weightKg / 1000).toFixed(2)} <span className="text-[10px] font-normal text-muted-foreground">Tấn</span>
                                <span className="block text-[10px] text-muted-foreground font-normal">
                                  ({weightKg.toLocaleString('vi-VN')} kg)
                                </span>
                              </div>
                            ) : (
                              `${weightKg.toLocaleString('vi-VN')} kg`
                            )}
                          </td>
                          <td className="px-3 py-1.5 text-center whitespace-nowrap">
                            {getStatusBadge(s.status)}
                          </td>
                          <td className="px-3 py-1.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              {/* Primary Action Button (Icon-only with Tooltip) */}
                              {s.status === 'pending' && (
                                <TableActionIconButton
                                  icon={<Truck className="h-3.5 w-3.5" />}
                                  label="Bốc than tại bãi kho"
                                  colorScheme="amber"
                                  disabled={updatingShipmentId === s.id}
                                  onClick={(e) => handleAdvanceMilestone(s, 'loading', 'Bắt đầu bốc dỡ than tại bãi kho', e)}
                                />
                              )}

                              {s.status === 'loading' && (
                                <TableActionIconButton
                                  icon={<Navigation className="h-3.5 w-3.5" />}
                                  label="Xuất bến & Giao hàng"
                                  colorScheme="purple"
                                  disabled={updatingShipmentId === s.id}
                                  onClick={(e) => handleAdvanceMilestone(s, 'in_transit', 'Xe tải xuất bến và đang vận chuyển', e)}
                                />
                              )}

                              {s.status === 'in_transit' && (
                                <TableActionIconButton
                                  icon={<Check className="h-3.5 w-3.5" />}
                                  label="Xe đã đến điểm giao"
                                  colorScheme="blue"
                                  disabled={updatingShipmentId === s.id}
                                  onClick={(e) => handleAdvanceMilestone(s, 'out_for_delivery', 'Xe đã đến điểm giao, chuẩn bị hạ hàng', e)}
                                />
                              )}

                              {(s.status === 'out_for_delivery') && (
                                <TableActionIconButton
                                  icon={<FileCheck className="h-3.5 w-3.5" />}
                                  label="Chụp ảnh bãi & Ký PoD"
                                  colorScheme="emerald"
                                  onClick={() => setPodShipment(s)}
                                />
                              )}

                              {s.status === 'delivered' && (
                                <TableActionIconButton
                                  icon={<Navigation className="h-3.5 w-3.5" />}
                                  label="Xem lộ trình giao than"
                                  colorScheme="default"
                                  onClick={() => setTrackingShipment(s)}
                                />
                              )}

                              {/* Print Waybill */}
                              <TableActionIconButton
                                icon={<Printer className="h-3.5 w-3.5" />}
                                label="In phiếu điều xe & lệnh vận chuyển"
                                colorScheme="default"
                                onClick={() => window.open(`/track/${s.public_tracking_token}`, '_blank')}
                              />

                              {/* Action Dropdown Menu */}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <TableActionIconButton
                                    icon={<MoreHorizontal className="h-3.5 w-3.5" />}
                                    label="Thao tác mở rộng"
                                    colorScheme="default"
                                  />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56">
                                  <DropdownMenuLabel className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Cập Nhật Lộ Trình
                                  </DropdownMenuLabel>

                                  <DropdownMenuItem
                                    onClick={() => setTrackingShipment(s)}
                                    className="cursor-pointer gap-2 py-1.5"
                                  >
                                    <Navigation className="h-3.5 w-3.5 text-primary shrink-0" />
                                    <div>
                                      <p className="font-medium text-xs">Theo dõi tiến độ 5 bước</p>
                                      <p className="text-[10px] text-muted-foreground">Xem timeline tài xế</p>
                                    </div>
                                  </DropdownMenuItem>

                                  {s.status !== 'delivered' && (
                                    <DropdownMenuItem
                                      onClick={() => setPodShipment(s)}
                                      className="cursor-pointer gap-2 py-1.5 text-emerald-600 focus:text-emerald-700"
                                    >
                                      <FileCheck className="h-3.5 w-3.5 shrink-0" />
                                      <div>
                                        <p className="font-medium text-xs">Ký nhận hàng PoD</p>
                                        <p className="text-[10px] text-muted-foreground">Chụp ảnh than & ký tên</p>
                                      </div>
                                    </DropdownMenuItem>
                                  )}

                                  <DropdownMenuSeparator />
                                  <DropdownMenuLabel className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    Tra Cứu & Dẫn Đường
                                  </DropdownMenuLabel>

                                  {s.delivery_maps_url && (
                                    <DropdownMenuItem
                                      onClick={() => window.open(s.delivery_maps_url, '_blank')}
                                      className="cursor-pointer gap-2 py-1.5"
                                    >
                                      <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                                      <span className="text-xs">Mở Google Maps dẫn đường</span>
                                    </DropdownMenuItem>
                                  )}

                                  <DropdownMenuItem
                                    onClick={(e) => handleCopyLink(s, e)}
                                    className="cursor-pointer gap-2 py-1.5"
                                  >
                                    <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <span className="text-xs">
                                      {copiedId === s.id ? 'Đã chép link theo dõi!' : 'Sao chép link theo dõi công khai'}
                                    </span>
                                  </DropdownMenuItem>

                                  <DropdownMenuItem
                                    onClick={() => window.open(`/track/${s.public_tracking_token}`, '_blank')}
                                    className="cursor-pointer gap-2 py-1.5"
                                  >
                                    <Printer className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <span className="text-xs">In Lệnh điều xe / Phiếu giao</span>
                                  </DropdownMenuItem>

                                  <DropdownMenuSeparator />

                                  {/* Single Delete Action */}
                                  <DropdownMenuItem
                                    onClick={() => setShipmentToDelete(s)}
                                    className="cursor-pointer gap-2 py-1.5 text-destructive focus:text-destructive font-medium"
                                  >
                                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                    <span className="text-xs">Xóa chuyến xe</span>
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
            </DataTableWrapper>
          ) : (
        /* Kanban Board View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kanbanColumns.map((col) => {
            const colShipments = filteredShipments.filter((s) => {
              if (col.key === 'in_transit') {
                return s.status === 'in_transit' || s.status === 'out_for_delivery'
              }
              return s.status === col.key
            })

            return (
              <div key={col.key} className="space-y-3">
                {/* Column Header */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-card border border-border shadow-xs">
                  <span className="text-xs font-bold text-foreground">{col.title}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${col.badgeBg}`}>
                    {colShipments.length}
                  </span>
                </div>

                {/* Cards in Column */}
                <div className="space-y-3 min-h-[300px]">
                  {colShipments.length === 0 ? (
                    <div className="p-6 text-center rounded-xl border border-dashed border-border/70 text-xs text-muted-foreground/60 italic">
                      Trống
                    </div>
                  ) : (
                    colShipments.map((s) => {
                      const weightKg = Number(s.total_weight_kg || 0)
                      return (
                        <Card
                          key={s.id}
                          onClick={() => setTrackingShipment(s)}
                          className="border-border/80 hover:border-primary/50 transition-all cursor-pointer shadow-xs hover:shadow-sm"
                        >
                          <CardContent className="p-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-mono font-bold text-xs text-primary">
                                {s.shipment_number}
                              </span>
                              <span className="text-[11px] font-bold text-foreground">
                                {weightKg >= 1000
                                  ? `${(weightKg / 1000).toFixed(1)} Tấn`
                                  : `${weightKg.toLocaleString('vi-VN')} kg`}
                              </span>
                            </div>

                            <div>
                              <p className="font-semibold text-xs text-foreground line-clamp-1">
                                {s.order?.customer?.name || 'Khách nhận'}
                              </p>
                              <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                                {s.delivery_address || '—'}
                              </p>
                            </div>

                            <div className="pt-1.5 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                              <span className="flex items-center gap-1 font-medium">
                                <User className="h-3 w-3" />
                                {s.driver_name || 'Chưa gán'}
                              </span>
                              <span className="font-mono text-[10px]">{s.license_plate || '—'}</span>
                            </div>

                            {/* Quick Action in Card */}
                            <div
                              className="pt-1 flex items-center justify-between"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => handleCopyLink(s, e)}
                                className="h-7 text-[10px] px-2 text-muted-foreground hover:text-primary gap-1 cursor-pointer"
                              >
                                {copiedId === s.id ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600" />
                                    Đã chép
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Link Khách
                                  </>
                                )}
                              </Button>

                              {s.status === 'out_for_delivery' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setPodShipment(s)}
                                  className="h-7 text-[11px] px-2 font-semibold text-emerald-600 border-emerald-500/30 hover:bg-emerald-50 cursor-pointer"
                                >
                                  Ký PoD
                                </Button>
                              ) : (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setTrackingShipment(s)}
                                  className="h-7 text-[11px] px-2.5 font-medium cursor-pointer"
                                >
                                  Lộ Trình
                                </Button>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Shipment Creation Modal */}
      <ShipmentFormModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={() => loadShipments()}
      />

      {/* Shipment Tracking Modal */}
      <ShipmentTrackingModal
        open={!!trackingShipment}
        onClose={() => setTrackingShipment(null)}
        shipment={trackingShipment}
        onStatusUpdated={() => {
          loadShipments()
          if (trackingShipment?.id) {
            // refresh tracking shipment object
            const updated = shipments.find((s) => s.id === trackingShipment.id)
            if (updated) setTrackingShipment(updated)
          }
        }}
        onOpenPoD={() => {
          setPodShipment(trackingShipment)
          setTrackingShipment(null)
        }}
      />

      {/* Proof of Delivery Modal */}
      <ProofOfDeliveryModal
        open={!!podShipment}
        onClose={() => setPodShipment(null)}
        shipment={podShipment}
        onSuccess={() => {
          loadShipments()
        }}
      />

      {/* Floating Bulk Actions Bar */}
      <BulkActionsBar
        selectedCount={selectedCount}
        entityLabel="chuyến xe"
        onClear={clearSelection}
        onDelete={handleBulkDelete}
        isDeleting={isDeleting}
      />

      {/* Single Delete Confirmation Dialog */}
      <Dialog open={!!shipmentToDelete} onOpenChange={(open: boolean) => !open && setShipmentToDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Xác nhận xóa chuyến xe
            </DialogTitle>
            <DialogDescription className="text-sm pt-2">
              Bạn có chắc chắn muốn xóa chuyến xe mã{' '}
              <strong className="text-foreground font-mono">
                {shipmentToDelete?.tracking_number || shipmentToDelete?.id?.slice(0, 8)}
              </strong>{' '}
              không? Lịch sử lộ trình và hình ảnh PoD liên quan cũng sẽ bị gỡ bỏ.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShipmentToDelete(null)}
              disabled={isDeleting}
            >
              Hủy
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmSingleDelete}
              disabled={isDeleting}
              className="gap-1.5"
            >
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Xác nhận xóa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
