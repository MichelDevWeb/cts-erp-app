import { useState, useEffect } from 'react'
import { Upload, Package, Image as ImageIcon, Sparkles, Scale, Info, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/hooks/useToast'
import { type ProductCategory } from '@/api/productCategories'
import {
  type ProductWithCategory,
  createProduct,
  updateProduct,
  uploadProductImage,
} from '@/api/products'
import { UNIT_OPTIONS, ORIGIN_OPTIONS } from '@/lib/constants'

interface ProductFormModalProps {
  isOpen: boolean
  onClose: () => void
  product?: ProductWithCategory | null
  categories: ProductCategory[]
  onSuccess: () => void
}

export function ProductFormModal({
  isOpen,
  onClose,
  product,
  categories,
  onSuccess,
}: ProductFormModalProps) {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<'basic' | 'pricing' | 'specs'>('basic')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  // Form states
  const [sku, setSku] = useState('')
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [unit, setUnit] = useState('Bao')
  const [weightValue, setWeightValue] = useState<number>(10)
  const [weightUnit, setWeightUnit] = useState<'kg' | 'tấn'>('kg')
  const [price, setPrice] = useState(150000)
  const [costPrice, setCostPrice] = useState(110000)
  const [stockQuantity, setStockQuantity] = useState(50)
  const [minStockLevel, setMinStockLevel] = useState(10)
  const [origin, setOrigin] = useState('Trong nước (Việt Nam)')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')

  // Dynamic custom specifications for any business type
  const [customSpecs, setCustomSpecs] = useState<Array<{ key: string; value: string }>>([
    { key: 'Quy cách', value: 'Đóng gói tiêu chuẩn' },
    { key: 'Hạn sử dụng', value: '12 tháng' },
  ])

  useEffect(() => {
    if (product) {
      setSku(product.sku)
      setName(product.name)
      setCategoryId(product.category_id || '')
      setUnit(product.unit || 'Bao')
      
      const rawWeight = Number(product.weight_kg) || 0
      if (rawWeight >= 1000 && (rawWeight % 100 === 0 || product.unit?.toLowerCase().includes('tấn'))) {
        setWeightUnit('tấn')
        setWeightValue(Number((rawWeight / 1000).toFixed(3)))
      } else {
        setWeightUnit('kg')
        setWeightValue(rawWeight || 1)
      }

      setPrice(Number(product.price) || 0)
      setCostPrice(Number(product.cost_price) || 0)
      setStockQuantity(Number(product.stock_quantity) || 0)
      setMinStockLevel(Number(product.min_stock_level) || 10)
      setOrigin(product.origin || 'Trong nước (Việt Nam)')
      setDescription(product.description || '')
      setImageUrl(product.images?.[0] || '')

      const specs = (product.specifications as Record<string, string>) || {}
      const specPairs = Object.entries(specs).map(([k, v]) => ({ key: k, value: String(v) }))
      if (specPairs.length > 0) {
        setCustomSpecs(specPairs)
      } else {
        setCustomSpecs([{ key: 'Quy cách', value: 'Đóng gói tiêu chuẩn' }])
      }
    } else {
      setSku(`SP-${Math.floor(1000 + Math.random() * 9000)}`)
      setName('')
      setCategoryId(categories[0]?.id || '')
      setUnit('Bao')
      setWeightUnit('kg')
      setWeightValue(10)
      setPrice(150000)
      setCostPrice(110000)
      setStockQuantity(50)
      setMinStockLevel(10)
      setOrigin('Trong nước (Việt Nam)')
      setDescription('')
      setImageUrl('')
      setCustomSpecs([
        { key: 'Quy cách', value: 'Đóng gói tiêu chuẩn' },
        { key: 'Ghi chú bảo quản', value: 'Nơi khô ráo thoáng mát' },
      ])
    }
  }, [product, categories, isOpen])

  const handleUnitChange = (newUnit: string) => {
    setUnit(newUnit)
    if (newUnit === 'Tấn') {
      setWeightUnit('tấn')
      setWeightValue(1)
    } else if (newUnit.includes('10kg')) {
      setWeightUnit('kg')
      setWeightValue(10)
    } else if (newUnit.includes('25kg')) {
      setWeightUnit('kg')
      setWeightValue(25)
    } else if (newUnit.includes('50kg')) {
      setWeightUnit('kg')
      setWeightValue(50)
    }
  }

  const handleWeightUnitChange = (newUnit: 'kg' | 'tấn') => {
    if (newUnit === weightUnit) return
    if (newUnit === 'tấn') {
      setWeightUnit('tấn')
      setWeightValue(Number((weightValue / 1000).toFixed(3)))
    } else {
      setWeightUnit('kg')
      setWeightValue(Math.round(weightValue * 1000))
    }
  }

  const handleAddSpec = () => {
    setCustomSpecs([...customSpecs, { key: '', value: '' }])
  }

  const handleRemoveSpec = (index: number) => {
    setCustomSpecs(customSpecs.filter((_, i) => i !== index))
  }

  const handleSpecChange = (index: number, field: 'key' | 'value', text: string) => {
    const updated = [...customSpecs]
    updated[index][field] = text
    setCustomSpecs(updated)
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      const publicUrl = await uploadProductImage(file)
      setImageUrl(publicUrl)
      toast.success('Tải ảnh sản phẩm lên thành công!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Tải ảnh thất bại')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên mặt hàng!')
      setActiveTab('basic')
      return
    }

    if (!sku.trim()) {
      toast.error('Vui lòng nhập mã SKU!')
      setActiveTab('basic')
      return
    }

    setLoading(true)
    try {
      // Build specifications JSON
      const specifications: Record<string, string> = {}
      customSpecs.forEach((s) => {
        if (s.key.trim()) {
          specifications[s.key.trim()] = s.value.trim()
        }
      })

      const computedWeightKg =
        weightUnit === 'tấn' ? Number(weightValue) * 1000 : Number(weightValue)

      const payload = {
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        category_id: categoryId || null,
        unit,
        weight_kg: Number(computedWeightKg) || 0,
        price: Number(price) || 0,
        cost_price: Number(costPrice) || 0,
        stock_quantity: Number(stockQuantity) || 0,
        min_stock_level: Number(minStockLevel) || 0,
        origin,
        description: description.trim() || null,
        images: imageUrl ? [imageUrl] : [],
        specifications,
        is_active: true,
      }

      if (product) {
        await updateProduct(product.id, payload)
        toast.success(`Cập nhật "${name}" thành công!`)
      } else {
        await createProduct(payload)
        toast.success(`Đã thêm mới "${name}" vào danh mục hàng hóa!`)
      }

      onSuccess()
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Đã có lỗi xảy ra.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="3xl"
      icon={<Package className="h-5 w-5" />}
      title={product ? 'Chỉnh Sửa Thông Tin Sản Phẩm' : 'Thêm Mặt Hàng & Sản Phẩm Mới'}
      description="Quản lý quy cách đóng gói, định mức giá, tồn kho và thông số kỹ thuật đa ngành nghề"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
            title="Hủy bỏ thay đổi và đóng hộp thoại"
          >
            Hủy bỏ
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={loading || uploading}
            className="gap-2 shadow-sm font-semibold"
            title="Lưu thông tin sản phẩm vào cơ sở dữ liệu"
          >
            {loading ? 'Đang lưu...' : product ? 'Cập Nhật Thay Đổi' : 'Lưu Sản Phẩm'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step Tabs Navigation */}
        <div className="flex border-b border-border/80 pb-px">
          <button
            type="button"
            onClick={() => setActiveTab('basic')}
            className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'basic'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            title="Điền tên sản phẩm, mã SKU, phân loại và nguồn gốc"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">1</span>
            Thông Tin Cơ Bản
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'pricing'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            title="Cài đặt đơn vị tính, trọng lượng vận chuyển và giá bán"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">2</span>
            Quy Cách & Giá Vốn
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('specs')}
            className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'specs'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            title="Đăng tải hình ảnh và thiết lập thông số kỹ thuật tùy biến"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">3</span>
            Ảnh & Thông Số
          </button>
        </div>

        {/* Tab 1: Basic Information */}
        {activeTab === 'basic' && (
          <div className="space-y-4 animate-in fade-in-50 duration-200">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prodName" className="font-semibold text-xs">
                  Tên mặt hàng / Sản phẩm <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="prodName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Than ép mùn cưa, Gạo ST25, Thép phi 10..."
                  className="font-medium text-sm"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prodSku" className="font-semibold text-xs">
                  Mã SKU <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="prodSku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  placeholder="SP-001"
                  className="font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {/* Category Dropdown */}
              <div className="space-y-1.5">
                <Label htmlFor="prodCategory" className="font-semibold text-xs h-5 flex items-center">
                  Nhóm / Phân loại hàng hóa
                </Label>
                <Select
                  id="prodCategory"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">-- Chọn danh mục --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Origin Dropdown */}
              <div className="space-y-1.5">
                <Label htmlFor="prodOrigin" className="font-semibold text-xs h-5 flex items-center">
                  Xuất xứ / Khu vực nguồn hàng
                </Label>
                <Select
                  id="prodOrigin"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                >
                  {ORIGIN_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prodDesc" className="font-semibold text-xs">
                Mô tả chi tiết sản phẩm & ứng dụng
              </Label>
              <textarea
                id="prodDesc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả đặc tính, ưu điểm, hướng dẫn sử dụng và bảo quản..."
                className="w-full rounded-md border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
        )}

        {/* Tab 2: Pricing, Packaging & Inventory */}
        {activeTab === 'pricing' && (
          <div className="space-y-4 animate-in fade-in-50 duration-200">
            <div className="grid sm:grid-cols-2 gap-4">
              {/* Unit Dropdown */}
              <div className="space-y-1.5">
                <Label htmlFor="prodUnit" className="font-semibold text-xs h-5 flex items-center">
                  Đơn vị tính chuẩn
                </Label>
                <Select
                  id="prodUnit"
                  value={unit}
                  onChange={(e) => handleUnitChange(e.target.value)}
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Weight in KG / TẤN */}
              <div className="space-y-1.5">
                <Label htmlFor="prodWeight" className="font-semibold text-xs h-5 flex items-center justify-between">
                  <span>Trọng lượng quy đổi ({weightUnit === 'tấn' ? 'Tấn' : 'kg'})</span>
                  <span className="text-[10px] text-muted-foreground font-medium">
                    {weightUnit === 'tấn'
                      ? `≈ ${(Number(weightValue) * 1000).toLocaleString('vi-VN')} kg`
                      : `≈ ${(Number(weightValue) / 1000).toFixed(3)} tấn`}
                  </span>
                </Label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Input
                      id="prodWeight"
                      type="number"
                      step={weightUnit === 'tấn' ? '0.01' : '0.1'}
                      min="0"
                      value={weightValue}
                      onChange={(e) => setWeightValue(parseFloat(e.target.value) || 0)}
                      className="h-9 text-sm font-bold"
                      placeholder={weightUnit === 'tấn' ? 'VD: 1.5' : 'VD: 10'}
                    />
                  </div>
                  <div className="w-24 shrink-0">
                    <Select
                      value={weightUnit}
                      onChange={(e) => handleWeightUnitChange(e.target.value as 'kg' | 'tấn')}
                      className="h-9 font-bold text-xs text-primary"
                      title="Chọn đơn vị đo lường: kg hoặc tấn"
                    >
                      <option value="kg">kg</option>
                      <option value="tấn">Tấn</option>
                    </Select>
                  </div>
                </div>
              </div>
            </div>

            {/* Price & Cost */}
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="prodPrice" className="font-semibold text-xs h-5 flex items-center">
                  <span>Giá bán ra (VNĐ)</span> <span className="text-destructive ml-1">*</span>
                </Label>
                <CurrencyInput
                  id="prodPrice"
                  value={price}
                  onChange={(val) => setPrice(val)}
                  className="font-bold text-base text-primary h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prodCostPrice" className="font-semibold text-xs h-5 flex items-center">
                  Giá vốn nhập hàng (VNĐ)
                </Label>
                <CurrencyInput
                  id="prodCostPrice"
                  value={costPrice}
                  onChange={(val) => setCostPrice(val)}
                  className="font-medium text-sm h-9"
                />
              </div>
            </div>

            {/* Stock Levels */}
            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="prodStock" className="font-semibold text-xs h-5 flex items-center">
                  Số lượng tồn kho hiện tại
                </Label>
                <Input
                  id="prodStock"
                  type="number"
                  min="0"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(parseInt(e.target.value) || 0)}
                  className="font-semibold text-sm h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prodMinStock" className="font-semibold text-xs h-5 flex items-center">
                  Ngưỡng cảnh báo tồn tối thiểu
                </Label>
                <Input
                  id="prodMinStock"
                  type="number"
                  min="0"
                  value={minStockLevel}
                  onChange={(e) => setMinStockLevel(parseInt(e.target.value) || 0)}
                  className="font-medium text-sm h-9"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Images & Dynamic Specifications */}
        {activeTab === 'specs' && (
          <div className="space-y-5 animate-in fade-in-50 duration-200">
            {/* Image Upload Area */}
            <div className="space-y-2">
              <Label className="font-semibold text-xs">Hình ảnh sản phẩm</Label>
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 rounded-xl border border-dashed flex items-center justify-center overflow-hidden bg-muted/40 shrink-0">
                  {imageUrl ? (
                    <img src={imageUrl} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon className="h-8 w-8 text-muted-foreground/60" />
                  )}
                </div>

                <div className="space-y-1.5 flex-1">
                  <label className="inline-flex">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2 text-xs"
                      disabled={uploading}
                      onClick={() => document.getElementById('imageUploadInput')?.click()}
                      title="Chọn hình ảnh từ máy tính để tải lên hệ thống"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'Đang tải lên...' : 'Tải ảnh từ máy'}
                    </Button>
                    <input
                      id="imageUploadInput"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                  </label>
                  <p className="text-[11px] text-muted-foreground">
                    Hỗ trợ định dạng JPG, PNG, WEBP (tối đa 5MB).
                  </p>
                </div>
              </div>
            </div>

            {/* Dynamic Specifications Key-Value List */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="font-semibold text-xs">Thông số kỹ thuật tùy biến</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Linh động cho mọi ngành nghề (Độ ẩm, Nhiệt lượng, Kích thước, Tiêu chuẩn chất lượng...)
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddSpec}
                  className="h-7 text-xs gap-1"
                  title="Thêm một dòng thông số mới"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm thông số
                </Button>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {customSpecs.map((spec, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      placeholder="Tên thông số (VD: Tiêu chuẩn, Nhiệt lượng...)"
                      value={spec.key}
                      onChange={(e) => handleSpecChange(idx, 'key', e.target.value)}
                      className="text-xs h-8 flex-1"
                    />
                    <Input
                      placeholder="Giá trị (VD: ISO 9001, 7200 kcal/kg...)"
                      value={spec.value}
                      onChange={(e) => handleSpecChange(idx, 'value', e.target.value)}
                      className="text-xs h-8 flex-1"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveSpec(idx)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                      title="Xóa dòng thông số này"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
