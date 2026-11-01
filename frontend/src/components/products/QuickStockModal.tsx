import { useState, useEffect } from 'react'
import {
  Package,
  Plus,
  Minus,
  Check,
  AlertCircle,
  Flame,
  ArrowRight,
} from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/useToast'
import { quickAdjustStock, type ProductWithCategory } from '@/api/products'

interface QuickStockModalProps {
  isOpen: boolean
  onClose: () => void
  product: ProductWithCategory | null
  onSuccess: () => void
}

export function QuickStockModal({
  isOpen,
  onClose,
  product,
  onSuccess,
}: QuickStockModalProps) {
  const { toast } = useToast()
  const [mode, setMode] = useState<'adjust' | 'set'>('adjust')
  const [adjustmentValue, setAdjustmentValue] = useState<number>(0)
  const [targetStockValue, setTargetStockValue] = useState<number>(0)
  const [reason, setReason] = useState('Nhập hàng từ xưởng/lò than')
  const [loading, setLoading] = useState(false)

  const currentStock = Number(product?.stock_quantity || 0)

  useEffect(() => {
    if (isOpen && product) {
      setMode('adjust')
      setAdjustmentValue(0)
      setTargetStockValue(currentStock)
      setReason('Nhập hàng từ xưởng/lò than')
    }
  }, [isOpen, product, currentStock])

  if (!product) return null

  const resultingStock =
    mode === 'adjust' ? Math.max(0, currentStock + adjustmentValue) : Math.max(0, targetStockValue)

  const handleApplyPreset = (delta: number) => {
    setMode('adjust')
    setAdjustmentValue((prev) => prev + delta)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setLoading(true)
      await quickAdjustStock(product.id, resultingStock)
      toast.success(
        `Đã cập nhật tồn kho "${product.name}": ${currentStock.toLocaleString('vi-VN')} ➔ ${resultingStock.toLocaleString('vi-VN')} ${product.unit}`
      )
      onSuccess()
      onClose()
    } catch (err: any) {
      toast.error(err.message || 'Không thể điều chỉnh tồn kho')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Điều Chỉnh Nhanh Tồn Kho Than"
      description={`Cập nhật số lượng kiểm kê hoặc nhập than vào kho bãi cho ${product.name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Product Quick Info Card */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-muted/50 border border-border/80">
          <div className="h-11 w-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Flame className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-sm text-foreground truncate">{product.name}</h4>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-xs text-primary font-bold">{product.sku}</span>
              <span className="text-xs text-muted-foreground">• Đơn vị tính: {product.unit}</span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[11px] text-muted-foreground block">Hiện tồn</span>
            <span className="text-base font-bold font-mono text-foreground">
              {currentStock.toLocaleString('vi-VN')} {product.unit}
            </span>
          </div>
        </div>

        {/* Adjustment Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-muted rounded-lg">
          <button
            type="button"
            onClick={() => setMode('adjust')}
            className={`py-1.5 text-xs font-semibold rounded-md transition-all ${
              mode === 'adjust'
                ? 'bg-background shadow-xs text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Tăng / Giảm (+ / -)
          </button>
          <button
            type="button"
            onClick={() => setMode('set')}
            className={`py-1.5 text-xs font-semibold rounded-md transition-all ${
              mode === 'set'
                ? 'bg-background shadow-xs text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Ghi đè số thực tế (Kiểm kho)
          </button>
        </div>

        {/* Input & Presets */}
        {mode === 'adjust' ? (
          <div className="space-y-3">
            <Label className="text-xs font-medium">Số lượng thay đổi ({product.unit})</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-10 w-10 shrink-0"
                onClick={() => setAdjustmentValue((v) => v - 50)}
                title="Giảm 50"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                type="number"
                step="any"
                value={adjustmentValue}
                onChange={(e) => setAdjustmentValue(Number(e.target.value))}
                className="text-center font-mono font-bold text-base h-10"
                placeholder="Nhập số lượng..."
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-10 w-10 shrink-0"
                onClick={() => setAdjustmentValue((v) => v + 50)}
                title="Tăng 50"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[11px] text-muted-foreground mr-1">Nhanh:</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 text-xs font-mono"
                onClick={() => handleApplyPreset(100)}
              >
                +100 {product.unit}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 text-xs font-mono"
                onClick={() => handleApplyPreset(500)}
              >
                +500 {product.unit}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 text-xs font-mono font-bold text-primary"
                onClick={() => handleApplyPreset(1000)}
              >
                +1 Tấn (1000)
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 text-xs font-mono text-destructive"
                onClick={() => handleApplyPreset(-50)}
              >
                -50 {product.unit}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground ml-auto"
                onClick={() => setAdjustmentValue(0)}
              >
                Đặt lại 0
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Label className="text-xs font-medium">Số lượng tồn kho thực tế mới ({product.unit})</Label>
            <Input
              type="number"
              step="any"
              min={0}
              value={targetStockValue}
              onChange={(e) => setTargetStockValue(Math.max(0, Number(e.target.value)))}
              className="font-mono font-bold text-base h-10"
              placeholder="Nhập số tồn kho kiểm kê..."
            />
          </div>
        )}

        {/* Reason Select */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Lý do điều chỉnh</Label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="Nhập hàng từ xưởng/lò than">Nhập hàng mới từ xưởng/lò than</option>
            <option value="Xuất hao hụt, gãy vụn, bay bụi">Hao hụt vận chuyển / gãy nát tự nhiên</option>
            <option value="Kiểm kê thực tế định kỳ kho bãi">Kiểm kê thực tế định kỳ kho bãi</option>
            <option value="Khách trả hàng về kho">Khách hàng hoàn trả than</option>
            <option value="Xuất than mẫu thử nghiệm cho quán">Xuất mẫu than thử nghiệm cho nhà hàng</option>
          </select>
        </div>

        {/* Stock Resulting Preview */}
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-center justify-between">
          <span className="text-xs font-medium text-foreground">Tồn kho sau khi lưu:</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground line-through">
              {currentStock.toLocaleString('vi-VN')}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-primary" />
            <span className="font-mono font-bold text-sm text-primary">
              {resultingStock.toLocaleString('vi-VN')} {product.unit}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading}>
            Hủy
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={loading || (mode === 'adjust' && adjustmentValue === 0 && resultingStock === currentStock)}
            className="gap-1.5 font-semibold"
          >
            <Check className="h-4 w-4" />
            {loading ? 'Đang lưu...' : 'Xác Nhận Cập Nhật'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
