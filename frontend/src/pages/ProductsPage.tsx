import { useState, useEffect, useMemo } from 'react'
import {
  Plus,
  Package,
  Flame,
  Search,
  Filter,
  AlertTriangle,
  Layers,
  LayoutGrid,
  List,
  Edit2,
  Trash2,
  RefreshCw,
  Sparkles,
  Weight,
  Boxes,
  Power,
  ArrowUpDown,
  ChevronDown,
  Copy,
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
import {
  type ProductWithCategory,
  getProducts,
  deleteProduct,
  deleteProducts,
  toggleProductActive,
} from '@/api/products'
import {
  type ProductCategory,
  getProductCategories,
} from '@/api/productCategories'
import { ProductFormModal } from '@/components/products/ProductFormModal'
import { CategoryManageModal } from '@/components/products/CategoryManageModal'
import { QuickStockModal } from '@/components/products/QuickStockModal'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { useTableSelection } from '@/hooks/useTableSelection'

export function ProductsPage() {
  const { toast } = useToast()
  const [products, setProducts] = useState<ProductWithCategory[]>([])
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [loading, setLoading] = useState(true)

  // Filters state
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showLowStockOnly, setShowLowStockOnly] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table')

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductWithCategory | null>(null)
  const [productToDelete, setProductToDelete] = useState<ProductWithCategory | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [quickStockProduct, setQuickStockProduct] = useState<ProductWithCategory | null>(null)
  const [isQuickStockOpen, setIsQuickStockOpen] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  // Table selection hook
  const {
    selectedIds,
    selectedCount,
    isAllSelected,
    isIndeterminate,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    isSelected,
  } = useTableSelection(products)

  const loadData = async () => {
    setLoading(true)
    try {
      const [prodsData, catsData] = await Promise.all([
        getProducts({
          categoryId: selectedCategory === 'all' ? undefined : selectedCategory,
          search: searchQuery,
          lowStock: showLowStockOnly,
        }),
        getProductCategories(),
      ])
      setProducts(prodsData)
      setCategories(catsData)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Không thể tải danh sách sản phẩm.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedCategory, showLowStockOnly])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    loadData()
  }

  // Single delete
  const handleConfirmDeleteSingle = async () => {
    if (!productToDelete) return
    setIsDeleting(true)
    try {
      await deleteProduct(productToDelete.id)
      toast.success(`Đã xóa mặt hàng "${productToDelete.name}".`)
      setProductToDelete(null)
      loadData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa sản phẩm.')
    } finally {
      setIsDeleting(false)
    }
  }

  // Bulk delete
  const handleBulkDelete = async () => {
    if (selectedCount === 0) return
    setIsDeleting(true)
    try {
      await deleteProducts(Array.from(selectedIds))
      toast.success(`Đã xóa thành công ${selectedCount} mặt hàng.`)
      clearSelection()
      loadData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa hàng loạt sản phẩm.')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleToggleActive = async (p: ProductWithCategory, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      setTogglingId(p.id)
      await toggleProductActive(p.id, !p.is_active)
      toast.success(
        p.is_active
          ? `Đã tạm ngừng kinh doanh mặt hàng "${p.name}"`
          : `Đã kích hoạt kinh doanh mặt hàng "${p.name}"`
      )
      loadData()
    } catch (err: any) {
      toast.error(err.message || 'Không thể đổi trạng thái sản phẩm')
    } finally {
      setTogglingId(null)
    }
  }

  // KPIs
  const stats = useMemo(() => {
    const totalItems = products.length
    const totalWeightKg = products.reduce(
      (acc, p) => acc + Number(p.stock_quantity) * Number(p.weight_kg),
      0
    )
    const lowStockCount = products.filter(
      (p) => Number(p.stock_quantity) <= Number(p.min_stock_level)
    ).length
    return {
      totalItems,
      totalWeightTons: (totalWeightKg / 1000).toFixed(2),
      lowStockCount,
    }
  }, [products])

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Danh Mục Mặt Hàng & Sản Phẩm
            </h1>
            <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-[11px] py-0">
              <Package className="h-3 w-3 mr-1 text-primary" /> {stats.totalItems} mặt hàng
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quản lý mã SKU, đơn vị tính, quy cách đóng gói, giá vốn, giá bán và đo lường tải trọng vận chuyển
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex rounded-lg border bg-muted p-0.5 text-xs">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md font-medium transition-all ${viewMode === 'table' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              title="Chuyển sang chế độ xem Bảng danh sách chi tiết"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md font-medium transition-all ${viewMode === 'grid' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              title="Chuyển sang chế độ xem Thẻ sản phẩm"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsCategoryModalOpen(true)}
            className="border-dashed h-8 text-xs px-2.5"
            title="Quản lý các nhóm danh mục phân loại hàng hóa"
          >
            <Layers className="h-3.5 w-3.5 mr-1" />
            Loại Sản Phẩm ({categories.length})
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setEditingProduct(null)
              setIsProductModalOpen(true)
            }}
            className="h-8 gap-1.5 shadow-2xs font-semibold text-xs px-2.5"
            title="Mở biểu mẫu thêm mới một mặt hàng vào kho"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm Sản Phẩm Mới
          </Button>
        </div>
      </div>

      {/* KPI Cards (Dense) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <Card className="border-border/80 bg-card shadow-2xs">
          <CardContent className="p-2.5 sm:p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                Mặt hàng trong kho
              </p>
              <p className="text-lg font-bold text-primary leading-tight mt-0.5">
                {stats.totalItems} <span className="text-[10px] text-muted-foreground font-normal">mặt hàng</span>
              </p>
            </div>
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Package className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card shadow-2xs">
          <CardContent className="p-2.5 sm:p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                Tổng khối lượng lưu kho
              </p>
              <p className="text-lg font-bold text-blue-600 dark:text-blue-400 leading-tight mt-0.5">
                {stats.totalWeightTons} <span className="text-[10px] text-muted-foreground font-normal">tấn</span>
              </p>
            </div>
            <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Weight className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 bg-card shadow-2xs">
          <CardContent className="p-2.5 sm:p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                Cảnh báo tồn kho tối thiểu
              </p>
              <p className="text-lg font-bold text-destructive leading-tight mt-0.5">
                {stats.lowStockCount} <span className="text-[10px] text-muted-foreground font-normal">sản phẩm</span>
              </p>
            </div>
            <div className="h-8 w-8 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cảnh báo tồn kho nếu có mặt hàng vượt ngưỡng */}
      {stats.lowStockCount > 0 && !showLowStockOnly && (
        <div className="p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 flex items-center justify-between gap-3 text-destructive text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Có <strong>{stats.lowStockCount}</strong> mặt hàng chạm hoặc dưới ngưỡng an toàn kho. Cần liên hệ nhà cung cấp để nhập thêm!
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowLowStockOnly(true)}
            className="h-6 text-[11px] px-2 border-destructive/30 hover:bg-destructive/20 shrink-0 cursor-pointer"
            title="Lọc các mặt hàng có lượng tồn kho dưới ngưỡng an toàn"
          >
            Lọc hàng sắp hết
          </Button>
        </div>
      )}

      {/* Search & Actions Bar with Category Dropdown (Dense) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-card p-2.5 rounded-xl border border-border/80 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Tìm theo tên sản phẩm, mã SKU, xuất xứ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs bg-muted/40"
            />
          </form>

          {/* Category Filter Dropdown Next to Search */}
          <div className="w-full sm:w-56">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
              title="Lọc sản phẩm theo danh mục phân loại"
            >
              <option value="all">Tất cả danh mục ({products.length})</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={showLowStockOnly ? 'destructive' : 'outline'}
            size="sm"
            onClick={() => setShowLowStockOnly(!showLowStockOnly)}
            className="h-9 text-xs cursor-pointer"
            title="Bật/tắt chỉ hiển thị các sản phẩm dưới ngưỡng an toàn"
          >
            <AlertTriangle className="h-3.5 w-3.5 mr-1" />
            Sắp hết hàng
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadData}
            className="h-9 px-2.5 cursor-pointer"
            title="Tải lại danh sách dữ liệu kho"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>

          <div className="border-l pl-2 flex items-center gap-1">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-8 w-8 cursor-pointer"
              onClick={() => setViewMode('grid')}
              title="Chuyển chế độ xem Card dạng lưới"
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              size="icon"
              className="h-8 w-8 cursor-pointer"
              onClick={() => setViewMode('table')}
              title="Chuyển chế độ xem Bảng danh sách chi tiết"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Product Content: Grid or Table */}
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
          <RefreshCw className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Đang tải dữ liệu kho hàng...</p>
        </div>
      ) : products.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center space-y-4">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <Package className="h-8 w-8" />
            </div>
            <div className="max-w-md space-y-1">
              <h3 className="text-lg font-semibold">Chưa có sản phẩm nào trong kho</h3>
              <p className="text-xs text-muted-foreground">
                Hãy thêm mặt hàng đầu tiên để bắt đầu quản lý tồn kho, định giá và lập đơn bán hàng.
              </p>
            </div>
            <Button
              onClick={() => {
                setEditingProduct(null)
                setIsProductModalOpen(true)
              }}
              className="bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-sm"
              title="Mở biểu mẫu thêm sản phẩm mới"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Thêm Mặt Hàng Mới
            </Button>
          </CardContent>
        </Card>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((p) => {
            const isLowStock = Number(p.stock_quantity) <= Number(p.min_stock_level)
            const specs = (p.specifications as Record<string, string>) || {}

            return (
              <Card
                key={p.id}
                className="group overflow-hidden flex flex-col border hover:shadow-lg hover:border-amber-500/40 transition-all duration-200"
              >
                {/* Image & Category Tag */}
                <div className="relative aspect-video w-full bg-muted/60 overflow-hidden flex items-center justify-center">
                  {p.images && p.images[0] ? (
                    <img
                      src={p.images[0]}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-muted-foreground/60 p-4">
                      <Flame className="h-10 w-10 text-amber-500/40 mb-1" />
                      <span className="text-[11px] font-mono">{p.sku}</span>
                    </div>
                  )}

                  {/* Badges */}
                  <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
                    {p.category && (
                      <Badge variant="secondary" className="backdrop-blur-md bg-background/85 text-[10px] font-semibold">
                        {p.category.name}
                      </Badge>
                    )}
                    {isLowStock && (
                      <Badge variant="destructive" className="text-[10px] shadow-sm">
                        Sắp hết kho
                      </Badge>
                    )}
                  </div>

                  <div className="absolute top-2 right-2">
                    <Badge variant="outline" className="backdrop-blur-md bg-background/80 font-mono text-[10px]">
                      {p.sku}
                    </Badge>
                  </div>
                </div>

                {/* Content */}
                <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-semibold text-sm line-clamp-2 group-hover:text-primary transition-colors" title={p.name}>
                      {p.name}
                    </h3>

                    {p.origin && (
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <span className="text-primary font-bold">•</span> Xuất xứ: {p.origin}
                      </p>
                    )}

                    {/* Technical Specs Pills */}
                    {(specs.nhiet_luong || specs.thoi_gian_chay) && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {specs.nhiet_luong && (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-primary/10 text-primary font-mono">
                            🔥 {specs.nhiet_luong}
                          </span>
                        )}
                        {specs.thoi_gian_chay && (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-blue-500/10 text-blue-600 font-mono">
                            ⏱️ {specs.thoi_gian_chay}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Stock & Price */}
                  <div className="space-y-2 pt-2 border-t">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Tồn kho ({p.unit}):</span>
                      <span className={`font-bold ${isLowStock ? 'text-destructive' : 'text-foreground'}`}>
                        {p.stock_quantity} {p.unit}
                      </span>
                    </div>

                    {/* Progress Bar of Stock */}
                    <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${isLowStock ? 'bg-destructive' : 'bg-emerald-500'
                          }`}
                        style={{
                          width: `${Math.min(
                            100,
                            (Number(p.stock_quantity) / (Number(p.min_stock_level) * 3 || 1)) * 100
                          )}%`,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Đơn giá bán</span>
                        <span className="text-base font-bold text-primary font-mono">
                          {formatCurrency(p.price)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 gap-1.5 text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 border-primary/30 cursor-pointer shadow-xs"
                          onClick={() => {
                            setQuickStockProduct(p)
                            setIsQuickStockOpen(true)
                          }}
                          title="Điều chỉnh nhanh tồn kho (+ / -)"
                        >
                          <Boxes className="h-3.5 w-3.5" />
                          Chỉnh kho
                        </Button>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer border border-border/40 hover:border-border"
                            >
                              <span>Thao tác</span>
                              <ChevronDown className="h-3 w-3 opacity-60" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                              Mặt hàng: <span className="font-semibold text-foreground">{p.sku}</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />

                            {/* Điều chỉnh tồn kho */}
                            <DropdownMenuItem
                              onClick={() => {
                                setQuickStockProduct(p)
                                setIsQuickStockOpen(true)
                              }}
                              className="cursor-pointer gap-2"
                            >
                              <ArrowUpDown className="h-4 w-4 text-primary" />
                              <div className="flex flex-col">
                                <span>Điều chỉnh tồn kho</span>
                                <span className="text-[10px] text-muted-foreground">Hiện có: {Number(p.stock_quantity).toLocaleString('vi-VN')} {p.unit || 'tấn'}</span>
                              </div>
                            </DropdownMenuItem>

                            {/* Bật / Tắt kinh doanh */}
                            <DropdownMenuItem
                              disabled={togglingId === p.id}
                              onClick={(e) => handleToggleActive(p, e)}
                              className="cursor-pointer gap-2"
                            >
                              <Power className={`h-4 w-4 ${p.is_active ? 'text-amber-500' : 'text-emerald-500'}`} />
                              <div className="flex flex-col">
                                <span>{p.is_active ? 'Tạm dừng bán' : 'Kích hoạt bán lại'}</span>
                                <span className="text-[10px] text-muted-foreground">
                                  {p.is_active ? 'Ẩn khỏi danh mục chọn đơn' : 'Hiện lại trong danh mục chọn đơn'}
                                </span>
                              </div>
                            </DropdownMenuItem>

                            {/* Chỉnh sửa sản phẩm */}
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingProduct(p)
                                setIsProductModalOpen(true)
                              }}
                              className="cursor-pointer gap-2"
                            >
                              <Edit2 className="h-4 w-4 text-blue-500" />
                              <span>Chỉnh sửa thông số / giá</span>
                            </DropdownMenuItem>

                            {/* Copy SKU */}
                            <DropdownMenuItem
                              onClick={() => {
                                navigator.clipboard.writeText(p.sku)
                                toast.success(`Đã sao chép mã SKU: ${p.sku}`)
                              }}
                              className="cursor-pointer gap-2"
                            >
                              <Copy className="h-4 w-4 text-muted-foreground" />
                              <span>Sao chép mã SKU</span>
                            </DropdownMenuItem>

                            <DropdownMenuSeparator />

                            {/* Xóa sản phẩm */}
                            <DropdownMenuItem
                              onClick={() => setProductToDelete(p)}
                              className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                              <span>Xóa mặt hàng</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <Card className="overflow-hidden border-border/80">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase font-semibold text-muted-foreground border-b border-border/80">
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
                      title="Chọn tất cả mặt hàng trên bảng"
                    />
                  </th>
                  <th className="px-3 py-2">Mã SKU</th>
                  <th className="px-3 py-2">Tên Sản Phẩm / Mặt Hàng</th>
                  <th className="px-3 py-2">Phân Loại</th>
                  <th className="px-3 py-2">Xuất Xứ</th>
                  <th className="px-3 py-2">Quy Cách / KL</th>
                  <th className="px-3 py-2 text-right">Tồn Kho</th>
                  <th className="px-3 py-2 text-right">Đơn Giá Bán</th>
                  <th className="px-3 py-2 text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {products.map((p) => {
                  const isLowStock = Number(p.stock_quantity) <= Number(p.min_stock_level)
                  const checked = isSelected(p.id)
                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors cursor-pointer ${checked ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/40'
                        }`}
                      onClick={() => toggleSelect(p.id)}
                    >
                      {/* Checkbox column */}
                      <td className="w-9 px-3 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(p.id)}
                          className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer align-middle"
                        />
                      </td>

                      <td className="px-3 py-1.5 font-mono text-xs font-semibold text-primary whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="px-3 py-1.5 font-medium">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground text-xs leading-tight">{p.name}</span>
                          {!p.is_active && (
                            <Badge variant="outline" className="text-[9px] py-0 px-1 bg-muted text-muted-foreground">
                              Tạm dừng
                            </Badge>
                          )}
                          {isLowStock && (
                            <Badge variant="destructive" className="text-[9px] py-0 px-1">
                              Sắp hết hàng
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-1.5 text-xs text-muted-foreground whitespace-nowrap">
                        {p.category?.name || 'Chưa phân loại'}
                      </td>
                      <td className="px-3 py-1.5 text-xs whitespace-nowrap">{p.origin || '-'}</td>
                      <td className="px-3 py-1.5 text-xs whitespace-nowrap">
                        {p.unit} (
                        {p.weight_kg >= 1000
                          ? `${(p.weight_kg / 1000).toFixed(p.weight_kg % 1000 === 0 ? 0 : 2)} tấn`
                          : `${p.weight_kg} kg`}
                        )
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-semibold whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <span className={isLowStock ? 'text-destructive font-bold' : ''}>
                            {Number(p.stock_quantity).toLocaleString('vi-VN')}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 text-muted-foreground hover:text-primary cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation()
                              setQuickStockProduct(p)
                              setIsQuickStockOpen(true)
                            }}
                            title="Bấm để điều chỉnh nhanh tồn kho mặt hàng này"
                          >
                            <ArrowUpDown className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </td>
                      <td className="px-3 py-1.5 text-right font-bold text-primary font-mono whitespace-nowrap">
                        {formatCurrency(p.price)}
                      </td>
                      <td className="px-3 py-1.5 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          {/* 1-Click Quick Stock Icon Button */}
                          <TableActionIconButton
                            icon={Boxes}
                            label="Chỉnh nhanh tồn kho (+/-)"
                            variant="primary"
                            onClick={() => {
                              setQuickStockProduct(p)
                              setIsQuickStockOpen(true)
                            }}
                          />

                          {/* Dropdown Menu Thao Tác Nhanh */}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <TableActionIconButton
                                icon={MoreHorizontal}
                                label="Thao tác"
                                variant="default"
                              />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
                              <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                                Mặt hàng: <span className="font-semibold text-foreground">{p.sku}</span>
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />

                              {/* Điều chỉnh tồn kho */}
                              <DropdownMenuItem
                                onClick={() => {
                                  setQuickStockProduct(p)
                                  setIsQuickStockOpen(true)
                                }}
                                className="cursor-pointer gap-2"
                              >
                                <ArrowUpDown className="h-3.5 w-3.5 text-primary" />
                                <div className="flex flex-col">
                                  <span>Điều chỉnh tồn kho</span>
                                  <span className="text-[10px] text-muted-foreground">Hiện có: {Number(p.stock_quantity).toLocaleString('vi-VN')} {p.unit || 'tấn'}</span>
                                </div>
                              </DropdownMenuItem>

                              {/* Bật / Tắt kinh doanh */}
                              <DropdownMenuItem
                                disabled={togglingId === p.id}
                                onClick={(e) => handleToggleActive(p, e)}
                                className="cursor-pointer gap-2"
                              >
                                <Power className={`h-3.5 w-3.5 ${p.is_active ? 'text-amber-500' : 'text-emerald-500'}`} />
                                <div className="flex flex-col">
                                  <span>{p.is_active ? 'Tạm dừng bán' : 'Kích hoạt bán lại'}</span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {p.is_active ? 'Ẩn khỏi danh mục chọn đơn' : 'Hiện lại trong danh mục chọn đơn'}
                                  </span>
                                </div>
                              </DropdownMenuItem>

                              {/* Chỉnh sửa sản phẩm */}
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditingProduct(p)
                                  setIsProductModalOpen(true)
                                }}
                                className="cursor-pointer gap-2"
                              >
                                <Edit2 className="h-3.5 w-3.5 text-blue-500" />
                                <span>Chỉnh sửa thông số / giá</span>
                              </DropdownMenuItem>

                              {/* Copy SKU */}
                              <DropdownMenuItem
                                onClick={() => {
                                  navigator.clipboard.writeText(p.sku)
                                  toast.success(`Đã sao chép mã SKU: ${p.sku}`)
                                }}
                                className="cursor-pointer gap-2"
                              >
                                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                <span>Sao chép mã SKU</span>
                              </DropdownMenuItem>

                              <DropdownMenuSeparator />

                              {/* Xóa sản phẩm */}
                              <DropdownMenuItem
                                onClick={() => setProductToDelete(p)}
                                className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Xóa mặt hàng</span>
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
      )}

      {/* Modals */}
      <ProductFormModal
        isOpen={isProductModalOpen}
        onClose={() => {
          setIsProductModalOpen(false)
          setEditingProduct(null)
        }}
        product={editingProduct}
        categories={categories}
        onSuccess={loadData}
      />

      <CategoryManageModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
        onRefresh={loadData}
      />

      {/* Quick Stock Modal */}
      <QuickStockModal
        isOpen={isQuickStockOpen}
        onClose={() => {
          setIsQuickStockOpen(false)
          setQuickStockProduct(null)
        }}
        product={quickStockProduct}
        onSuccess={loadData}
      />

      {/* Floating Bulk Actions Bar */}
      <BulkActionsBar
        selectedCount={selectedCount}
        entityLabel="mặt hàng"
        onClear={clearSelection}
        onDelete={handleBulkDelete}
        isDeleting={isDeleting}
      />

      {/* Single Delete Confirmation Dialog */}
      <Dialog open={!!productToDelete} onOpenChange={(open: boolean) => !open && setProductToDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Xác nhận xóa mặt hàng
            </DialogTitle>
            <DialogDescription className="text-sm pt-2">
              Bạn có chắc chắn muốn xóa mặt hàng{' '}
              <strong className="text-foreground">{productToDelete?.name}</strong> (Mã SKU:{' '}
              <span className="font-mono">{productToDelete?.sku}</span>) khỏi kho không?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setProductToDelete(null)}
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
