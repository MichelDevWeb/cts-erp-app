import { useState, useEffect } from 'react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { VEHICLE_TYPE_OPTIONS } from '@/lib/constants'
import { createShipment } from '@/api/shipments'
import { getOrders } from '@/api/orders'
import {
  Truck,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Scale,
  ShieldAlert,
} from 'lucide-react'

interface ShipmentFormModalProps {
  open?: boolean
  isOpen?: boolean
  onClose: () => void
  onSuccess: () => void
  initialOrderId?: string
}

export function ShipmentFormModal({
  open,
  isOpen,
  onClose,
  onSuccess,
  initialOrderId,
}: ShipmentFormModalProps) {
  const modalOpen = open ?? isOpen ?? false
  const [orders, setOrders] = useState<any[]>([])
  const [selectedOrderId, setSelectedOrderId] = useState('')
  const [driverName, setDriverName] = useState('')
  const [driverPhone, setDriverPhone] = useState('')
  const [licensePlate, setLicensePlate] = useState('')
  const [vehicleType, setVehicleType] = useState('Xe tải nhẹ 2.5 Tấn')
  const [totalWeightKg, setTotalWeightKg] = useState(0)
  const [weightUnit, setWeightUnit] = useState<'kg' | 'tan'>('kg')
  const [weightInputVal, setWeightInputVal] = useState<number>(0)
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [deliveryMapsUrl, setDeliveryMapsUrl] = useState('')
  const [status, setStatus] = useState('pending')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const applyOrderData = (order: any) => {
    setSelectedOrderId(order.id)
    const addr = order.delivery_address || order.customer?.shipping_address || order.customer?.address || ''
    if (addr) setDeliveryAddress(addr)

    const mapsUrl = order.delivery_maps_url || order.customer?.google_maps_url || order.customer?.map_url || ''
    if (mapsUrl) setDeliveryMapsUrl(mapsUrl)

    if (order.total_weight_kg) {
      const kg = Number(order.total_weight_kg)
      if (kg >= 1000) {
        setWeightUnit('tan')
        setWeightInputVal(Number((kg / 1000).toFixed(2)))
      } else {
        setWeightUnit('kg')
        setWeightInputVal(kg)
      }
      setTotalWeightKg(kg)
      suggestVehicleForWeight(kg)
    }
  }

  useEffect(() => {
    if (open) {
      setError(null)
      loadOrders()
    }
  }, [open, initialOrderId])

  const loadOrders = async () => {
    try {
      const data = await getOrders()
      setOrders(data || [])
      if (initialOrderId) {
        const found = (data || []).find((o: any) => o.id === initialOrderId)
        if (found) {
          applyOrderData(found)
        }
      }
    } catch (err) {
      console.error('Failed to load orders for shipment:', err)
    }
  }

  // Update totalWeightKg when unit or input value changes
  const handleWeightInputChange = (val: number, unit: 'kg' | 'tan') => {
    setWeightInputVal(val)
    setWeightUnit(unit)
    const calculatedKg = unit === 'tan' ? Math.round(val * 1000) : val
    setTotalWeightKg(calculatedKg)

    // Tự động gợi ý loại xe phù hợp nếu người dùng chưa chọn xe tải nặng
    if (calculatedKg > 0) {
      suggestVehicleForWeight(calculatedKg)
    }
  }

  const suggestVehicleForWeight = (kg: number) => {
    if (kg <= 100) {
      setVehicleType('Xe máy chở hàng')
    } else if (kg <= 500) {
      setVehicleType('Xe ba gác / Xe lôi')
    } else if (kg <= 1500) {
      setVehicleType('Xe tải nhẹ 1.5 Tấn')
    } else if (kg <= 2500) {
      setVehicleType('Xe tải nhẹ 2.5 Tấn')
    } else if (kg <= 3500) {
      setVehicleType('Xe tải trung 3.5 Tấn')
    } else if (kg <= 5000) {
      setVehicleType('Xe tải nặng 5 Tấn')
    } else {
      setVehicleType('Xe ben bốc hàng')
    }
  }

  const handleOrderChange = (orderId: string) => {
    setSelectedOrderId(orderId)
    const order = orders.find((o) => o.id === orderId)
    if (order) {
      applyOrderData(order)
    }
  }

  // Selected vehicle specs
  const selectedVehicleObj = VEHICLE_TYPE_OPTIONS.find((v) => v.value === vehicleType)
  const isOverweight = selectedVehicleObj && selectedVehicleObj.maxKg < totalWeightKg

  // Check if current hour is in urban truck ban window (6h-9h or 16h-20h)
  const currentHour = new Date().getHours()
  const isRushHourBan = (currentHour >= 6 && currentHour < 9) || (currentHour >= 16 && currentHour < 20)
  const isTruckVehicle = vehicleType.includes('Xe tải') || vehicleType.includes('Xe ben')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const todayStr = new Date().toISOString().slice(2, 10).replace(/-/g, '')
      const shipmentNumber = `GH-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`

      await createShipment({
        order_id: (selectedOrderId || undefined) as any,
        shipment_number: shipmentNumber,
        driver_name: driverName || null,
        driver_phone: driverPhone || null,
        license_plate: licensePlate || null,
        vehicle_type: vehicleType,
        total_weight_kg: Number(totalWeightKg) || 0,
        delivery_address: deliveryAddress || null,
        delivery_maps_url: deliveryMapsUrl || null,
        status: status as any,
        notes: notes || null,
      })

      onSuccess()
      onClose()
    } catch (err: any) {
      console.error('Error creating shipment:', err)
      setError(err.message || 'Không thể tạo chuyến vận chuyển. Vui lòng kiểm tra lại thông tin.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={modalOpen}
      onClose={onClose}
      title="Khởi Tạo Chuyến Vận Chuyển Hàng Hóa"
      description="Điều phối phương tiện, gán tài xế, kiểm soát tải trọng xe và giám sát lộ trình Grab-style"
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Cảnh báo cấm tải cao điểm */}
        {isRushHourBan && isTruckVehicle && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold">Lưu ý Khung Giờ Cấm Tải Nội Đô (6h-9h & 16h-20h):</span>
              <p>
                Hiện tại là {new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}, 
                xe tải đang nằm trong khung giờ hạn chế lưu thông vào các tuyến phố trung tâm TP.HCM và Hà Nội. 
                Vui lòng thông báo tài xế chọn tuyến đường vành đai hoặc lùi giờ xuất bến.
              </p>
            </div>
          </div>
        )}

        {/* Cảnh báo quá tải phương tiện */}
        {isOverweight && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong>Cảnh báo quá tải:</strong> Tổng trọng lượng ({totalWeightKg.toLocaleString('vi-VN')} kg) vượt quá tải trọng cho phép của{' '}
              {selectedVehicleObj?.label} (Tối đa: {selectedVehicleObj?.maxKg.toLocaleString('vi-VN')} kg). Vui lòng chọn loại xe lớn hơn.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Order selection */}
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="orderSelect" className="text-xs font-semibold">
              Gán Đơn Hàng Cần Xuất Kho
            </Label>
            <Select
              id="orderSelect"
              value={selectedOrderId}
              onChange={(e) => handleOrderChange(e.target.value)}
              title="Chọn đơn bán hàng cần xuất kho và điều phối xe tải giao đến khách"
            >
              <option value="">-- Tạo chuyến xe giao tự do (Không gán đơn sẵn) --</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.order_number} — {o.customer?.name || 'Khách hàng'} (
                  {Number(o.total_weight_kg || 0) >= 1000
                    ? `${(Number(o.total_weight_kg || 0) / 1000).toFixed(2)} Tấn`
                    : `${Number(o.total_weight_kg || 0).toLocaleString('vi-VN')} kg`}
                  )
                </option>
              ))}
            </Select>
          </div>

          {/* Vehicle type */}
          <div className="space-y-1.5">
            <Label htmlFor="vehicleType" className="text-xs font-semibold">
              Loại Phương Tiện Vận Tải
            </Label>
            <Select
              id="vehicleType"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              title="Chọn quy cách phương tiện phù hợp với tải trọng mặt hàng"
            >
              {VEHICLE_TYPE_OPTIONS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>

          {/* License plate */}
          <div className="space-y-1.5">
            <Label htmlFor="licensePlate" className="text-xs font-semibold">
              Biển Số Xe Vận Chuyển
            </Label>
            <Input
              id="licensePlate"
              placeholder="VD: 29C-889.92, 51D-123.45"
              value={licensePlate}
              onChange={(e) => setLicensePlate(e.target.value)}
              title="Nhập biển số xe thực tế chở hàng để khách nhận và bảo vệ kho kiểm tra"
              className="h-9 font-mono"
            />
          </div>

          {/* Driver name */}
          <div className="space-y-1.5">
            <Label htmlFor="driverName" className="text-xs font-semibold">
              Họ Tên Tài Xế / Nhân Viên Giao Hàng
            </Label>
            <Input
              id="driverName"
              placeholder="VD: Nguyễn Văn Tài, Anh Hùng lái xe"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              title="Nhập tên tài xế phụ trách vận hành tuyến xe này"
              className="h-9"
            />
          </div>

          {/* Driver phone */}
          <div className="space-y-1.5">
            <Label htmlFor="driverPhone" className="text-xs font-semibold">
              Số Điện Thoại Tài Xế
            </Label>
            <Input
              id="driverPhone"
              placeholder="VD: 0987654321"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              title="Số điện thoại liên hệ trực tiếp với tài xế khi cần điều chuyển lộ trình"
              className="h-9 font-mono"
            />
          </div>

          {/* Total Cargo Weight with Dual Unit Toggle */}
          <div className="space-y-1.5">
            <div className="h-5 flex items-center justify-between">
              <Label htmlFor="totalWeight" className="text-xs font-semibold flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-amber-500" />
                Tổng Khối Lượng Hàng
              </Label>
              <span className="text-[11px] text-primary font-semibold font-mono">
                {weightUnit === 'tan'
                  ? `≈ ${totalWeightKg.toLocaleString('vi-VN')} kg`
                  : `≈ ${(totalWeightKg / 1000).toFixed(2)} Tấn`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Input
                id="totalWeight"
                type="number"
                min="0"
                step="any"
                value={weightInputVal || ''}
                onChange={(e) => handleWeightInputChange(Number(e.target.value), weightUnit)}
                placeholder="0"
                className="h-9 font-mono font-bold flex-1"
              />
              <div className="flex rounded-lg border border-input p-0.5 bg-muted/30 shrink-0 h-9">
                <button
                  type="button"
                  onClick={() => handleWeightInputChange(weightInputVal, 'kg')}
                  className={`px-3 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    weightUnit === 'kg'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  kg
                </button>
                <button
                  type="button"
                  onClick={() => handleWeightInputChange(weightInputVal, 'tan')}
                  className={`px-3 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    weightUnit === 'tan'
                      ? 'bg-background text-primary shadow-xs font-bold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Tấn
                </button>
              </div>
            </div>
          </div>

          {/* Initial status */}
          <div className="space-y-1.5">
            <div className="h-5 flex items-center">
              <Label htmlFor="shipmentStatus" className="text-xs font-semibold">
                Trạng Thái Xuất Bến
              </Label>
            </div>
            <Select
              id="shipmentStatus"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              title="Trạng thái xuất bãi hiện tại của chuyến xe"
            >
              <option value="pending">Chuẩn bị xuất kho (Pending)</option>
              <option value="loading">Đang bốc hàng lên xe (Loading)</option>
              <option value="in_transit">Đang vận chuyển trên đường (In Transit)</option>
              <option value="out_for_delivery">Đang giao tại điểm nhận (Out for delivery)</option>
              <option value="delivered">Đã giao thành công (Delivered)</option>
            </Select>
          </div>

          {/* Delivery address */}
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="deliveryAddress" className="text-xs font-semibold">
              Địa Chỉ Điểm Nhận Hàng (Quán ăn / Nhà máy)
            </Label>
            <Input
              id="deliveryAddress"
              placeholder="VD: 123 Đường Nguyễn Trãi, Thanh Xuân, Hà Nội"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              title="Địa chỉ chính xác địa điểm dỡ hàng của khách hàng"
              className="h-9"
            />
          </div>

          {/* Google Maps URL */}
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="mapsUrl" className="text-xs font-semibold">
              Đường Dẫn Vị Trí Google Maps (Dẫn đường cho tài xế)
            </Label>
            <Input
              id="mapsUrl"
              placeholder="VD: https://maps.app.goo.gl/..."
              value={deliveryMapsUrl}
              onChange={(e) => setDeliveryMapsUrl(e.target.value)}
              title="Link tọa độ Google Maps để tài xế bấm mở dẫn đường trực tiếp"
              className="h-9 font-mono text-xs"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="notes" className="text-xs font-semibold">
              Ghi Chú Vận Chuyển & Lưu Ý Cho Tài Xế
            </Label>
            <Input
              id="notes"
              placeholder="VD: Hẻm xe tải vào được, giao cửa sau bếp, gọi khách trước khi đến 15 phút..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              title="Các lưu ý đặc thù của cung đường hoặc yêu cầu từ khách hàng"
              className="h-9"
            />
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
            className="cursor-pointer"
          >
            Hủy Bỏ
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="gap-2 cursor-pointer font-semibold shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang Khởi Tạo...
              </>
            ) : (
              <>
                <Truck className="h-4 w-4" />
                Khởi Tạo Chuyến Xe
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
