import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Scale,
  Navigation,
  FileCheck,
  RefreshCw,
  AlertCircle,
  Flame,
} from 'lucide-react'
import {
  getShipmentByToken,
  getShipmentEvents,
  type ShipmentEvent,
} from '@/api/shipments'

const MILESTONES = [
  {
    key: 'pending',
    label: 'Tiếp nhận đơn',
    desc: 'Đã phân bổ xe & tài xế',
    icon: Clock,
  },
  {
    key: 'loading',
    label: 'Bốc dỡ tại kho',
    desc: 'Xếp than & cân xe',
    icon: Scale,
  },
  {
    key: 'in_transit',
    label: 'Đang vận chuyển',
    desc: 'Xe đang trên đường đến',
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
    desc: 'Đã nghiệm thu đủ hàng',
    icon: CheckCircle2,
  },
]

export function PublicTrackingPage() {
  const { token } = useParams<{ token: string }>()
  const [shipment, setShipment] = useState<any>(null)
  const [events, setEvents] = useState<ShipmentEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadData = async (isManualRefresh = false) => {
    if (!token) {
      setError('Mã tra cứu vận đơn không hợp lệ.')
      setLoading(false)
      return
    }

    try {
      if (isManualRefresh) setRefreshing(true)
      else setLoading(true)

      const data: any = await getShipmentByToken(token)
      if (!data) {
        setError('Không tìm thấy chuyến xe tương ứng với mã tra cứu này.')
      } else {
        setShipment(data)
        const evs = await getShipmentEvents(data.id)
        setEvents(evs)
        setError(null)
      }
    } catch (err: any) {
      console.error('Error fetching public tracking shipment:', err)
      setError('Không thể tải thông tin hành trình. Vui lòng thử lại sau.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [token])

  const currentStatusIndex = MILESTONES.findIndex((m) => m.key === shipment?.status)
  const activeStep = currentStatusIndex === -1 ? 0 : currentStatusIndex

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'delivered':
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-xs py-1 px-3">
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            Đã Giao Thành Công
          </Badge>
        )
      case 'in_transit':
      case 'out_for_delivery':
        return (
          <Badge className="bg-purple-500/10 text-purple-600 border-purple-500/30 text-xs py-1 px-3 animate-pulse">
            <Truck className="h-3.5 w-3.5 mr-1" />
            Xe Đang Trên Đường Giao
          </Badge>
        )
      case 'loading':
        return (
          <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-xs py-1 px-3">
            <Scale className="h-3.5 w-3.5 mr-1" />
            Đang Bốc Than Lên Xe
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="text-xs py-1 px-3">
            <Clock className="h-3.5 w-3.5 mr-1" />
            Đã Tiếp Nhận Đơn Hàng
          </Badge>
        )
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
        <p className="text-sm font-semibold text-foreground">Đang tải hành trình chuyến xe than...</p>
        <p className="text-xs text-muted-foreground mt-1">Hệ thống CTS ERP Live Tracking</p>
      </div>
    )
  }

  if (error || !shipment) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
        <Card className="max-w-md w-full border-border/80 shadow-md">
          <CardContent className="p-8 text-center space-y-4">
            <div className="h-16 w-16 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
              <AlertCircle className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Không Tìm Thấy Vận Đơn</h2>
              <p className="text-xs text-muted-foreground mt-1">{error || 'Mã vận đơn không tồn tại hoặc đã hết hạn.'}</p>
            </div>
            <Button
              onClick={() => loadData(true)}
              variant="outline"
              className="w-full gap-2 cursor-pointer text-xs"
            >
              <RefreshCw className="h-4 w-4" />
              Thử Lại
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const weightKg = Number(shipment.total_weight_kg || 0)
  const weightTons = (weightKg / 1000).toFixed(2)

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-16">
      {/* Brand Header */}
      <header className="bg-card border-b border-border sticky top-0 z-30 shadow-xs">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-black text-sm shadow-xs">
              <Flame className="h-4 w-4" />
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight text-foreground block leading-tight">
                CTS ERP TRACKING
              </span>
              <span className="text-[10px] text-muted-foreground">Theo Dõi Vận Chuyển Thời Gian Thực</span>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="h-8 text-xs gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* Status Card */}
        <Card className="border-border/80 shadow-xs overflow-hidden">
          <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-5 border-b border-border/60">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono font-bold text-muted-foreground uppercase tracking-wider block">
                  Mã Vận Chuyển: {shipment.shipment_number}
                </span>
                <h1 className="text-lg font-bold text-foreground mt-0.5">
                  Đơn Hàng Giao Than Cho {shipment.order?.customer?.name || 'Quý Khách'}
                </h1>
              </div>
              <div>{getStatusBadge(shipment.status)}</div>
            </div>
          </div>

          <CardContent className="p-5 space-y-6">
            {/* Visual Stepper */}
            <div className="space-y-2">
              <div className="grid grid-cols-5 gap-1 relative">
                {/* Connecting Line */}
                <div className="absolute top-4 left-4 right-4 h-1 bg-muted -z-0">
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
                        className={`h-8 w-8 sm:h-9 sm:w-9 rounded-full flex items-center justify-center transition-all ${
                          isCurrent
                            ? 'bg-primary text-primary-foreground ring-4 ring-primary/20 scale-110 shadow-sm'
                            : isPassed
                            ? 'bg-emerald-500 text-white'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {isPassed ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                      </div>
                      <p
                        className={`text-[11px] mt-2 font-semibold leading-tight line-clamp-1 ${
                          isCurrent ? 'text-primary' : isPassed ? 'text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {step.label}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Quick Status Message */}
            <div className="p-3 rounded-lg bg-muted/40 border border-border/80 flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/10 text-primary shrink-0">
                <Truck className="h-4 w-4" />
              </div>
              <p className="text-xs text-foreground font-medium">
                {shipment.status === 'pending' && 'Đơn hàng đã được bãi kho tiếp nhận, đang điều xe và tài xế.'}
                {shipment.status === 'loading' && 'Đang xếp than lên xe tải và cân tải trọng trước khi xuất bãi.'}
                {shipment.status === 'in_transit' && 'Xe chở than đang trên đường di chuyển đến điểm giao của bạn.'}
                {shipment.status === 'out_for_delivery' && 'Tài xế đã đến trước cửa quán/kho, đang bắt đầu hạ than.'}
                {shipment.status === 'delivered' && 'Hàng đã được giao đủ, nghiệm thu và hoàn tất bàn giao.'}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Driver & Vehicle Card */}
        <Card className="border-border/80 shadow-xs">
          <CardContent className="p-4 sm:p-5 space-y-3">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Thông Tin Tài Xế & Phương Tiện
            </span>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                  {shipment.driver_name ? shipment.driver_name.charAt(0) : 'TX'}
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">{shipment.driver_name || 'Đang phân công'}</p>
                  <p className="text-xs text-muted-foreground">
                    {shipment.vehicle_type || 'Xe tải'} • Biển số:{' '}
                    <span className="font-mono font-bold text-foreground">{shipment.license_plate || '—'}</span>
                  </p>
                </div>
              </div>

              {shipment.driver_phone && (
                <a
                  href={`tel:${shipment.driver_phone}`}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Gọi Điện
                </a>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Cargo & Destination Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Cargo */}
          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4 space-y-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Scale className="h-3.5 w-3.5 text-amber-500" />
                Khối Lượng Hàng Chở
              </span>
              <div className="text-xl font-bold text-foreground">
                {weightTons} <span className="text-xs font-normal text-muted-foreground">Tấn</span>
              </div>
              <p className="text-xs text-muted-foreground">
                ≈ {weightKg.toLocaleString('vi-VN')} kg than chất đốt
              </p>
            </CardContent>
          </Card>

          {/* Destination */}
          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-4 space-y-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-rose-500" />
                Địa Điểm Giao
              </span>
              <p className="text-xs font-medium text-foreground line-clamp-2">
                {shipment.delivery_address || 'Địa chỉ đang cập nhật'}
              </p>
              {shipment.delivery_maps_url && (
                <a
                  href={shipment.delivery_maps_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-primary font-semibold hover:underline pt-0.5"
                >
                  <Navigation className="h-3 w-3" />
                  Xem bản đồ vị trí
                </a>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Proof of Delivery if Available */}
        {(shipment.proof_of_delivery_image || shipment.signature_url) && (
          <Card className="border-emerald-500/30 bg-emerald-500/5 shadow-xs">
            <CardContent className="p-5 space-y-3">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <FileCheck className="h-4 w-4" />
                Biên Bản Nghiệm Thu & Chữ Ký Xác Nhận
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {shipment.proof_of_delivery_image && (
                  <div>
                    <span className="text-[10px] text-muted-foreground font-medium block mb-1">
                      Ảnh Bãi Than Đã Hạ Tại Quán:
                    </span>
                    <img
                      src={shipment.proof_of_delivery_image}
                      alt="Ảnh bãi than"
                      className="h-32 w-full object-cover rounded-lg border border-border"
                    />
                  </div>
                )}

                {shipment.signature_url && (
                  <div>
                    <span className="text-[10px] text-muted-foreground font-medium block mb-1">
                      Chữ Ký Nhận Hàng Của Khách:
                    </span>
                    <div className="h-32 w-full flex items-center justify-center rounded-lg border border-border bg-white dark:bg-slate-900 p-2">
                      <img
                        src={shipment.signature_url}
                        alt="Chữ ký"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Detailed Timeline Events */}
        {events.length > 0 && (
          <Card className="border-border/80 shadow-xs">
            <CardContent className="p-5 space-y-4">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Nhật Ký Hành Trình Chi Tiết
              </span>

              <div className="relative pl-5 space-y-3.5 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {events.map((ev) => (
                  <div key={ev.id} className="relative">
                    <div className="absolute -left-5 top-1 h-2 w-2 rounded-full bg-primary ring-4 ring-background" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground">{ev.title}</span>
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
                        <p className="text-[11px] text-muted-foreground mt-0.5">{ev.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Footer Notice */}
      <footer className="text-center text-[11px] text-muted-foreground pt-4">
        <p>Hệ thống Điều Phối & Quản Lý Doanh Nghiệp Than CTS ERP</p>
        <p className="text-[10px] text-muted-foreground/80 mt-0.5">Dữ liệu được cập nhật tự động theo thời gian thực</p>
      </footer>
    </div>
  )
}
