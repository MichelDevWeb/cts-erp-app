import { useState, useEffect, useMemo } from 'react'
import {
  Boxes,
  Weight,
  AlertTriangle,
  RefreshCw,
  Search,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { formatCurrency } from '@/lib/formatters'
import { type ProductWithCategory, getProducts, updateProduct } from '@/api/products'
import { type ProductCategory, getProductCategories } from '@/api/productCategories'
import {
  PageContainer,
  PageHeader,
  PageStatsGrid,
  PageStatCard,
  PageFilterBar,
  DataTableWrapper,
} from '@/components/layout/page'

export function InventoryPage() {
  const { toast } = useToast()
  const [products, setProducts] = useState<ProductWithCategory[]>([])
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterLowStockOnly, setFilterLowStockOnly] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const [prods, cats] = await Promise.all([
        getProducts({
          categoryId: selectedCategory === 'all' ? undefined : selectedCategory,
          search: searchQuery,
          lowStock: filterLowStockOnly,
        }),
        getProductCategories(),
      ])
      setProducts(prods)
      setCategories(cats)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Không thể tải số liệu tồn kho.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedCategory, filterLowStockOnly])

  const handleQuickAdjust = async (product: ProductWithCategory, delta: number) => {
    const newQty = Math.max(0, Number(product.stock_quantity) + delta)
    try {
      setUpdatingId(product.id)
      await updateProduct(product.id, { stock_quantity: newQty })
      toast.success(
        `Đã cập nhật tồn kho "${product.name}": ${newQty} ${product.unit}`
      )
      loadData()
    } catch {
      toast.error('Không thể cập nhật số lượng tồn kho.')
    } finally {
      setUpdatingId(null)
    }
  }

  // KPIs
  const stats = useMemo(() => {
    const totalItems = products.length
    const totalWeightKg = products.reduce(
      (acc, p) => acc + Number(p.stock_quantity) * Number(p.weight_kg),
      0
    )
    const totalInventoryValue = products.reduce(
      (acc, p) => acc + Number(p.stock_quantity) * Number(p.cost_price || p.price),
      0
    )
    const lowStockCount = products.filter(
      (p) => Number(p.stock_quantity) <= Number(p.min_stock_level)
    ).length

    return {
      totalItems,
      totalWeightTons: (totalWeightKg / 1000).toFixed(2),
      totalInventoryValue,
      lowStockCount,
    }
  }, [products])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    loadData()
  }

  return (
    <PageContainer>
      {/* Page Header */}
      <PageHeader
        title="Kiểm Kê Kho Than & Năng Lượng Đốt"
        badge={
          <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 bg-emerald-500/10 text-[11px] py-0">
            <Boxes className="h-3 w-3 mr-1 text-emerald-500" /> {stats.totalItems} mặt hàng
          </Badge>
        }
        description="Theo dõi chính xác số lượng tồn bãi theo Tấn/Kg, giá trị hàng hóa và điều chỉnh tồn kho tức thời."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
            title="Làm mới số liệu kiểm kê bãi"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
        }
      />

      {/* KPI Cards (Dense Standard) */}
      <PageStatsGrid columns={4}>
        <PageStatCard
          label="Tổng khối lượng trữ bãi"
          value={stats.totalWeightTons}
          unit="tấn"
          subtext="Quy đổi khối lượng lưu kho"
          valueClassName="text-blue-600 dark:text-blue-400"
          icon={<Weight className="h-4 w-4" />}
          iconClassName="bg-blue-500/10 text-blue-600"
        />

        <PageStatCard
          label="Ước tính giá trị kho"
          value={formatCurrency(stats.totalInventoryValue)}
          subtext="Tính theo giá vốn hiện tại"
          valueClassName="text-emerald-600 dark:text-emerald-400"
          icon={<TrendingUp className="h-4 w-4" />}
          iconClassName="bg-emerald-500/10 text-emerald-600"
        />

        <PageStatCard
          label="Mặt hàng đang theo dõi"
          value={stats.totalItems}
          unit="mã"
          subtext="Danh mục sản phẩm kinh doanh"
          icon={<Boxes className="h-4 w-4" />}
          iconClassName="bg-primary/10 text-primary"
        />

        <PageStatCard
          label="Cảnh báo sắp hết than"
          value={stats.lowStockCount}
          unit="sản phẩm"
          subtext={stats.lowStockCount > 0 ? 'Dưới ngưỡng tồn an toàn' : 'Tồn kho ổn định'}
          valueClassName={stats.lowStockCount > 0 ? 'text-destructive' : 'text-foreground'}
          icon={<AlertTriangle className="h-4 w-4" />}
          iconClassName={stats.lowStockCount > 0 ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}
          onClick={() => setFilterLowStockOnly(!filterLowStockOnly)}
          className={filterLowStockOnly ? 'ring-1 ring-destructive bg-destructive/5' : ''}
        />
      </PageStatsGrid>

      {/* Search & Filter Bar (Dense Standard) */}
      <PageFilterBar>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Tìm theo mã SKU, tên mặt hàng, xuất xứ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs bg-muted/40"
            />
          </form>

          <div className="w-full sm:w-56 shrink-0">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="all">Tất cả phân loại ({products.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant={filterLowStockOnly ? 'destructive' : 'outline'}
            size="sm"
            onClick={() => setFilterLowStockOnly(!filterLowStockOnly)}
            className="h-8 text-xs gap-1 cursor-pointer"
            title="Lọc các mặt hàng có tồn kho dưới ngưỡng tối thiểu"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Sắp hết than ({stats.lowStockCount})</span>
          </Button>
        </div>
      </PageFilterBar>

      {/* Inventory Dense Table */}
      <DataTableWrapper
        loading={loading}
        loadingText="Đang tải dữ liệu kiểm kê tồn kho..."
        empty={products.length === 0}
        emptyIcon={<Boxes className="h-6 w-6" />}
        emptyTitle="Không có sản phẩm nào phù hợp"
        emptyDescription="Thử tìm kiếm với từ khóa khác hoặc điều chỉnh nhóm phân loại."
      >
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/40 border-b text-muted-foreground font-medium">
            <tr>
              <th className="px-3 py-2 w-28">Mã SKU</th>
              <th className="px-3 py-2 min-w-[200px]">Mặt Hàng Than / Nhiên Liệu</th>
              <th className="px-3 py-2 w-32">Phân Loại</th>
              <th className="px-3 py-2 w-28">Quy Cách</th>
              <th className="px-3 py-2 w-32 text-right">Tồn Kho Hiện Tại</th>
              <th className="px-3 py-2 w-28 text-right">Mức An Toàn</th>
              <th className="px-3 py-2 w-28 text-center">Trạng Thái</th>
              <th className="px-3 py-2 w-36 text-right">Điều Chỉnh Nhanh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {products.map((p) => {
              const stock = Number(p.stock_quantity)
              const min = Number(p.min_stock_level)
              const isCritical = stock <= 0
              const isLow = stock <= min && !isCritical
              const isUpdating = updatingId === p.id

              return (
                <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-primary">
                    {p.sku}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground text-xs">{p.name}</div>
                    {p.origin && (
                      <span className="text-[10px] text-muted-foreground block mt-0.5">
                        Xuất xứ: {p.origin}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {p.category?.name || 'Chưa phân loại'}
                  </td>
                  <td className="px-3 py-2.5">
                    {p.unit} (
                    {p.weight_kg >= 1000
                      ? `${(p.weight_kg / 1000).toFixed(p.weight_kg % 1000 === 0 ? 0 : 2)} tấn`
                      : `${p.weight_kg} kg`}
                    )
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-sm">
                    <span className={isCritical ? 'text-destructive' : isLow ? 'text-amber-600' : 'text-foreground'}>
                      {stock.toLocaleString('vi-VN')} {p.unit}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[11px] text-muted-foreground">
                    ≥ {min.toLocaleString('vi-VN')} {p.unit}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {isCritical ? (
                      <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 text-[10px] py-0 px-1.5 font-medium">
                        Hết hàng
                      </Badge>
                    ) : isLow ? (
                      <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] py-0 px-1.5 font-medium">
                        Sắp hết than
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] py-0 px-1.5 font-medium">
                        Đủ bãi
                      </Badge>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 px-1.5 text-[11px]"
                        disabled={isUpdating || stock <= 0}
                        onClick={() => handleQuickAdjust(p, -5)}
                        title="Trừ 5 đơn vị (xuất bốc hàng)"
                      >
                        -5
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 px-1.5 text-[11px] text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                        disabled={isUpdating}
                        onClick={() => handleQuickAdjust(p, 5)}
                        title="Cộng 5 đơn vị (nhập bãi than)"
                      >
                        +5
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 px-1.5 text-[11px] text-primary border-primary/30 hover:bg-primary/10"
                        disabled={isUpdating}
                        onClick={() => handleQuickAdjust(p, 20)}
                        title="Nhập 1 lô lớn (+20)"
                      >
                        +20
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </DataTableWrapper>
    </PageContainer>
  )
}
