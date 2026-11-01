import { useState, useEffect, useMemo } from 'react'
import {
  MapPin,
  Search,
  ExternalLink,
  Phone,
  Navigation,
  RefreshCw,
  Clock,
  Truck,
  Flame,
  AlertTriangle,
  ChevronDown,
  Copy,
  ShoppingCart,
  Eye,
  Check,
  Building,
  CheckCircle2,
  MoreHorizontal,
} from 'lucide-react'
import { TableActionIconButton } from '@/components/common/TableActionIconButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/useToast'
import { type Customer, getCustomers } from '@/api/customers'
import { BUSINESS_TYPES } from '@/lib/constants'
import {
  PageContainer,
  PageHeader,
  PageStatsGrid,
  PageStatCard,
  PageFilterBar,
  DataTableWrapper,
} from '@/components/layout/page'
import { useTableSelection } from '@/hooks/useTableSelection'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { OrderFormModal } from '@/components/orders/OrderFormModal'

export function DeliveryMapPage() {
  const { toast } = useToast()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBusinessType, setSelectedBusinessType] = useState('all')
  const [onlyWithMaps, setOnlyWithMaps] = useState(false)
  const [onlyWithCurfew, setOnlyWithCurfew] = useState(false)
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [orderModalCustomer, setOrderModalCustomer] = useState<Customer | null>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getCustomers({
        businessType: selectedBusinessType === 'all' ? undefined : selectedBusinessType,
        search: searchQuery,
      })
      setCustomers(data)
    } catch {
      toast.error('Không thể tải danh sách điểm giao hàng.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedBusinessType])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    loadData()
  }

  const getBizInfo = (type?: string | null) => {
    const found = BUSINESS_TYPES.find((b) => b.value === type)
    return found || { label: 'Khác', icon: '🏢' }
  }

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (onlyWithMaps && !c.google_maps_url) return false
      if (onlyWithCurfew && !c.delivery_notes) return false
      return true
    })
  }, [customers, onlyWithMaps, onlyWithCurfew])

  // Table selection hook for bulk actions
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
  } = useTableSelection(filteredCustomers)

  // KPIs
  const stats = useMemo(() => {
    const total = customers.length
    const withMaps = customers.filter((c) => Boolean(c.google_maps_url)).length
    const withoutMaps = total - withMaps
    const withCurfew = customers.filter((c) => Boolean(c.delivery_notes)).length
    const bbqCount = customers.filter(
      (c) => c.business_type === 'bbq_restaurant' || c.business_type === 'restaurant'
    ).length
    return { total, withMaps, withoutMaps, withCurfew, bbqCount }
  }, [customers])

  // Copy helper
  const handleCopy = (text: string, id: string, msg: string, e?: React.MouseEvent) => {
    e?.stopPropagation()
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    toast.success(msg)
    setTimeout(() => setCopiedId(null), 2000)
  }

  // Bulk copy addresses
  const handleBulkCopyAddresses = () => {
    const selectedCustomers = customers.filter((c) => selectedIds.has(c.id))
    const lines = selectedCustomers
      .map((c) => `${c.name} (${c.phone || 'Không SĐT'}): ${c.address || 'Chưa cập nhật địa chỉ'}`)
      .join('\n')
    navigator.clipboard.writeText(lines)
    toast.success(`Đã sao chép địa chỉ của ${selectedCount} điểm giao hàng.`)
    clearSelection()
  }

  return (
    <PageContainer>
      {/* Page Header */}
      <PageHeader
        title="Bản Đồ Tuyến Giao Hàng & Chỉ Đường"
        badge={
          <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-[11px] py-0">
            <Navigation className="h-3 w-3 mr-1 text-primary" /> {stats.total} điểm nhận hàng
          </Badge>
        }
        description="Tổng hợp danh sách các điểm nhận hàng của đối tác, hỗ trợ tài xế mở định vị Google Maps 1-chạm và kiểm soát giờ cấm tải đô thị."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={loading}
              className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
              title="Tải lại danh sách vị trí giao hàng"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </Button>
          </div>
        }
      />

      {/* KPI Cards (Dense Standard) */}
      <PageStatsGrid columns={4}>
        <PageStatCard
          label="Tổng điểm nhận hàng"
          value={stats.total}
          unit="cơ sở"
          subtext="Mạng lưới giao hàng hoạt động"
          icon={<MapPin className="h-4 w-4" />}
          iconClassName="bg-primary/10 text-primary"
        />

        <PageStatCard
          label="Đã có Google Maps"
          value={stats.withMaps}
          unit="điểm"
          subtext="Sẵn sàng chỉ đường 1 chạm"
          valueClassName="text-blue-600 dark:text-blue-400"
          icon={<Navigation className="h-4 w-4" />}
          iconClassName="bg-blue-500/10 text-blue-600"
          onClick={() => setOnlyWithMaps(!onlyWithMaps)}
          className={onlyWithMaps ? 'ring-1 ring-blue-500 bg-blue-500/5' : ''}
        />

        <PageStatCard
          label="Chưa cập nhật vị trí"
          value={stats.withoutMaps}
          unit="cơ sở"
          subtext="Cần bổ sung link Maps"
          valueClassName="text-amber-600 dark:text-amber-400"
          icon={<AlertTriangle className="h-4 w-4" />}
          iconClassName="bg-amber-500/10 text-amber-600"
        />

        <PageStatCard
          label="Có lưu ý cấm tải / giờ xe"
          value={stats.withCurfew}
          unit="tuyến"
          subtext="Cần chú ý khung giờ xe ben"
          valueClassName="text-orange-600 dark:text-orange-400"
          icon={<Clock className="h-4 w-4" />}
          iconClassName="bg-orange-500/10 text-orange-600"
          onClick={() => setOnlyWithCurfew(!onlyWithCurfew)}
          className={onlyWithCurfew ? 'ring-1 ring-orange-500 bg-orange-500/5' : ''}
        />
      </PageStatsGrid>

      {/* Filter and Search Bar (Dense Standard) */}
      <PageFilterBar>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Tìm theo tên khách hàng, mã, tuyến đường, SĐT..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs bg-muted/40"
            />
          </form>

          {/* Business Type Filter Dropdown */}
          <div className="w-full sm:w-56 shrink-0">
            <select
              value={selectedBusinessType}
              onChange={(e) => setSelectedBusinessType(e.target.value)}
              className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
              title="Lọc theo mô hình kinh doanh"
            >
              <option value="all">Tất cả mô hình ({stats.total})</option>
              {BUSINESS_TYPES.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.icon} {b.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant={onlyWithMaps ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setOnlyWithMaps(!onlyWithMaps)}
            className="h-8 text-xs gap-1 cursor-pointer"
            title="Lọc các điểm đã có định vị Google Maps"
          >
            <Navigation className="h-3.5 w-3.5 text-blue-500" />
            <span>Chỉ có Maps</span>
          </Button>

          <Button
            type="button"
            variant={onlyWithCurfew ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setOnlyWithCurfew(!onlyWithCurfew)}
            className="h-8 text-xs gap-1 cursor-pointer"
            title="Lọc các điểm có lưu ý giờ cấm tải hoặc lối vào xe ben"
          >
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            <span>Có lưu ý cấm tải</span>
          </Button>
        </div>
      </PageFilterBar>

      {/* Main Table: Dense Delivery Route Directory */}
      <DataTableWrapper
        loading={loading}
        loadingText="Đang tải dữ liệu bản đồ giao hàng..."
        empty={filteredCustomers.length === 0}
        emptyIcon={<Navigation className="h-6 w-6" />}
        emptyTitle="Không tìm thấy điểm giao hàng nào"
        emptyDescription="Thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh bộ lọc mô hình kinh doanh."
        emptyAction={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSearchQuery('')
              setSelectedBusinessType('all')
              setOnlyWithMaps(false)
              setOnlyWithCurfew(false)
              loadData()
            }}
            className="text-xs h-8"
          >
            Xóa bộ lọc
          </Button>
        }
      >
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/40 border-b text-muted-foreground font-medium">
            <tr>
              <th className="px-3 py-2 w-10 text-center">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = isIndeterminate
                  }}
                  onChange={toggleSelectAll}
                  className="rounded border-input text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                  title="Chọn tất cả các dòng trên trang này"
                />
              </th>
              <th className="px-3 py-2 w-24">Mã Điểm</th>
              <th className="px-3 py-2 min-w-[200px]">Khách Hàng / Điểm Nhận</th>
              <th className="px-3 py-2 min-w-[240px]">Địa Chỉ Tuyến Đường</th>
              <th className="px-3 py-2 w-28">Số Điện Thoại</th>
              <th className="px-3 py-2 w-44">Tình Trạng Vị Trí & Cấm Tải</th>
              <th className="px-3 py-2 w-36 text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {filteredCustomers.map((c) => {
              const selected = isSelected(c.id)
              const biz = getBizInfo(c.business_type)
              const hasMaps = Boolean(c.google_maps_url)
              const hasCurfew = Boolean(c.delivery_notes)

              return (
                <tr
                  key={c.id}
                  onClick={() => setActiveCustomer(c)}
                  className={`hover:bg-muted/30 transition-colors cursor-pointer ${
                    selected ? 'bg-primary/5' : ''
                  }`}
                >
                  {/* Checkbox */}
                  <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleSelect(c.id)}
                      className="rounded border-input text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                    />
                  </td>

                  {/* Mã khách / điểm */}
                  <td className="px-3 py-2.5">
                    <span className="font-mono text-[11px] text-muted-foreground font-medium">
                      {c.code || c.id.slice(0, 8)}
                    </span>
                  </td>

                  {/* Tên khách hàng & mô hình */}
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-md bg-muted/60 flex items-center justify-center text-sm shrink-0">
                        {biz.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground text-xs truncate">
                          {c.name}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-0.5">
                          <span className="truncate">{biz.label}</span>
                          {c.contact_person && (
                            <>
                              <span>•</span>
                              <span className="truncate">{c.contact_person}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Địa chỉ giao nhận */}
                  <td className="px-3 py-2.5">
                    <div className="flex items-start gap-1.5 text-muted-foreground max-w-sm">
                      <MapPin className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span className="line-clamp-2 leading-relaxed text-foreground/90">
                        {c.address || 'Chưa cập nhật địa chỉ'}
                      </span>
                    </div>
                  </td>

                  {/* Số điện thoại */}
                  <td className="px-3 py-2.5">
                    {c.phone ? (
                      <a
                        href={`tel:${c.phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-primary hover:underline font-mono text-xs"
                      >
                        <Phone className="h-3 w-3" />
                        {c.phone}
                      </a>
                    ) : (
                      <span className="text-muted-foreground italic text-[11px]">Chưa có</span>
                    )}
                  </td>

                  {/* Trạng thái Maps & Cấm tải */}
                  <td className="px-3 py-2.5">
                    <div className="flex flex-col gap-1 items-start">
                      {hasMaps ? (
                        <Badge
                          variant="outline"
                          className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[10px] py-0 px-1.5 font-normal"
                        >
                          <Navigation className="h-2.5 w-2.5 mr-1" />
                          Đã có link Maps
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-muted text-muted-foreground border-border text-[10px] py-0 px-1.5 font-normal"
                        >
                          Chưa có link
                        </Badge>
                      )}

                      {hasCurfew && (
                        <Badge
                          variant="outline"
                          className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] py-0 px-1.5 font-medium flex items-center gap-1 max-w-[170px] truncate"
                          title={c.delivery_notes || ''}
                        >
                          <Clock className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">Lưu ý cấm tải</span>
                        </Badge>
                      )}
                    </div>
                  </td>

                  {/* Cụm Thao Tác (Button Icon + Tooltip + Dropdown) */}
                  <td className="px-3 py-2 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      {hasMaps && (
                        <TableActionIconButton
                          icon={<Navigation className="h-3.5 w-3.5" />}
                          label="Mở Google Maps chỉ đường"
                          colorScheme="blue"
                          onClick={() => window.open(c.google_maps_url!, '_blank')}
                        />
                      )}

                      <TableActionIconButton
                        icon={<Eye className="h-3.5 w-3.5" />}
                        label="Xem chi tiết điểm giao & cấm tải"
                        colorScheme="default"
                        onClick={() => setActiveCustomer(c)}
                      />

                      <TableActionIconButton
                        icon={<ShoppingCart className="h-3.5 w-3.5" />}
                        label="Lập đơn giao đến điểm này"
                        colorScheme="emerald"
                        onClick={() => setOrderModalCustomer(c)}
                      />

                      {/* Dropdown Menu */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <TableActionIconButton
                            icon={<MoreHorizontal className="h-3.5 w-3.5" />}
                            label="Thao tác mở rộng"
                            colorScheme="default"
                          />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52 text-xs">
                          <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-1">
                            Tuyến Giao & Điều Vận
                          </DropdownMenuLabel>

                          {hasMaps && (
                            <DropdownMenuItem asChild>
                              <a
                                href={c.google_maps_url!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="cursor-pointer gap-2"
                              >
                                <Navigation className="h-3.5 w-3.5 text-blue-500" />
                                <span>Mở Google Maps chỉ đường</span>
                              </a>
                            </DropdownMenuItem>
                          )}

                          <DropdownMenuItem
                            onClick={() => setActiveCustomer(c)}
                            className="cursor-pointer gap-2"
                          >
                            <Eye className="h-3.5 w-3.5 text-primary" />
                            <span>Xem chi tiết điểm giao</span>
                          </DropdownMenuItem>

                          <DropdownMenuItem
                            onClick={() => setOrderModalCustomer(c)}
                            className="cursor-pointer gap-2 font-medium text-primary focus:text-primary"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>Lập đơn giao đến đây</span>
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />

                          <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-1">
                            Tiện Ích Sao Chép
                          </DropdownMenuLabel>

                          {c.phone && (
                            <DropdownMenuItem asChild>
                              <a href={`tel:${c.phone}`} className="cursor-pointer gap-2">
                                <Phone className="h-3.5 w-3.5 text-emerald-500" />
                                <span>Gọi điện: {c.phone}</span>
                              </a>
                            </DropdownMenuItem>
                          )}

                          {c.address && (
                            <DropdownMenuItem
                              onClick={(e) =>
                                handleCopy(c.address!, `addr-${c.id}`, 'Đã sao chép địa chỉ giao hàng.', e)
                              }
                              className="cursor-pointer gap-2"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>Sao chép địa chỉ</span>
                            </DropdownMenuItem>
                          )}

                          {hasMaps && (
                            <DropdownMenuItem
                              onClick={(e) =>
                                handleCopy(c.google_maps_url!, `maps-${c.id}`, 'Đã sao chép link Google Maps.', e)
                              }
                              className="cursor-pointer gap-2"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>Sao chép link Maps</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </DataTableWrapper>

      {/* Floating Bulk Actions Bar */}
      <BulkActionsBar
        selectedCount={selectedCount}
        onClear={clearSelection}
        onDelete={handleBulkCopyAddresses}
        deleteLabel="Sao chép danh sách địa chỉ"
        isDeleting={false}
      />

      {/* Dialog Chi Tiết Tuyến Nhận Hàng (DeliveryPointDetailModal) */}
      <Dialog open={!!activeCustomer} onOpenChange={(open: boolean) => !open && setActiveCustomer(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden">
          {activeCustomer && (
            <div>
              {/* Header */}
              <div className="p-4 sm:p-5 border-b bg-muted/20 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-2xl shrink-0">
                    {getBizInfo(activeCustomer.business_type).icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="text-[11px] py-0 px-2">
                        {getBizInfo(activeCustomer.business_type).label}
                      </Badge>
                      {activeCustomer.code && (
                        <Badge variant="outline" className="font-mono text-[11px] py-0 px-1.5">
                          {activeCustomer.code}
                        </Badge>
                      )}
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-foreground mt-1">
                      {activeCustomer.name}
                    </h2>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="p-4 sm:p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
                {/* Khung địa chỉ & Nút chỉ đường */}
                <div className="p-3 rounded-lg border bg-card space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                        Địa chỉ nhận than / dỡ hàng
                      </p>
                      <p className="text-sm font-medium text-foreground flex items-start gap-1.5">
                        <MapPin className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                        <span>{activeCustomer.address || 'Chưa cập nhật địa chỉ chi tiết'}</span>
                      </p>
                    </div>

                    {activeCustomer.address && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          handleCopy(
                            activeCustomer.address!,
                            'modal-addr',
                            'Đã sao chép địa chỉ giao hàng.'
                          )
                        }
                        className="h-7 text-xs px-2 shrink-0 text-muted-foreground hover:text-foreground"
                      >
                        <Copy className="h-3.5 w-3.5 mr-1" />
                        Sao chép
                      </Button>
                    )}
                  </div>

                  {activeCustomer.google_maps_url ? (
                    <div className="pt-2 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 flex items-center gap-1 font-medium truncate">
                        <Navigation className="h-3.5 w-3.5 shrink-0" />
                        Đã xác thực tọa độ Google Maps
                      </span>
                      <a
                        href={activeCustomer.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors shadow-sm shrink-0"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Mở Google Maps Dẫn Đường
                        <ExternalLink className="h-3 w-3 ml-0.5" />
                      </a>
                    </div>
                  ) : (
                    <div className="pt-2 border-t flex items-center gap-2 text-muted-foreground text-[11px] italic">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      Chưa gắn đường dẫn định vị Maps cho cơ sở này.
                    </div>
                  )}
                </div>

                {/* Khung cảnh báo giờ cấm tải & lối vào kho (Cực kỳ quan trọng cho xe than) */}
                <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 space-y-2">
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-semibold">
                    <Clock className="h-4 w-4" />
                    <span>Lưu ý khung giờ cấm tải & điều kiện dỡ than bãi</span>
                  </div>
                  <div className="text-muted-foreground leading-relaxed pl-6">
                    {activeCustomer.delivery_notes ? (
                      <p className="whitespace-pre-line text-foreground/90 font-medium">
                        {activeCustomer.delivery_notes}
                      </p>
                    ) : (
                      <p className="italic text-muted-foreground text-[11px]">
                        Chưa ghi nhận giờ cấm tải đặc thù. Xe ben / xe tải nặng cần tuân thủ khung giờ cấm chung của thành phố (Sáng: 06h00 - 09h00; Chiều: 16h00 - 20h00).
                      </p>
                    )}
                  </div>
                </div>

                {/* Chi tiết liên hệ & công nợ */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-lg border bg-muted/20 space-y-1">
                    <p className="text-[10px] uppercase font-semibold text-muted-foreground">
                      Người nhận hàng / Điều hành quán
                    </p>
                    <p className="font-medium text-foreground text-xs">
                      {activeCustomer.contact_person || 'Chưa cập nhật'}
                    </p>
                    {activeCustomer.phone && (
                      <a
                        href={`tel:${activeCustomer.phone}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline font-mono pt-1"
                      >
                        <Phone className="h-3 w-3" />
                        {activeCustomer.phone}
                      </a>
                    )}
                  </div>

                  <div className="p-3 rounded-lg border bg-muted/20 space-y-1">
                    <p className="text-[10px] uppercase font-semibold text-muted-foreground">
                      Mã số thuế & Hạn mức
                    </p>
                    <p className="font-mono text-xs">
                      MST: {activeCustomer.tax_id || 'Không có'}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Hạn mức: {Number(activeCustomer.credit_limit || 0).toLocaleString('vi-VN')} đ
                    </p>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-3 sm:p-4 border-t bg-muted/10 flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveCustomer(null)}
                  className="h-8 text-xs"
                >
                  Đóng
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      const c = activeCustomer
                      setActiveCustomer(null)
                      setOrderModalCustomer(c)
                    }}
                    className="h-8 text-xs gap-1.5 font-semibold shadow-2xs"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" />
                    Lập Đơn Cho Điểm Này
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Lập Đơn Hàng Nhanh Khi Chọn Điểm */}
      {orderModalCustomer && (
        <OrderFormModal
          isOpen={true}
          onClose={() => setOrderModalCustomer(null)}
          onSuccess={() => {
            setOrderModalCustomer(null)
            toast.success('Đã khởi tạo đơn hàng thành công!')
          }}
          initialCustomerId={orderModalCustomer.id}
        />
      )}
    </PageContainer>
  )
}
