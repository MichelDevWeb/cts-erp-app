import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  FileText,
  Plus,
  Search,
  CheckCircle2,
  ShieldCheck,
  Download,
  CreditCard,
  Printer,
  ChevronDown,
  Copy,
  Eye,
  Trash2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  MoreHorizontal,
  ExternalLink,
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
import { getInvoices, updateInvoiceStatus, deleteInvoice, deleteInvoices } from '@/api/invoices'
import { InvoiceFormModal } from '@/components/invoices/InvoiceFormModal'
import { InvoiceDetailModal } from '@/components/invoices/InvoiceDetailModal'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { useTableSelection } from '@/hooks/useTableSelection'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusTab, setStatusTab] = useState<'all' | 'unpaid' | 'paid' | 'cancelled'>('all')
  const [providerFilter, setProviderFilter] = useState('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)

  // Single delete modal state
  const [invoiceToDelete, setInvoiceToDelete] = useState<any | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadInvoices = async () => {
    try {
      setLoading(true)
      const data = await getInvoices()
      setInvoices(data || [])
    } catch (err) {
      console.error('Error fetching invoices:', err)
      toast.error('Không thể tải danh sách hóa đơn')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInvoices()
  }, [])

  const handleQuickPayment = async (inv: any, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      setActionLoadingId(inv.id)
      await updateInvoiceStatus(inv.id, 'paid')
      toast.success(`Đã xác nhận thu đủ tiền cho hóa đơn ${inv.invoice_number}`)
      await loadInvoices()
    } catch (err: any) {
      toast.error(err.message || 'Không thể cập nhật trạng thái hóa đơn')
    } finally {
      setActionLoadingId(null)
    }
  }

  // Quick stats
  const totalCount = invoices.length
  const unpaidCount = invoices.filter((i) => i.status === 'draft' || i.status === 'issued').length
  const paidCount = invoices.filter((i) => i.status === 'paid').length
  const cancelledCount = invoices.filter((i) => i.status === 'cancelled' || i.status === 'void').length
  const totalAmount = invoices.reduce((acc, cur) => acc + (cur.total_amount || 0), 0)
  const issuedEinvoices = invoices.filter((inv) => inv.einvoice_status === 'issued').length

  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      (inv.invoice_number || '').toLowerCase().includes(search.toLowerCase()) ||
      (inv.buyer_company_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (inv.buyer_tax_id || '').includes(search) ||
      (inv.einvoice_lookup_code || '').toLowerCase().includes(search.toLowerCase())

    const matchesProvider =
      providerFilter === 'all' ? true : inv.einvoice_provider === providerFilter

    let matchesStatus = true
    if (statusTab === 'unpaid') {
      matchesStatus = inv.status === 'draft' || inv.status === 'issued'
    } else if (statusTab === 'paid') {
      matchesStatus = inv.status === 'paid'
    } else if (statusTab === 'cancelled') {
      matchesStatus = inv.status === 'cancelled' || inv.status === 'void'
    }

    return matchesSearch && matchesProvider && matchesStatus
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
  } = useTableSelection(filteredInvoices)

  // Bulk delete execution
  const handleBulkDelete = async () => {
    try {
      setIsDeleting(true)
      await deleteInvoices(selectedIdList)
      toast.success(`Đã xóa thành công ${selectedCount} hóa đơn.`)
      clearSelection()
      await loadInvoices()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa các hóa đơn đã chọn.')
    } finally {
      setIsDeleting(false)
    }
  }

  // Single delete execution
  const handleConfirmSingleDelete = async () => {
    if (!invoiceToDelete) return
    try {
      setIsDeleting(true)
      await deleteInvoice(invoiceToDelete.id)
      toast.success(`Đã xóa hóa đơn ${invoiceToDelete.invoice_number} thành công.`)
      setInvoiceToDelete(null)
      await loadInvoices()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa hóa đơn.')
    } finally {
      setIsDeleting(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'issued':
        return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-[10px] px-1.5 py-0.5">Chờ thu tiền</Badge>
      case 'paid':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] px-1.5 py-0.5">Đã thanh toán</Badge>
      case 'draft':
        return <Badge variant="outline" className="bg-muted text-muted-foreground border-border text-[10px] px-1.5 py-0.5">Bản nháp</Badge>
      case 'cancelled':
      case 'void':
        return <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-[10px] px-1.5 py-0.5">Đã hủy</Badge>
      default:
        return <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">{status}</Badge>
    }
  }

  const getProviderBadge = (provider?: string) => {
    if (!provider) return <span className="text-muted-foreground text-xs">—</span>
    if (provider.toLowerCase().includes('misa')) {
      return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[10px] px-1.5 py-0.2">MISA</Badge>
    }
    if (provider.toLowerCase().includes('viettel')) {
      return <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20 text-[10px] px-1.5 py-0.2">Viettel</Badge>
    }
    if (provider.toLowerCase().includes('vnpt')) {
      return <Badge variant="outline" className="bg-sky-500/10 text-sky-600 border-sky-500/20 text-[10px] px-1.5 py-0.2">VNPT</Badge>
    }
    return <Badge variant="outline" className="text-[10px] px-1.5 py-0.2">{provider}</Badge>
  }

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Hóa Đơn Bán Hàng & HĐĐT</h1>
            <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-xs">
              {totalCount} hóa đơn
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quản lý hóa đơn GTGT, đồng bộ phát hành HĐĐT kết nối thuế (TT78) và theo dõi công nợ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadInvoices}
            disabled={loading}
            className="h-8 gap-1.5 text-xs"
            title="Làm mới danh sách hóa đơn"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>

          <Button
            size="sm"
            onClick={() => setShowCreateModal(true)}
            className="h-8 gap-1.5 text-xs shadow-sm font-semibold"
            title="Lập hóa đơn bán hàng hoặc xuất HĐĐT"
          >
            <Plus className="h-3.5 w-3.5" />
            Lập Hóa Đơn Mới
          </Button>
        </div>
      </div>

      {/* KPI Cards (Compact Dense View) */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Tổng Doanh Số HĐ
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <FileText className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold text-foreground">
              {totalAmount.toLocaleString('vi-VN')} đ
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">{totalCount} hóa đơn đã tạo</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Chờ Thu Tiền
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600">
              <CreditCard className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold text-amber-600">{unpaidCount}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Cần theo dõi công nợ</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Đã Thu Đủ Tiền
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold text-emerald-600">{paidCount}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Thanh toán hoàn tất</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between p-3 pb-1">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Đã Ký HĐĐT Thuế
            </CardTitle>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600">
              <ShieldCheck className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-bold text-blue-600">{issuedEinvoices}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Hợp lệ cơ quan thuế</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Quick Status Tabs (Dense Toolbar) */}
      <div className="space-y-2 bg-card p-2.5 rounded-xl border border-border/80 shadow-2xs">
        {/* Status Filter Badges */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none text-xs">
          <button
            onClick={() => setStatusTab('all')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusTab === 'all'
                ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Tất cả</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-background/20 font-bold">
              {totalCount}
            </span>
          </button>

          <button
            onClick={() => setStatusTab('unpaid')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusTab === 'unpaid'
                ? 'bg-amber-500 text-white shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Chờ thu tiền</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/20 text-amber-600 font-bold">
              {unpaidCount}
            </span>
          </button>

          <button
            onClick={() => setStatusTab('paid')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusTab === 'paid'
                ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Đã thanh toán</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-600 font-bold">
              {paidCount}
            </span>
          </button>

          <button
            onClick={() => setStatusTab('cancelled')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5',
              statusTab === 'cancelled'
                ? 'bg-destructive text-white shadow-xs font-semibold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>Đã hủy</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-destructive/20 text-destructive font-bold">
              {cancelledCount}
            </span>
          </button>
        </div>

        {/* Search input bar */}
        <div className="flex flex-col sm:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Tìm theo số HĐ, tên đối tác mua, MST hoặc mã tra cứu CQT..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs bg-background"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className="w-full sm:w-44 h-8 px-2.5 text-xs bg-background border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
            >
              <option value="all">Cổng HĐĐT: Tất cả</option>
              <option value="mock_sandbox">Sandbox nội bộ</option>
              <option value="misa">MISA meInvoice</option>
              <option value="viettel">Viettel S-Invoice</option>
              <option value="vnpt">VNPT-Invoice</option>
            </select>
          </div>
        </div>
      </div>

      {/* Invoices Table (Dense Compact View) */}
      <Card className="border-border/80 overflow-hidden shadow-xs">
        <CardContent className="p-0">
          {loading ? (
            <div className="py-10 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Đang tải danh sách hóa đơn...</span>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mx-auto mb-2">
                <FileText className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-semibold text-foreground">Chưa có hóa đơn nào phù hợp</p>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-sm mx-auto">
                {search || statusTab !== 'all' || providerFilter !== 'all'
                  ? 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.'
                  : 'Hóa đơn sẽ tự động được tạo khi duyệt đơn xuất kho hoặc bạn có thể bấm "Lập Hóa Đơn Mới" ở trên.'}
              </p>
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
                        aria-label="Chọn tất cả hóa đơn"
                      />
                    </th>
                    <th className="px-3 py-2">Số Hóa Đơn</th>
                    <th className="px-3 py-2">Đơn Vị Mua / Khách Hàng</th>
                    <th className="px-3 py-2">Mã Số Thuế</th>
                    <th className="px-3 py-2">Cổng HĐĐT</th>
                    <th className="px-3 py-2 text-right">Tổng Tiền (Gồm Thuế)</th>
                    <th className="px-3 py-2 text-center">Trạng Thái</th>
                    <th className="px-3 py-2 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredInvoices.map((inv) => {
                    const selected = isSelected(inv.id)
                    return (
                      <tr
                        key={inv.id}
                        className={cn(
                          'hover:bg-muted/30 transition-colors cursor-pointer',
                          selected && 'bg-primary/5 hover:bg-primary/10'
                        )}
                        onClick={() => {
                          setSelectedInvoiceId(inv.id)
                          setShowDetailModal(true)
                        }}
                      >
                        <td className="w-9 px-2 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(e) => toggleSelect(inv.id, e as any)}
                            className="rounded border-border h-3.5 w-3.5 cursor-pointer text-primary focus:ring-primary"
                            aria-label={`Chọn HĐ ${inv.invoice_number}`}
                          />
                        </td>
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-xs text-primary">
                            {inv.invoice_number}
                          </span>
                          {inv.einvoice_series && (
                            <span className="block text-[10px] text-muted-foreground font-mono">
                              Ký hiệu: {inv.einvoice_series}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5">
                          <p className="font-semibold text-foreground text-xs leading-tight">
                            {inv.buyer_company_name || inv.order?.customer?.name || 'Khách lẻ'}
                          </p>
                          <p className="text-[11px] text-muted-foreground line-clamp-1 leading-tight">
                            {inv.buyer_address || '—'}
                          </p>
                        </td>
                        <td className="px-3 py-1.5 text-xs font-mono text-muted-foreground whitespace-nowrap">
                          {inv.buyer_tax_id || '—'}
                        </td>
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          {getProviderBadge(inv.einvoice_provider)}
                          {inv.einvoice_lookup_code && (
                            <span className="block text-[10px] font-mono text-muted-foreground mt-0.5">
                              Mã CQT: {inv.einvoice_lookup_code}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right font-bold text-xs text-foreground whitespace-nowrap">
                          {inv.total_amount ? `${inv.total_amount.toLocaleString('vi-VN')} đ` : '0 đ'}
                        </td>
                        <td className="px-3 py-1.5 text-center whitespace-nowrap">
                          {getStatusBadge(inv.status)}
                        </td>
                        <td className="px-3 py-1.5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {/* 1-Click Payment Confirmation */}
                            {inv.status !== 'paid' && inv.status !== 'cancelled' && inv.status !== 'void' && (
                              <TableActionIconButton
                                icon={<CreditCard className="h-3.5 w-3.5" />}
                                label="Xác nhận đã thu đủ tiền hóa đơn"
                                colorScheme="emerald"
                                onClick={(e) => handleQuickPayment(inv, e)}
                                disabled={actionLoadingId === inv.id}
                              />
                            )}

                            {/* Quick Print Button */}
                            <TableActionIconButton
                              icon={<Printer className="h-3.5 w-3.5" />}
                              label="In nhanh hóa đơn / Phiếu thu"
                              colorScheme="default"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedInvoiceId(inv.id)
                                setShowDetailModal(true)
                              }}
                            />

                            {/* Quick View Button */}
                            <TableActionIconButton
                              icon={<Eye className="h-3.5 w-3.5" />}
                              label="Xem chi tiết hóa đơn"
                              colorScheme="default"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedInvoiceId(inv.id)
                                setShowDetailModal(true)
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
                                  Thanh Toán & Chứng Từ
                                </DropdownMenuLabel>

                                {inv.status !== 'paid' && inv.status !== 'cancelled' && inv.status !== 'void' && (
                                  <DropdownMenuItem
                                    onClick={(e) => handleQuickPayment(inv, e)}
                                    className="cursor-pointer gap-2 py-1.5 text-emerald-600 focus:text-emerald-700"
                                  >
                                    <CreditCard className="h-3.5 w-3.5 shrink-0" />
                                    <div>
                                      <p className="font-medium text-xs">Xác nhận thu tiền</p>
                                      <p className="text-[10px] text-muted-foreground">Đã nhận đủ tiền hàng</p>
                                    </div>
                                  </DropdownMenuItem>
                                )}

                                <DropdownMenuItem
                                  onClick={() => {
                                    setSelectedInvoiceId(inv.id)
                                    setShowDetailModal(true)
                                  }}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Eye className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <div>
                                    <p className="font-medium text-xs">Xem chi tiết hóa đơn</p>
                                    <p className="text-[10px] text-muted-foreground">Bảng kê & chiết khấu thuế</p>
                                  </div>
                                </DropdownMenuItem>

                                <DropdownMenuItem
                                  onClick={() => {
                                    setSelectedInvoiceId(inv.id)
                                    setShowDetailModal(true)
                                  }}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Printer className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <span className="text-xs">In hóa đơn / Phiếu thu</span>
                                </DropdownMenuItem>

                                {inv.einvoice_pdf_url && (
                                  <DropdownMenuItem
                                    onClick={() => window.open(inv.einvoice_pdf_url, '_blank')}
                                    className="cursor-pointer gap-2 py-1.5 text-primary"
                                  >
                                    <Download className="h-3.5 w-3.5 shrink-0" />
                                    <span className="text-xs">Tải bản PDF HĐĐT gốc</span>
                                  </DropdownMenuItem>
                                )}

                                {inv.einvoice_lookup_code && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      window.open(
                                        inv.einvoice_pdf_url ||
                                          `https://meinvoice.vn/tra-cuu?ma_tra_cuu=${inv.einvoice_lookup_code}`,
                                        '_blank'
                                      )
                                    }
                                    className="cursor-pointer gap-2 py-1.5 text-primary"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                    <span className="text-xs">Tra cứu trên meInvoice.vn</span>
                                  </DropdownMenuItem>
                                )}

                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                  Tiện Ích Sao Chép
                                </DropdownMenuLabel>

                                <DropdownMenuItem
                                  onClick={() => {
                                    navigator.clipboard.writeText(inv.invoice_number)
                                    toast.success(`Đã sao chép số HĐ ${inv.invoice_number}`)
                                  }}
                                  className="cursor-pointer gap-2 py-1.5"
                                >
                                  <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                  <span className="text-xs">Sao chép số hóa đơn</span>
                                </DropdownMenuItem>

                                {inv.einvoice_lookup_code && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      navigator.clipboard.writeText(inv.einvoice_lookup_code)
                                      toast.success(`Đã sao chép mã tra cứu ${inv.einvoice_lookup_code}`)
                                    }}
                                    className="cursor-pointer gap-2 py-1.5"
                                  >
                                    <Copy className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <span className="text-xs">Sao chép mã tra cứu CQT</span>
                                  </DropdownMenuItem>
                                )}

                                <DropdownMenuSeparator />

                                {/* Single Delete Action */}
                                <DropdownMenuItem
                                  onClick={() => setInvoiceToDelete(inv)}
                                  className="cursor-pointer gap-2 py-1.5 text-destructive focus:text-destructive font-medium"
                                >
                                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                  <span className="text-xs">Xóa hóa đơn</span>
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
        entityLabel="hóa đơn"
        onClear={clearSelection}
        onDelete={handleBulkDelete}
        isDeleting={isDeleting}
      />

      {/* Single Delete Confirmation Modal */}
      <Dialog open={!!invoiceToDelete} onOpenChange={(open: boolean) => !open && setInvoiceToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-1.5">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle className="text-center text-base">
              Xóa hóa đơn {invoiceToDelete?.invoice_number}
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Bạn có chắc chắn muốn xóa vĩnh viễn hóa đơn{' '}
              <strong className="text-foreground">{invoiceToDelete?.invoice_number}</strong> của đơn vị{' '}
              <strong className="text-foreground">{invoiceToDelete?.buyer_company_name || 'Khách lẻ'}</strong>?
              <br />
              <span className="text-[11px] text-amber-600 dark:text-amber-400 mt-2 block font-medium">
                ⚠️ Chứng từ hóa đơn này sẽ bị xóa khỏi hệ thống kế toán nội bộ.
              </span>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex sm:justify-center gap-2 mt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setInvoiceToDelete(null)}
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

      {/* Invoice Form Modal */}
      <InvoiceFormModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={() => loadInvoices()}
      />

      {/* Invoice Detail Modal */}
      <InvoiceDetailModal
        invoiceId={selectedInvoiceId}
        isOpen={showDetailModal}
        onClose={() => {
          setShowDetailModal(false)
          setSelectedInvoiceId(null)
        }}
        onSuccess={() => loadInvoices()}
      />
    </PageContainer>
  )
}
