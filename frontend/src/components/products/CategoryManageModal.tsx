import { useState } from 'react'
import { Boxes, Plus, Edit2, Trash2, Check, ArrowUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/hooks/useToast'
import {
  type ProductCategory,
  createProductCategory,
  updateProductCategory,
  deleteProductCategory,
} from '@/api/productCategories'

interface CategoryManageModalProps {
  isOpen: boolean
  onClose: () => void
  categories: ProductCategory[]
  onRefresh: () => void
}

export function CategoryManageModal({
  isOpen,
  onClose,
  categories,
  onRefresh,
}: CategoryManageModalProps) {
  const { toast } = useToast()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  const handleStartEdit = (cat: ProductCategory) => {
    setEditingId(cat.id)
    setCode(cat.code)
    setName(cat.name)
    setDescription(cat.description || '')
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setCode('')
    setName('')
    setDescription('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên danh mục!')
      return
    }

    if (!code.trim()) {
      toast.error('Vui lòng nhập mã danh mục!')
      return
    }

    setLoading(true)
    try {
      if (editingId) {
        await updateProductCategory(editingId, {
          name: name.trim(),
          code: code.trim().toUpperCase(),
          description: description.trim() || null,
        })
        toast.success(`Cập nhật danh mục "${name}" thành công!`)
      } else {
        await createProductCategory({
          name: name.trim(),
          code: code.trim().toUpperCase(),
          description: description.trim() || null,
        })
        toast.success(`Tạo danh mục mới "${name}" thành công!`)
      }

      handleCancelEdit()
      onRefresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Đã có lỗi xảy ra')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string, catName: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa danh mục "${catName}" không?`)) {
      return
    }

    try {
      await deleteProductCategory(id)
      toast.success('Đã xóa danh mục sản phẩm!')
      onRefresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể xóa danh mục đang có sản phẩm')
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="3xl"
      icon={<Boxes className="h-5 w-5" />}
      title="Quản Lý Phân Loại & Danh Mục Hàng Hóa"
      description="Tạo các nhóm sản phẩm để dễ dàng tìm kiếm, lọc kho và thiết lập bảng giá"
      footer={
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          title="Đóng hộp thoại danh mục"
        >
          Hoàn tất
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Form add/edit */}
        <form onSubmit={handleSubmit} className="p-4 rounded-xl border bg-muted/30 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5 text-primary" />
            {editingId ? 'Chỉnh sửa danh mục' : 'Thêm nhóm hàng hóa mới'}
          </p>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Mã danh mục *</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="VD: DM-01"
                className="text-xs font-mono h-8"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Tên phân loại *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Thực phẩm, Vật liệu xây dựng, Năng lượng..."
                className="text-xs h-8 font-medium"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Mô tả đặc điểm</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú quy cách hoặc ghi chú sử dụng..."
              className="text-xs h-8"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            {editingId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancelEdit}
                className="h-8 text-xs"
                title="Hủy bỏ chế độ chỉnh sửa"
              >
                Hủy
              </Button>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={loading}
              className="h-8 text-xs gap-1.5 shadow-sm"
              title="Lưu danh mục này vào hệ thống"
            >
              <Check className="h-3.5 w-3.5" />
              {editingId ? 'Cập nhật' : 'Thêm danh mục'}
            </Button>
          </div>
        </form>

        {/* Existing Categories Table */}
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Danh sách phân loại hiện có ({categories.length})
          </p>

          <div className="rounded-xl border overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground font-semibold border-b">
                <tr>
                  <th className="px-3 py-2.5">Mã</th>
                  <th className="px-3 py-2.5">Tên danh mục</th>
                  <th className="px-3 py-2.5">Mô tả</th>
                  <th className="px-3 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {categories.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-muted-foreground">
                      Chưa có danh mục nào. Hãy thêm danh mục đầu tiên ở trên.
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2.5 font-mono font-bold text-primary">
                        {cat.code}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-foreground whitespace-nowrap">
                        {cat.name}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground break-words whitespace-normal leading-relaxed">
                        {cat.description || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleStartEdit(cat)}
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            title="Chỉnh sửa danh mục này"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(cat.id, cat.name)}
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            title="Xóa danh mục này"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Modal>
  )
}
