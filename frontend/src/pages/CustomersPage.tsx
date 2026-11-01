import { useState, useEffect, useMemo } from 'react'
import {
  Plus,
  Users,
  Search,
  MapPin,
  ExternalLink,
  Phone,
  Building,
  Edit2,
  Trash2,
  RefreshCw,
  CreditCard,
  FileText,
  Navigation,
  LayoutGrid,
  List,
  ShoppingCart,
  History,
  ChevronDown,
  Copy,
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
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { formatCurrency } from '@/lib/formatters'
import { type Customer, getCustomers, deleteCustomer, deleteCustomers } from '@/api/customers'
import { CustomerFormModal } from '@/components/customers/CustomerFormModal'
import { OrderFormModal } from '@/components/orders/OrderFormModal'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { useTableSelection } from '@/hooks/useTableSelection'
import { BUSINESS_TYPE_OPTIONS } from '@/lib/constants'
import { useNavigate } from 'react-router-dom'

export function CustomersPage() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)

  // Filter state
  const [selectedType, setSelectedType] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false)
  const [orderModalCustomerId, setOrderModalCustomerId] = useState<string | null>(null)

  // Selection hook
  const {
    selectedIds,
    selectedCount,
    isAllSelected,
    isIndeterminate,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    isSelected,
  } = useTableSelection(customers)

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getCustomers({
        businessType: selectedType === 'all' ? undefined : selectedType,
        search: searchQuery,
      })
      setCustomers(data)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Không thể tải danh bạ khách hàng.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedType])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    loadData()
  }

  // Single delete
  const handleConfirmDeleteSingle = async () => {
    if (!customerToDelete) return
    setIsDeleting(true)
    try {
      await deleteCustomer(customerToDelete.id)
      toast.success(`Đã xóa đối tác "${customerToDelete.name}".`)
      setCustomerToDelete(null)
      loadData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa khách hàng.')
    } finally {
      setIsDeleting(false)
    }
  }

  // Bulk delete
  const handleBulkDelete = async () => {
    if (selectedCount === 0) return
    setIsDeleting(true)
    try {
      await deleteCustomers(Array.from(selectedIds))
      toast.success(`Đã xóa thành công ${selectedCount} đối tác.`)
      clearSelection()
      loadData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa hàng loạt đối tác.')
    } finally {
      setIsDeleting(false)
    }
  }

  // KPIs
  const stats = useMemo(() => {
    const total = customers.length
    const withTaxCount = customers.filter((c) => Boolean(c.tax_id)).length
    const totalCreditLimit = customers.reduce((acc, c) => acc + Number(c.credit_limit || 0), 0)
    return {
      total,
      withTaxCount,
      totalCreditLimit,
    }
  }, [customers])

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Danh Bạ Khách Hàng & Đối Tác
            </h1>
            <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-[11px] py-0 font-medium">
              {stats.total} đối tác
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quản lý thông tin liên hệ, địa chỉ giao nhận, liên kết Google Maps và hạn mức công nợ
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex rounded-lg border bg-muted p-0.5 text-xs">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md font-medium transition-all cursor-pointer ${
                viewMode === 'table' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
              title="Chuyển sang chế độ xem Bảng danh sách chi tiết"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md font-medium transition-all cursor-pointer ${
                viewMode === 'grid' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
              title="Chuyển sang chế độ xem Thẻ trực quan"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
            title="Tải lại dữ liệu mới nhất từ hệ thống"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setEditingCustomer(null)
              setIsModalOpen(true)
            }}
            className="h-8 px-2.5 text-xs gap-1.5 shadow-2xs font-semibold cursor-pointer"
            title="Thêm mới một khách hàng hoặc đối tác kinh doanh"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm Khách Hàng
          </Button>
        </div>
      </div>

      {/* KPI Cards (Dense) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <Card className="border-border/80 shadow-2xs">
          <CardContent className="p-2.5 sm:p-3 flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Tổng Đối Tác Hoạt Động
              </p>
              <p className="text-lg font-bold text-foreground leading-tight">{stats.total}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-2xs">
          <CardContent className="p-2.5 sm:p-3 flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Đã Có Mã Số Thuế (HĐĐT)
              </p>
              <p className="text-lg font-bold text-foreground leading-tight">{stats.withTaxCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-2xs">
          <CardContent className="p-2.5 sm:p-3 flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Tổng Hạn Mức Tín Dụng
              </p>
              <p className="text-base font-bold text-foreground leading-tight">
                {formatCurrency(stats.totalCreditLimit)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Business Type Filter Bar (Dense) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-card p-2.5 rounded-xl border border-border/80 shadow-2xs">
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Tìm theo tên khách, mã KH, SĐT, địa chỉ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </form>

        {/* Business Type Dropdown Filter */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground whitespace-nowrap">Loại hình:</span>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary max-w-[220px]"
            title="Lọc danh sách theo loại hình đối tác"
          >
            <option value="all">Tất cả loại hình ({stats.total})</option>
            {BUSINESS_TYPE_OPTIONS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content: Table View (Primary) or Grid View */}
      {loading ? (
        <div className="py-16 text-center text-xs text-muted-foreground">
          Đang tải danh bạ khách hàng...
        </div>
      ) : customers.length === 0 ? (
        <Card className="border-border/80">
          <CardContent className="py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mx-auto mb-2">
              <Users className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Không tìm thấy khách hàng nào</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Không có đối tác phù hợp với từ khóa tìm kiếm hoặc bộ lọc hiện tại.
            </p>
            <Button
              onClick={() => {
                setEditingCustomer(null)
                setIsModalOpen(true)
              }}
              className="mt-3 gap-1.5 text-xs h-8"
              title="Mở biểu mẫu tạo mới khách hàng"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm Khách Hàng Mới
            </Button>
          </CardContent>
        </Card>
      ) : viewMode === 'table' ? (
        /* Table View (Dense) */
        <Card className="border-border/80 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border/80">
                <tr>
                  <th className="w-9 px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = isIndeterminate
                      }}
                      onChange={toggleSelectAll}
                      className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer align-middle"
                      title="Chọn tất cả đối tác trên bảng"
                    />
                  </th>
                  <th className="px-3 py-2">Mã & Tên Đối Tác</th>
                  <th className="px-3 py-2">Loại Hình</th>
                  <th className="px-3 py-2">Người Liên Hệ & SĐT</th>
                  <th className="px-3 py-2">Địa Chỉ Giao Nhận</th>
                  <th className="px-3 py-2 text-right">Hạn Mức Nợ</th>
                  <th className="px-3 py-2 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {customers.map((c) => {
                  const checked = isSelected(c.id)
                  return (
                    <tr
                      key={c.id}
                      className={`transition-colors cursor-pointer ${
                        checked ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/40'
                      }`}
                      onClick={() => toggleSelect(c.id)}
                    >
                      {/* Checkbox column */}
                      <td className="w-9 px-3 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(c.id)}
                          className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer align-middle"
                        />
                      </td>

                      {/* Name & Code */}
                      <td className="px-3 py-1.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-md bg-gradient-to-br from-primary/20 via-primary/10 to-muted flex items-center justify-center font-bold text-xs text-primary shrink-0 border border-primary/20">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="space-y-0.5">
                            <p className="font-semibold text-foreground leading-tight text-xs">{c.name}</p>
                            <span className="font-mono text-[10px] text-primary font-bold">
                              {c.code || 'KH-CHUA-CAP'}
                            </span>
                            {c.tax_id && (
                              <span className="text-[10px] text-muted-foreground font-mono ml-2">
                                MST: {c.tax_id}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Business Type */}
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">
                          {c.business_type || 'Chung'}
                        </Badge>
                      </td>

                      {/* Contact & Phone */}
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        <div className="space-y-0.5 text-xs">
                          <p className="font-medium text-foreground">{c.contact_person || '—'}</p>
                          {c.phone ? (
                            <a
                              href={`tel:${c.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono text-primary hover:underline flex items-center gap-1 text-[11px]"
                              title={`Bấm để gọi điện cho ${c.name}`}
                            >
                              <Phone className="h-3 w-3" />
                              {c.phone}
                            </a>
                          ) : (
                            <span className="text-muted-foreground text-[10px]">Chưa có SĐT</span>
                          )}
                        </div>
                      </td>

                      {/* Address & Google Maps */}
                      <td className="px-3 py-1.5">
                        <div className="space-y-0.5 max-w-[240px]">
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {c.address || 'Chưa cập nhật địa chỉ'}
                          </p>
                          {c.google_maps_url && (
                            <a
                              href={c.google_maps_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline font-medium"
                              title="Mở Google Maps dẫn đường tới vị trí đối tác"
                            >
                              <MapPin className="h-2.5 w-2.5" />
                              <span>Google Maps</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                          {c.delivery_notes && (
                            <p className="text-[10px] text-amber-700 dark:text-amber-400 bg-amber-500/10 px-1 py-0.2 rounded border border-amber-500/20 line-clamp-1">
                              Lưu ý: {c.delivery_notes}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Credit Limit */}
                      <td className="px-3 py-1.5 text-right font-mono font-semibold text-xs text-foreground whitespace-nowrap">
                        {formatCurrency(Number(c.credit_limit || 0))}
                      </td>

                      {/* Actions */}
                      <td className="px-3 py-1.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {/* 1-Click Order Button */}
                          <TableActionIconButton
                            icon={<ShoppingCart className="h-3.5 w-3.5" />}
                            label={`Tạo nhanh đơn xuất than cho quán ${c.name}`}
                            colorScheme="primary"
                            onClick={() => {
                              setOrderModalCustomerId(c.id)
                              setIsOrderModalOpen(true)
                            }}
                          />

                          {/* Quick Edit Button */}
                          <TableActionIconButton
                            icon={<Edit2 className="h-3.5 w-3.5" />}
                            label="Chỉnh sửa thông tin khách hàng"
                            colorScheme="default"
                            onClick={() => {
                              setEditingCustomer(c)
                              setIsModalOpen(true)
                            }}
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
                                Nghiệp Vụ Bán Hàng
                              </DropdownMenuLabel>

                              <DropdownMenuItem
                                onClick={() => {
                                  setOrderModalCustomerId(c.id)
                                  setIsOrderModalOpen(true)
                                }}
                                className="cursor-pointer gap-2 py-1.5 text-primary focus:text-primary font-medium"
                              >
                                <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                                <div>
                                  <p className="text-xs">Lập đơn hàng mới</p>
                                  <p className="text-[10px] text-muted-foreground font-normal">Tự động nạp địa chỉ & cấm tải</p>
                                </div>
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                onClick={() => navigate('/orders?search=' + encodeURIComponent(c.phone || c.name))}
                                className="cursor-pointer gap-2 py-1.5"
                              >
                                <History className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <span className="text-xs">Xem lịch sử đơn hàng</span>
                              </DropdownMenuItem>

                              <DropdownMenuSeparator />
                              <DropdownMenuLabel className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Liên Hệ & Định Vị
                              </DropdownMenuLabel>

                              {c.phone && (
                                <DropdownMenuItem
                                  onClick={() => window.open(`tel:${c.phone}`, '_self')}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                  <span className="text-xs font-mono">Gọi: {c.phone}</span>
                                </DropdownMenuItem>
                              )}

                              {c.google_maps_url && (
                                <DropdownMenuItem
                                  onClick={() => window.open(c.google_maps_url!, '_blank')}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                                  <span className="text-xs">Vị trí Google Maps</span>
                                </DropdownMenuItem>
                              )}

                              <DropdownMenuItem
                                onClick={() => {
                                  navigator.clipboard.writeText(c.phone || c.name)
                                  toast.success(`Đã sao chép thông tin ${c.name}`)
                                }}
                                className="cursor-pointer gap-2 py-1.5"
                              >
                                <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <span className="text-xs">Sao chép SĐT / Tên</span>
                              </DropdownMenuItem>

                              <DropdownMenuSeparator />
                              <DropdownMenuLabel className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                Quản Trị Hồ Sơ
                              </DropdownMenuLabel>

                              <DropdownMenuItem
                                onClick={() => {
                                  setEditingCustomer(c)
                                  setIsModalOpen(true)
                                }}
                                className="cursor-pointer gap-2 py-1.5"
                              >
                                <Edit2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <span className="text-xs">Chỉnh sửa hồ sơ</span>
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                onClick={() => setCustomerToDelete(c)}
                                className="cursor-pointer gap-2 py-1.5 text-destructive focus:text-destructive font-medium"
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                <span className="text-xs">Xóa khách hàng này</span>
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
        </Card>
      ) : (
        /* Grid View */
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {customers.map((c) => (
            <Card key={c.id} className="border-border/80 transition-all hover:shadow-md">
              <CardContent className="p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 via-primary/10 to-muted flex items-center justify-center font-bold text-base text-primary shrink-0 border border-primary/20 shadow-xs">
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-foreground leading-snug">{c.name}</h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-xs font-semibold text-primary">{c.code || 'KH'}</span>
                        <Badge variant="secondary" className="text-[10px] font-normal">
                          {c.business_type || 'Chung'}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingCustomer(c)
                        setIsModalOpen(true)
                      }}
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      title="Chỉnh sửa thông tin đối tác"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCustomerToDelete(c)}
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      title="Xóa đối tác"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground pt-1 border-t">
                  {c.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-primary shrink-0" />
                      <a href={`tel:${c.phone}`} className="hover:underline font-mono">
                        {c.phone} {c.contact_person ? `(${c.contact_person})` : ''}
                      </a>
                    </div>
                  )}

                  <div className="flex items-start gap-2">
                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{c.address || 'Chưa cập nhật địa chỉ'}</span>
                  </div>

                  {c.google_maps_url && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(c.google_maps_url!, '_blank')}
                      className="w-full h-7 text-xs gap-1.5 mt-2"
                      title="Mở chỉ đường trên ứng dụng Google Maps"
                    >
                      <Navigation className="h-3 w-3 text-primary" />
                      Mở Dẫn Đường Google Maps
                    </Button>
                  )}

                  {/* Quick Order in Grid View */}
                  <div className="flex items-center gap-2 pt-2 border-t mt-2">
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => {
                        setOrderModalCustomerId(c.id)
                        setIsOrderModalOpen(true)
                      }}
                      className="flex-1 h-8 text-xs font-semibold gap-1.5"
                      title={`Tạo đơn xuất than cho ${c.name}`}
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      Lập Đơn
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/orders?search=' + encodeURIComponent(c.phone || c.name))}
                      className="h-8 text-xs gap-1 px-2.5"
                      title="Lịch sử đơn hàng"
                    >
                      <History className="h-3.5 w-3.5" />
                      Lịch sử
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal create/edit customer */}
      <CustomerFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingCustomer(null)
        }}
        customer={editingCustomer}
        onSuccess={loadData}
      />

      {/* Modal Lập đơn nhanh từ khách hàng */}
      <OrderFormModal
        isOpen={isOrderModalOpen}
        onClose={() => {
          setIsOrderModalOpen(false)
          setOrderModalCustomerId(null)
        }}
        initialCustomerId={orderModalCustomerId || undefined}
        onSuccess={() => {
          setIsOrderModalOpen(false)
          setOrderModalCustomerId(null)
          toast.success('Đã tạo đơn hàng thành công!')
        }}
      />

      {/* Floating Bulk Actions Bar */}
      <BulkActionsBar
        selectedCount={selectedCount}
        entityLabel="đối tác"
        onClear={clearSelection}
        onDelete={handleBulkDelete}
        isDeleting={isDeleting}
      />

      {/* Single Delete Confirmation Dialog */}
      <Dialog open={!!customerToDelete} onOpenChange={(open: boolean) => !open && setCustomerToDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Xác nhận xóa đối tác
            </DialogTitle>
            <DialogDescription className="text-sm pt-2">
              Bạn có chắc chắn muốn xóa hồ sơ đối tác{' '}
              <strong className="text-foreground">{customerToDelete?.name}</strong> (Mã:{' '}
              <span className="font-mono">{customerToDelete?.code || customerToDelete?.id?.slice(0, 8)}</span>
              ) không? Thao tác này không thể hoàn tác nếu không có bản sao lưu.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCustomerToDelete(null)}
              disabled={isDeleting}
            >
              Hủy
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConfirmDeleteSingle}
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
