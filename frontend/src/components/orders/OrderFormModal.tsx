import { useState, useEffect } from 'react'
import {
  ShoppingCart,
  Trash2,
  Truck,
  Scale,
  AlertTriangle,
  Building2,
  Clock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/hooks/useToast'
import { getCustomers, getCustomerDebtSummary, type CustomerDebtSummary } from '@/api/customers'
import { getProducts } from '@/api/products'
import { createOrder } from '@/api/orders'
import { VEHICLE_TYPE_OPTIONS } from '@/lib/constants'
import type { Database } from '@/types/database.types'

type Customer = Database['public']['Tables']['customers']['Row']
type Product = Database['public']['Tables']['products']['Row']

interface SelectedItem {
  product_id: string
  product?: Product
  quantity: number
  unit_price: number
  weight_kg_each: number
  line_total: number
}

interface OrderFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  initialCustomerId?: string
}

export function OrderFormModal({ isOpen, onClose, onSuccess, initialCustomerId }: OrderFormModalProps) {
  const { toast } = useToast()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Order state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('')
  const [debtSummary, setDebtSummary] = useState<CustomerDebtSummary | null>(null)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [deliveryMapsUrl, setDeliveryMapsUrl] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [curfewNotes, setCurfewNotes] = useState('')
  const [notes, setNotes] = useState('')
  const [orderDate, setOrderDate] = useState(new Date().toISOString().slice(0, 10))
  const [selectedVehicle, setSelectedVehicle] = useState('Xe tải nhẹ 1.5 Tấn')

  // Items
  const [items, setItems] = useState<SelectedItem[]>([])

  useEffect(() => {
    if (!isOpen) return

    async function loadData() {
      try {
        setLoading(true)
        const [custRes, prodRes] = await Promise.all([
          getCustomers(),
          getProducts(),
        ])
        setCustomers(custRes || [])
        setProducts((prodRes || []).filter((p) => p.is_active))
      } catch (err: unknown) {
        console.error(err)
        toast.error('Không thể tải danh sách khách hàng hoặc sản phẩm.')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [isOpen])

  const fetchCustomerDebt = async (custId: string) => {
    if (!custId) {
      setDebtSummary(null)
      return
    }
    try {
      const summary = await getCustomerDebtSummary(custId)
      setDebtSummary(summary)
    } catch (err) {
      console.warn('Could not load customer debt:', err)
      setDebtSummary(null)
    }
  }

  // Reset or initialize form when opened
  useEffect(() => {
    if (isOpen) {
      const targetCustomerId = initialCustomerId || ''
      setSelectedCustomerId(targetCustomerId)
      setNotes('')
      setOrderDate(new Date().toISOString().slice(0, 10))
      setSelectedVehicle('Xe tải nhẹ 1.5 Tấn')
      setItems([])

      if (targetCustomerId) {
        fetchCustomerDebt(targetCustomerId)
      } else {
        setDebtSummary(null)
      }

      if (targetCustomerId && customers.length > 0) {
        const cust = customers.find((c) => c.id === targetCustomerId)
        if (cust) {
          setDeliveryAddress(cust.address || '')
          setDeliveryMapsUrl(cust.google_maps_url || '')
          setContactPhone(cust.phone || '')
          setCurfewNotes(cust.delivery_notes || '')
          return
        }
      }

      if (!targetCustomerId) {
        setDeliveryAddress('')
        setDeliveryMapsUrl('')
        setContactPhone('')
        setCurfewNotes('')
      }
    }
  }, [isOpen, initialCustomerId, customers])

  const handleCustomerChange = (customerId: string) => {
    setSelectedCustomerId(customerId)
    fetchCustomerDebt(customerId)
    const cust = customers.find((c) => c.id === customerId)
    if (cust) {
      setDeliveryAddress(cust.address || '')
      setDeliveryMapsUrl(cust.google_maps_url || '')
      setContactPhone(cust.phone || '')
      setCurfewNotes(cust.delivery_notes || '')
    } else {
      setDeliveryAddress('')
      setDeliveryMapsUrl('')
      setContactPhone('')
      setCurfewNotes('')
    }
  }

  const handleAddItem = (productId: string) => {
    const product = products.find((p) => p.id === productId)
    if (!product) return

    const existingIndex = items.findIndex((i) => i.product_id === productId)
    if (existingIndex >= 0) {
      const updated = [...items]
      const cur = updated[existingIndex]
      const newQty = cur.quantity + 1
      updated[existingIndex] = {
        ...cur,
        quantity: newQty,
        line_total: newQty * cur.unit_price,
      }
      setItems(updated)
    } else {
      setItems([
        ...items,
        {
          product_id: product.id,
          product,
          quantity: 1,
          unit_price: product.price,
          weight_kg_each: product.weight_kg || 1,
          line_total: product.price,
        },
      ])
    }
  }

  const handleUpdateItem = (index: number, quantity: number, unit_price: number) => {
    const updated = [...items]
    const cur = updated[index]
    const qty = Math.max(1, quantity)
    updated[index] = {
      ...cur,
      quantity: qty,
      unit_price,
      line_total: qty * unit_price,
    }
    setItems(updated)
  }

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const totalAmount = items.reduce((acc, cur) => acc + cur.line_total, 0)
  const totalWeightKg = items.reduce(
    (acc, cur) => acc + cur.quantity * cur.weight_kg_each,
    0
  )
  const totalTonnage = (totalWeightKg / 1000).toFixed(2)

  const totalWithDebt = (debtSummary?.totalDebt || 0) + totalAmount
  const isCreditExceeded = (debtSummary?.creditLimit || 0) > 0 && totalWithDebt > (debtSummary?.creditLimit || 0)
  const excessAmount = Math.max(0, totalWithDebt - (debtSummary?.creditLimit || 0))

  // Auto suggest vehicle when weight changes
  useEffect(() => {
    if (totalWeightKg <= 100) {
      setSelectedVehicle('Xe máy chở hàng')
    } else if (totalWeightKg <= 500) {
      setSelectedVehicle('Xe ba gác / Xe lôi')
    } else if (totalWeightKg <= 1500) {
      setSelectedVehicle('Xe tải nhẹ 1.5 Tấn')
    } else if (totalWeightKg <= 3500) {
      setSelectedVehicle('Xe tải trung 3.5 Tấn')
    } else {
      setSelectedVehicle('Xe tải nặng 5 Tấn')
    }
  }, [totalWeightKg])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCustomerId) {
      toast.error('Vui lòng chọn khách hàng / đối tác!')
      return
    }
    if (items.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 mặt hàng để xuất đơn!')
      return
    }

    try {
      setSubmitting(true)

      // Gộp ghi chú dặn dò bốc xếp và lưu ý giờ cấm tải an toàn
      const finalNotes = [
        notes?.trim(),
        curfewNotes?.trim() ? `[Lưu ý giờ cấm tải: ${curfewNotes.trim()}]` : null,
      ]
        .filter(Boolean)
        .join(' - ') || null

      await createOrder(
        {
          customer_id: selectedCustomerId,
          status: 'draft',
          order_date: orderDate,
          total_amount: totalAmount,
          total_weight_kg: totalWeightKg,
          suggested_vehicle_type: selectedVehicle,
          delivery_address: deliveryAddress || null,
          delivery_maps_url: deliveryMapsUrl || null,
          contact_phone: contactPhone || null,
          notes: finalNotes,
        },
        items.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
          unit_price: it.unit_price,
          weight_kg_each: it.weight_kg_each,
          total_weight_kg: it.quantity * it.weight_kg_each,
          line_total: it.line_total,
        }))
      )

      toast.success('Lập đơn bán hàng thành công!')
      onSuccess()
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể tạo đơn hàng.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="5xl"
      icon={<ShoppingCart className="h-5 w-5" />}
      title="Lập Đơn Bán Hàng & Đo Lường Tải Trọng"
      description="Chọn đối tác, thêm các dòng sản phẩm, tự động cộng dồn tải trọng vận chuyển và đề xuất phương tiện"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={submitting}
            title="Đóng hộp thoại mà không lưu"
          >
            Hủy bỏ
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || items.length === 0 || !selectedCustomerId}
            className="gap-2 shadow-sm font-semibold"
            title="Tạo đơn hàng xuất bán và cập nhật vào hệ thống"
          >
            {submitting ? 'Đang tạo đơn...' : 'Tạo Đơn Hàng & Duyệt Kho'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols): Customer & Products */}
          <div className="lg:col-span-2 space-y-5">
            {/* Customer Box */}
            <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Building2 className="h-4 w-4 text-primary" />
                <span>Khách hàng & Điểm giao nhận</span>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="orderCustSelect" className="text-xs">
                    Đối tác nhận hàng *
                  </Label>
                  <Select
                    id="orderCustSelect"
                    value={selectedCustomerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    disabled={loading}
                  >
                    <option value="">-- Chọn khách hàng / đối tác --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.business_type ? `(${c.business_type})` : ''} - {c.phone || 'Chưa SĐT'}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="orderFormDate" className="text-xs">
                    Ngày xuất bán
                  </Label>
                  <Input
                    id="orderFormDate"
                    type="date"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="text-xs h-9"
                  />
                </div>
              </div>

              {selectedCustomerId && debtSummary && (debtSummary.creditLimit > 0 || debtSummary.totalDebt > 0) && (
                <div className={`p-2.5 rounded-lg text-xs border flex items-start gap-2.5 ${
                  isCreditExceeded 
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200' 
                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-900 dark:text-emerald-200'
                }`}>
                  <AlertTriangle className={`h-4 w-4 mt-0.5 flex-shrink-0 ${isCreditExceeded ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
                  <div className="space-y-1 w-full">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-xs">
                        {isCreditExceeded ? '⚠️ Cảnh báo vượt hạn mức tín dụng' : 'Hạn mức tín dụng & Dư nợ'}
                      </span>
                      {debtSummary.creditLimit > 0 && (
                        <span className="text-[11px] font-mono">
                          Hạn mức: <strong>{debtSummary.creditLimit.toLocaleString('vi-VN')} đ</strong>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>Dư nợ hiện tại: <strong className="text-foreground">{debtSummary.totalDebt.toLocaleString('vi-VN')} đ</strong></span>
                      {debtSummary.creditLimit > 0 && (
                        <span>Khả dụng: <strong className={isCreditExceeded ? 'text-amber-600 font-semibold' : 'text-emerald-600 font-semibold'}>{Math.max(0, debtSummary.remainingCredit).toLocaleString('vi-VN')} đ</strong></span>
                      )}
                    </div>
                    {isCreditExceeded && (
                      <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 pt-1 border-t border-amber-500/20">
                        Đơn hàng mới ({totalAmount.toLocaleString('vi-VN')} đ) cộng dồn nợ làm vượt hạn mức <strong>{excessAmount.toLocaleString('vi-VN')} đ</strong>.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {selectedCustomerId && (
                <div className="space-y-2 pt-1 border-t text-xs">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Địa chỉ giao hàng</Label>
                      <Input
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Địa chỉ giao hàng..."
                        className="text-xs h-8"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">SĐT người nhận tại kho</Label>
                      <Input
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="Số điện thoại..."
                        className="text-xs h-8 font-mono"
                      />
                    </div>
                  </div>

                  {curfewNotes && (
                    <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px]">
                      <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>Lưu ý giờ cấm tải / giao hàng: {curfewNotes}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Products Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Scale className="h-4 w-4 text-primary" />
                  <span>Danh sách sản phẩm xuất kho</span>
                </div>

                {/* Add product dropdown */}
                <select
                  className="rounded-md border border-input bg-background px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary max-w-[240px]"
                  onChange={(e) => {
                    if (e.target.value) {
                      handleAddItem(e.target.value)
                      e.target.value = ''
                    }
                  }}
                  defaultValue=""
                  title="Chọn một mặt hàng từ kho để thêm vào đơn"
                >
                  <option value="" disabled>+ Thêm sản phẩm vào đơn</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} [Tồn: {p.stock_quantity ?? 0} {p.unit}] ({p.unit} -{' '}
                      {p.weight_kg >= 1000
                        ? `${(p.weight_kg / 1000).toFixed(p.weight_kg % 1000 === 0 ? 0 : 2)} tấn`
                        : `${p.weight_kg}kg`}
                      )
                    </option>
                  ))}
                </select>
              </div>

              {items.length === 0 ? (
                <div className="py-8 text-center border rounded-xl border-dashed bg-muted/20">
                  <ShoppingCart className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-muted-foreground">
                    Chưa có mặt hàng nào được thêm vào đơn
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Sử dụng danh sách xổ xuống ở góc phải để thêm mặt hàng
                  </p>
                </div>
              ) : (
                <div className="divide-y rounded-xl border overflow-hidden">
                  {items.map((item, idx) => (
                    <div
                      key={item.product_id}
                      className="p-3 bg-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex-1 min-w-[160px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-foreground">{item.product?.name}</p>
                          {item.product && item.quantity > (item.product.stock_quantity ?? 0) && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                              <AlertTriangle className="h-3 w-3" />
                              Vượt tồn khả dụng ({item.product.stock_quantity ?? 0} {item.product.unit})
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                          {item.product?.sku} • {item.product?.unit} (
                          {item.weight_kg_each >= 1000
                            ? `${(item.weight_kg_each / 1000).toFixed(item.weight_kg_each % 1000 === 0 ? 0 : 2)} tấn`
                            : `${item.weight_kg_each} kg`}
                          ) • <span className="text-foreground/80 font-medium">Tồn khả dụng: {item.product?.stock_quantity ?? 0} {item.product?.unit}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-16">
                          <Label className="text-[10px] text-muted-foreground">SL</Label>
                          <Input
                            type="number"
                            min="1"
                            className="h-7 text-xs font-bold text-center"
                            value={item.quantity}
                            onChange={(e) =>
                              handleUpdateItem(idx, parseInt(e.target.value) || 1, item.unit_price)
                            }
                          />
                        </div>

                        <div className="w-24 text-right">
                          <Label className="text-[10px] text-muted-foreground">Đơn giá</Label>
                          <p className="font-medium pt-1">{item.unit_price.toLocaleString('vi-VN')} đ</p>
                        </div>

                        <div className="w-20 text-right">
                          <Label className="text-[10px] text-muted-foreground">Trọng lượng</Label>
                          <p className="font-bold pt-1 text-primary">
                            {(item.quantity * item.weight_kg_each).toLocaleString('vi-VN')} kg
                          </p>
                        </div>

                        <div className="w-24 text-right">
                          <Label className="text-[10px] text-muted-foreground">Thành tiền</Label>
                          <p className="font-bold pt-1">{item.line_total.toLocaleString('vi-VN')} đ</p>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveItem(idx)}
                          className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0 mt-3 sm:mt-0"
                          title="Xóa mặt hàng này khỏi đơn"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Order Notes */}
              <div className="space-y-1">
                <Label htmlFor="orderNotesInput" className="text-xs">
                  Ghi chú dặn dò bốc xếp & lái xe
                </Label>
                <Input
                  id="orderNotesInput"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi chú đóng gói hoặc hướng dẫn dỡ hàng..."
                  className="text-xs h-8"
                />
              </div>
            </div>
          </div>

          {/* Right Column (1 Col): Live Weight Calculation & Vehicle Selection */}
          <div className="space-y-4">
            <div className="p-4 rounded-xl border bg-gradient-to-b from-card to-muted/20 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <Truck className="h-4 w-4 text-primary" />
                <span>Tải trọng & Phương tiện</span>
              </div>

              {/* Weight KPI */}
              <div className="p-3.5 rounded-xl border bg-card text-center space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">
                  Tổng tải trọng lô hàng
                </p>
                <div className="text-2xl font-black text-foreground">
                  {totalWeightKg.toLocaleString('vi-VN')}{' '}
                  <span className="text-xs font-normal text-muted-foreground">kg</span>
                </div>
                <p className="text-xs font-bold text-primary">
                  ≈ {totalTonnage} Tấn Hàng
                </p>
              </div>

              {/* Vehicle Dropdown */}
              <div className="space-y-1.5">
                <Label htmlFor="vehicleSelect" className="text-xs font-semibold">
                  Phương tiện chuyên chở đề xuất
                </Label>
                <Select
                  id="vehicleSelect"
                  value={selectedVehicle}
                  onChange={(e) => setSelectedVehicle(e.target.value)}
                  title="Chọn loại xe vận chuyển phù hợp với khối lượng đơn hàng"
                >
                  {VEHICLE_TYPE_OPTIONS.map((v) => (
                    <option key={v.value} value={v.value}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Order Summary */}
              <div className="pt-3 border-t space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Số mặt hàng:</span>
                  <span className="font-semibold text-foreground">{items.length} loại</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Tổng số lượng:</span>
                  <span className="font-semibold text-foreground">
                    {items.reduce((acc, c) => acc + c.quantity, 0)} kiện
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-2 border-t text-foreground">
                  <span>Tổng tiền:</span>
                  <span className="text-base text-primary">
                    {totalAmount.toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  )
}
