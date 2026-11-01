import { useState, useEffect } from 'react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  User,
  Scale,
  Copy,
  Check,
  ShieldCheck,
  Loader2,
  Navigation,
  FileCheck,
} from 'lucide-react'
import {
  getShipmentEvents,
  updateShipmentStatus,
  type ShipmentEvent,
} from '@/api/shipments'

interface ShipmentTrackingModalProps {
  open: boolean
  onClose: () => void
  shipment: any
  onStatusUpdated?: () => void
  onOpenPoD?: () => void
}

const MILESTONES = [
  {
    key: 'pending',
    label: 'Tiếp nhận đơn',
    desc: 'Đã phân bổ tài xế & phương tiện',
    icon: Clock,
  },
  {
    key: 'loading',
    label: 'Bốc dỡ tại kho',
    desc: 'Cân tải trọng & xếp than lên xe',
    icon: Scale,
  },
  {
    key: 'in_transit',
    label: 'Đang vận chuyển',
    desc: 'Xe đang trên đường di chuyển',
    icon: Truck,
  },
  {
    key: 'out_for_delivery',
    label: 'Đến điểm giao',
    desc: 'Đang hạ than vào kho/bếp',
    icon: MapPin,
  },
  {
    key: 'delivered',
    label: 'Giao thành công',
    desc: 'Đã nghiệm thu & ký nhận',
    icon: CheckCircle2,
  },
]

export function ShipmentTrackingModal({
  open,
  onClose,
  shipment,
  onStatusUpdated,
  onOpenPoD,
}: ShipmentTrackingModalProps) {
  const [events, setEvents] = useState<ShipmentEvent[]>([])
  const [loadingEvents, setLoadingEvents] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (open && shipment?.id) {
      loadEvents()
    }
  }, [open, shipment?.id])

  const loadEvents = async () => {
    if (!shipment?.id) return
    try {
      setLoadingEvents(true)
      const data = await getShipmentEvents(shipment.id)
      setEvents(data)
    } catch (err) {
      console.error('Failed to load shipment events:', err)
    } finally {
      setLoadingEvents(false)
    }
  }

  const currentStatusIndex = MILESTONES.findIndex((m) => m.key === shipment?.status)
  const activeStep = currentStatusIndex === -1 ? 0 : currentStatusIndex

  const handleAdvanceStatus = async (nextStatus: string, title: string, desc?: string) => {
    if (!shipment?.id) return
    try {
      setUpdatingStatus(true)
      await updateShipmentStatus(shipment.id, nextStatus, {
        title,
        description: desc,
        location: shipment.delivery_address,
      })
      await loadEvents()
      onStatusUpdated?.()
    } catch (err) {
      console.error('Failed to advance shipment status:', err)
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleCopyTrackingLink = () => {
    if (!shipment?.public_tracking_token) return
    const url = `${window.location.origin}/track/${shipment.public_tracking_token}`
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!shipment) return null

  const weightKg = Number(shipment.total_weight_kg || 0)
  const weightTons = (weightKg / 1000).toFixed(2)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Hành Trình Giao Hàng — ${shipment.shipment_number || 'GH-CHUA-CAP'}`}
      description="Giám sát lộ trình 5 bước Grab-style, điều chuyển trạng thái và cấp quyền tra cứu cho khách hàng"
      maxWidth="3xl"
    >
      <div className="space-y-6">
        {/* Public Tracking Share Banner */}
        <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-primary flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" />
              Link Tra Cứu Công Khai Cho Quán Ăn / Khách Hàng
            </p>
            <p className="text-[11px] text-muted-foreground">
              Khách hàng mở link xem tiến độ xe than theo thời gian thực mà không cần đăng nhập ERP
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyTrackingLink}
            className="h-8 gap-1.5 text-xs font-medium cursor-pointer shrink-0 border-primary/30 text-primary hover:bg-primary/10"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-600">Đã Sao Chép!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Sao Chép Link Zalo/SMS
              </>
            )}
          </Button>
        </div>

        {/* 5-Step Visual Progress Stepper */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Tiến Trình Vận Chuyển Thời Gian Thực
          </p>

          <div className="grid grid-cols-5 gap-2 relative">
            {/* Connecting progress bar */}
            <div className="absolute top-5 left-6 right-6 h-1 bg-muted -z-0">
              <div
                className="h-full bg-primary transition-all duration-500 rounded-full"
                style={{
                  width: `${(activeStep / (MILESTONES.length - 1)) * 100}%`,
                }}
              />
            </div>

            {MILESTONES.map((step, idx) => {
              const Icon = step.icon
              const isPassed = idx < activeStep
              const isCurrent = idx === activeStep

              return (
                <div key={step.key} className="flex flex-col items-center text-center z-10">
                  <div
                    className={`h-10 w-10 rounded-full flex items-center justify-center transition-all shadow-sm ${
                      isCurrent
                        ? 'bg-primary text-primary-foreground ring-4 ring-primary/20 scale-110'
                        : isPassed
                        ? 'bg-emerald-500 text-white'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {isPassed ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                  </div>
                  <p
                    className={`text-xs mt-2 font-semibold ${
                      isCurrent ? 'text-primary' : isPassed ? 'text-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {step.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground hidden sm:block mt-0.5 leading-tight">
                    {step.desc}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Next Quick Action Step Button */}
        <div className="p-4 rounded-xl bg-muted/40 border border-border/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
              Bước Hành Động Tiếp Theo
            </span>
            <p className="text-sm font-semibold text-foreground">
              {shipment.status === 'pending' && 'Xe đã sẵn sàng: Bắt đầu bốc dỡ than lên xe'}
              {shipment.status === 'loading' && 'Đã bốc than xong: Xuất phát vận chuyển trên đường'}
              {shipment.status === 'in_transit' && 'Tài xế đã tới: Cập nhật xe đã đến điểm giao của khách'}
              {shipment.status === 'out_for_delivery' && 'Đang dỡ than: Chụp ảnh bãi than và ký nhận PoD'}
              {shipment.status === 'delivered' && 'Chuyến xe đã hoàn tất giao hàng & lưu biên bản thành công'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {shipment.status === 'pending' && (
              <Button
                size="sm"
                onClick={() =>
                  handleAdvanceStatus('loading', 'Bốc dỡ than lên xe', 'Thủ kho xác nhận cân xe và xếp than lên thùng xe.')
                }
                disabled={updatingStatus}
                className="gap-1.5 cursor-pointer font-semibold shadow-sm"
              >
                {updatingStatus ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scale className="h-4 w-4" />}
                Bắt Đầu Bốc Hàng
              </Button>
            )}

            {shipment.status === 'loading' && (
              <Button
                size="sm"
                onClick={() =>
                  handleAdvanceStatus('in_transit', 'Xe xuất phát vận chuyển', 'Tài xế bắt đầu lăn bánh trên tuyến đường giao hàng.')
                }
                disabled={updatingStatus}
                className="gap-1.5 cursor-pointer font-semibold shadow-sm"
              >
                {updatingStatus ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
                Bắt Đầu Vận Chuyển
              </Button>
            )}

            {shipment.status === 'in_transit' && (
              <Button
                size="sm"
                onClick={() =>
                  handleAdvanceStatus('out_for_delivery', 'Đã đến điểm giao', 'Xe chở than đã dừng trước cửa quán / kho khách.')
                }
                disabled={updatingStatus}
                className="gap-1.5 cursor-pointer font-semibold shadow-sm"
              >
                {updatingStatus ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
                Đã Đến Điểm Giao
              </Button>
            )}

            {shipment.status === 'out_for_delivery' && (
              <Button
                size="sm"
                onClick={onOpenPoD}
                className="gap-1.5 cursor-pointer font-semibold shadow-sm bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <FileCheck className="h-4 w-4" />
                Ký Nhận & Nghiệm Thu (PoD)
              </Button>
            )}

            {shipment.status === 'delivered' && (
              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs py-1.5 px-3">
                <Check className="h-3.5 w-3.5 mr-1" />
                Đã Hoàn Tất Giao Nhận
              </Badge>
            )}
          </div>
        </div>

        {/* Info Grid: Driver, Cargo, Destination */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* 1. Driver Card */}
          <div className="p-3.5 rounded-xl border border-border bg-card space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-primary" />
                Tài Xế
              </span>
              <span className="text-xs font-mono font-bold text-foreground bg-muted px-1.5 py-0.5 rounded">
                {shipment.license_plate || 'Chưa biển số'}
              </span>
            </div>
            <div>
              <p className="font-semibold text-sm text-foreground">{shipment.driver_name || 'Chưa gán tài xế'}</p>
              <p className="text-xs text-muted-foreground">{shipment.vehicle_type || 'Xe tải'}</p>
            </div>
            {shipment.driver_phone && (
              <a
                href={`tel:${shipment.driver_phone}`}
                className="inline-flex items-center gap-1.5 text-xs text-primary font-medium hover:underline pt-1"
              >
                <Phone className="h-3.5 w-3.5" />
                Gọi ngay: {shipment.driver_phone}
              </a>
            )}
          </div>

          {/* 2. Cargo & Weight Card */}
          <div className="p-3.5 rounded-xl border border-border bg-card space-y-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <Scale className="h-3.5 w-3.5 text-amber-500" />
              Tải Trọng Hàng Hóa
            </span>
            <div>
              <div className="text-xl font-bold text-foreground">
                {weightTons} <span className="text-xs font-normal text-muted-foreground">Tấn</span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                ≈ {weightKg.toLocaleString('vi-VN')} kg than
              </p>
            </div>
            {shipment.order?.order_number && (
              <p className="text-[11px] text-muted-foreground font-mono">
                Đơn hàng: {shipment.order.order_number}
              </p>
            )}
          </div>

          {/* 3. Destination Card */}
          <div className="p-3.5 rounded-xl border border-border bg-card space-y-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-rose-500" />
              Điểm Giao Hàng
            </span>
            <div>
              <p className="font-semibold text-xs text-foreground line-clamp-1">
                {shipment.order?.customer?.name || 'Khách hàng'}
              </p>
              <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                {shipment.delivery_address || 'Địa chỉ đang cập nhật'}
              </p>
            </div>
            {shipment.delivery_maps_url ? (
              <a
                href={shipment.delivery_maps_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary font-semibold hover:underline pt-1"
              >
                <Navigation className="h-3.5 w-3.5" />
                Mở Google Maps dẫn đường
              </a>
            ) : (
              <span className="text-[11px] text-muted-foreground italic">Chưa có link Maps</span>
            )}
          </div>
        </div>

        {/* Proof of Delivery Summary if Available */}
        {(shipment.proof_of_delivery_image || shipment.signature_url) && (
          <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 space-y-3">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <FileCheck className="h-4 w-4" />
              Hồ Sơ Nghiệm Thu Giao Hàng (Proof of Delivery)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {shipment.proof_of_delivery_image && (
                <div>
                  <span className="text-[10px] text-muted-foreground font-medium block mb-1">
                    Ảnh Chụp Bãi Than Đã Hạ:
                  </span>
                  <img
                    src={shipment.proof_of_delivery_image}
                    alt="Bãi than nghiệm thu"
                    className="h-28 w-full object-cover rounded-lg border border-border bg-muted/30"
                  />
                </div>
              )}
              {shipment.signature_url && (
                <div>
                  <span className="text-[10px] text-muted-foreground font-medium block mb-1">
                    Chữ Ký Người Nhận:
                  </span>
                  <div className="h-28 w-full flex items-center justify-center rounded-lg border border-border bg-white dark:bg-slate-900 p-2">
                    <img
                      src={shipment.signature_url}
                      alt="Chữ ký nhận hàng"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Timeline Events History */}
        <div className="space-y-3 pt-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Nhật Ký Hành Trình Vận Chuyển
          </p>

          {loadingEvents ? (
            <div className="py-6 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Đang tải nhật ký...
            </div>
          ) : events.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-3">Chưa có sự kiện nào được ghi nhận.</p>
          ) : (
            <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
              {events.map((ev) => (
                <div key={ev.id} className="relative group">
                  <div className="absolute -left-6 top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">{ev.title}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {new Date(ev.event_time).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </span>
                    </div>
                    {ev.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">{ev.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
