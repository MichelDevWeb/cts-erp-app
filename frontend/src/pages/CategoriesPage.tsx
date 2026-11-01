import { useState, useEffect } from 'react'
import { Plus, Flame, Edit2, Trash2, RefreshCw, Boxes, Sparkles, Mountain, Utensils, List, LayoutGrid } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import {
  type ProductCategory,
  getProductCategories,
  deleteProductCategory,
} from '@/api/productCategories'
import { getProducts } from '@/api/products'
import { CategoryManageModal } from '@/components/products/CategoryManageModal'
import {
  PageContainer,
  PageHeader,
  DataTableWrapper,
} from '@/components/layout/page'
import { TableActionIconButton } from '@/components/common/TableActionIconButton'

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Flame,
  Sparkles,
  Mountain,
  Boxes,
  Utensils,
}

export function CategoriesPage() {
  const { toast } = useToast()
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [productCounts, setProductCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  const loadData = async () => {
    setLoading(true)
    try {
      const [cats, prods] = await Promise.all([
        getProductCategories(),
        getProducts(),
      ])
      setCategories(cats)

      // Count products per category
      const counts: Record<string, number> = {}
      prods.forEach((p) => {
        if (p.category_id) {
          counts[p.category_id] = (counts[p.category_id] || 0) + 1
        }
      })
      setProductCounts(counts)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Không thể tải danh sách loại sản phẩm.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleDelete = async (id: string, name: string) => {
    if (productCounts[id] && productCounts[id] > 0) {
      toast.warning(`Không thể xóa danh mục "${name}" vì đang có ${productCounts[id]} sản phẩm trong kho.`)
      return
    }

    if (!confirm(`Bạn có chắc chắn muốn xóa danh mục sản phẩm "${name}"?`)) return

    try {
      await deleteProductCategory(id)
      toast.success('Đã xóa loại sản phẩm.')
      loadData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa loại sản phẩm.')
    }
  }

  return (
    <PageContainer>
      {/* Page Header */}
      <PageHeader
        title="Quản Lý Danh Mục & Nhóm Hàng Hóa"
        badge={
          <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-[11px] py-0">
            <Boxes className="h-3 w-3 mr-1 text-primary" /> {categories.length} phân loại
          </Badge>
        }
        description="Thiết lập danh mục sản phẩm linh động cho từng mô hình kinh doanh của doanh nghiệp."
        actions={
          <div className="flex items-center gap-2">
            {/* View Mode Toggle: Table or Grid */}
            <div className="inline-flex rounded-lg border bg-muted p-0.5 text-xs">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md font-medium transition-all cursor-pointer ${
                  viewMode === 'table' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Chế độ xem Bảng danh sách chi tiết (Table)"
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md font-medium transition-all cursor-pointer ${
                  viewMode === 'grid' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Chế độ xem Dạng lưới (Grid Cards)"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={loading}
              className="h-8 px-2.5 text-xs cursor-pointer"
              title="Tải lại danh sách danh mục sản phẩm"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>

            <Button
              size="sm"
              onClick={() => setIsModalOpen(true)}
              className="h-8 gap-1.5 text-xs font-semibold shadow-2xs cursor-pointer"
              title="Khởi tạo một nhóm hàng hóa mới"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm Phân Loại
            </Button>
          </div>
        }
      />

      {/* Main Content: Table or Grid */}
      {viewMode === 'table' ? (
        <DataTableWrapper
          loading={loading}
          loadingText="Đang tải dữ liệu nhóm hàng..."
          empty={categories.length === 0}
          emptyIcon={<Boxes className="h-6 w-6" />}
          emptyTitle="Chưa có danh mục sản phẩm nào"
          emptyDescription="Hãy tạo các nhóm hàng hóa đầu tiên để bắt đầu phân loại sản phẩm trong kho."
          emptyAction={
            <Button
              size="sm"
              onClick={() => setIsModalOpen(true)}
              className="text-xs h-8 gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm Nhóm Hàng Hóa
            </Button>
          }
        >
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b text-muted-foreground font-medium">
              <tr>
                <th className="px-3 py-2 w-28">Mã Phân Loại</th>
                <th className="px-3 py-2 w-56">Tên Nhóm Hàng Hóa</th>
                <th className="px-3 py-2 min-w-[280px]">Mô Tả Chi Tiết</th>
                <th className="px-3 py-2 w-32 text-center">Sản Phẩm Trong Kho</th>
                <th className="px-3 py-2 w-28 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {categories.map((cat) => {
                const IconComponent = CATEGORY_ICONS[cat.icon || 'Flame'] || Flame
                const count = productCounts[cat.id] || 0

                return (
                  <tr key={cat.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2.5 font-mono font-semibold text-[11px] text-primary">
                      {cat.code}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <IconComponent className="h-3.5 w-3.5" />
                        </div>
                        <span className="font-semibold text-foreground text-xs">{cat.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground break-words whitespace-normal leading-relaxed text-[11px]">
                      {cat.description || 'Chưa có mô tả chi tiết.'}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Badge variant={count > 0 ? 'secondary' : 'outline'} className="text-[10px] py-0 px-1.5">
                        {count} sản phẩm
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <TableActionIconButton
                          icon={Edit2}
                          label="Chỉnh sửa danh mục"
                          variant="primary"
                          onClick={() => setIsModalOpen(true)}
                        />
                        <TableActionIconButton
                          icon={Trash2}
                          label="Xóa danh mục"
                          variant="rose"
                          onClick={() => handleDelete(cat.id, cat.name)}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </DataTableWrapper>
      ) : (
        /* GRID CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {categories.map((cat) => {
            const IconComponent = CATEGORY_ICONS[cat.icon || 'Flame'] || Flame
            const count = productCounts[cat.id] || 0

            return (
              <Card
                key={cat.id}
                className="overflow-hidden border-border/80 shadow-2xs hover:border-primary/40 hover:shadow-xs transition-all"
              >
                <CardContent className="p-3.5 flex flex-col justify-between h-full space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <IconComponent className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-xs text-foreground">{cat.name}</h3>
                        <Badge variant="outline" className="font-mono text-[10px] py-0 px-1 mt-0.5">
                          {cat.code}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-primary cursor-pointer"
                        onClick={() => setIsModalOpen(true)}
                        title="Chỉnh sửa"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                        onClick={() => handleDelete(cat.id, cat.name)}
                        title="Xóa"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground break-words whitespace-normal leading-relaxed line-clamp-2">
                    {cat.description || 'Chưa có mô tả chi tiết cho loại sản phẩm này.'}
                  </p>

                  <div className="pt-2 border-t flex items-center justify-between text-xs">
                    <span className="text-muted-foreground text-[10px]">Mặt hàng trong kho:</span>
                    <Badge variant={count > 0 ? 'secondary' : 'outline'} className="text-[10px] py-0 px-1.5 font-medium">
                      {count} sản phẩm
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Category Modal */}
      <CategoryManageModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        categories={categories}
        onRefresh={loadData}
      />
    </PageContainer>
  )
}
