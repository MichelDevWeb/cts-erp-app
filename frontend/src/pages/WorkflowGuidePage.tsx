import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Flame,
  Users,
  ShoppingCart,
  FileText,
  Truck,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Clock,
  Sparkles,
  MapPin,
  FileCheck,
  ShieldCheck,
  Layers,
  ArrowUpRight,
} from 'lucide-react'
import {
  PageContainer,
  PageHeader,
} from '@/components/layout/page'

export function WorkflowGuidePage() {
  const navigate = useNavigate()

  const steps = [
    {
      step: '01',
      title: 'Khởi tạo Mặt Hàng & Phân Loại Than',
      desc: 'Thiết lập danh mục than (Than nướng BBQ không khói, than ép mùn cưa, than gáo dừa, than đá lò hơi), hỗ trợ đơn vị tính chuẩn và quy đổi trọng lượng kép linh hoạt giữa kg và Tấn (1 Tấn = 1.000 kg).',
      icon: Flame,
      color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
      actionText: 'Quản lý Mặt Hàng',
      actionPath: '/products',
      checklist: [
        'Hỗ trợ đơn vị kép kg / Tấn với live preview quy đổi tự động',
        'SKU định danh theo chuẩn (VD: TC-MC-A1 cho Than Mùn Cưa)',
        'Quy cách bao bì: Bao 10kg, 25kg, 50kg, Thùng carton, Tấn công nghiệp',
        'Nhập giá bán & giá vốn định dạng tiền tệ phân cách hàng nghìn (1.000.000 đ)',
      ],
    },
    {
      step: '02',
      title: 'Khai Báo Quán Nướng, Nhà Máy & Điểm Giao',
      desc: 'Quản lý danh bạ quán nướng BBQ, nhà hàng lẩu nướng, lò quay và nhà máy có lò hơi; lưu trữ vị trí Google Maps và theo dõi bản đồ giao hàng trực quan.',
      icon: Users,
      color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30',
      actionText: 'Danh Bạ Khách Hàng',
      actionPath: '/customers',
      checklist: [
        'Lưu liên kết Google Maps để tài xế 1-chạm mở điều hướng trên điện thoại',
        'Bản đồ vệ tinh các điểm nhận hàng (/delivery-map) có bộ lọc phân loại',
        'Ghi chú mặt bằng quán, vị trí cửa hạ than sau bếp, đường xe vào được',
        'Lưu trữ Mã số thuế doanh nghiệp phục vụ xuất hóa đơn điện tử',
      ],
    },
    {
      step: '03',
      title: 'Lập Đơn Bán & Tính Tải Trọng Kho Bãi',
      desc: 'Tạo đơn bán hàng nhanh chóng dạng Modal trực tiếp trên trang đơn hàng, hệ thống tự động cộng dồn tổng khối lượng (kg / Tấn) và gợi ý phương tiện vận chuyển.',
      icon: ShoppingCart,
      color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30',
      actionText: 'Quản Lý & Lập Đơn Hàng',
      actionPath: '/orders',
      checklist: [
        'Thao tác Modal-First ngay trên danh sách đơn, không chuyển hướng trang',
        'Tự động cộng dồn tổng khối lượng đơn hàng và hiển thị đồng thời kg / Tấn',
        'Gợi ý phương tiện: Xe máy (<100kg), Ba gác (<500kg), Xe tải 1.5T - 8T, Xe ben',
        'Cảnh báo tồn kho tức thì trước khi xác nhận đơn bán hàng',
      ],
    },
    {
      step: '04',
      title: 'Lập Hóa Đơn Điện Tử 3 Bước (MISA / Viettel / VNPT)',
      desc: 'Quy trình phát hành hóa đơn điện tử 3 bước trực quan: Xác nhận MST & Khách hàng -> Kiểm tra chi tiết đơn hàng & Thuế VAT (8%/10%) -> Xem trước & Ký số phát hành.',
      icon: FileText,
      color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      actionText: 'Quản Lý Hóa Đơn',
      actionPath: '/invoices',
      checklist: [
        'Wizard 3 bước kiểm soát chặt chẽ thông tin pháp lý doanh nghiệp',
        'Áp dụng thuế suất GTGT chuẩn (8% hoặc 10%) cho từng mặt hàng than',
        'Tích hợp ký số điện tử Cloud HSM và tiếp nhận mã CQT tự động',
        'Hỗ trợ xem bản thể hiện PDF và gửi hóa đơn cho kế toán quán',
      ],
    },
    {
      step: '05',
      title: 'Điều Phối Xe & Live Tracking Grab-Style (Phase 3)',
      desc: 'Phân công xe tải, kiểm soát tải trọng, cảnh báo giờ cấm tải nội đô, giám sát tiến trình 5 mốc thời gian thực, chụp ảnh nghiệm thu bãi than (PoD), ký nhận số và cấp link tra cứu cho quán.',
      icon: Truck,
      color: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
      actionText: 'Điều Phối Giao Hàng',
      actionPath: '/shipments',
      checklist: [
        'Hỗ trợ 2 chế độ hiển thị: Bảng danh sách (Table View) & Bảng Kanban 4 cột',
        'Cảnh báo giờ cấm xe tải nội đô TP.HCM & Hà Nội (06:00-09:00 & 16:00-20:00)',
        'Màn hình Live Tracking 5 bước: Tiếp nhận -> Bốc kho -> Đang chở -> Đến nơi -> Hoàn tất',
        'Biên bản bàn giao PoD: Chụp ảnh bãi than đã hạ + Ký nhận cảm ứng bằng tay',
        'Link tra cứu công khai (/track/:token) gửi Zalo/SMS cho khách xem xe đang đến',
      ],
    },
  ]

  return (
    <PageContainer>
      {/* Page Header */}
      <PageHeader
        title="Quy Trình Tác Nghiệp Chuẩn (SOP)"
        subtitle="Chuỗi vận hành khép kín từ nhập kho, quản lý danh bạ khách hàng, lập đơn bán, xuất hóa đơn điện tử và điều phối giao than."
        badge={
          <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-xs gap-1 font-medium">
            <Sparkles className="h-3 w-3" /> Chuẩn SOP Logistics Than & Nhiên Liệu
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/delivery-map')}
              className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs"
              title="Xem bản đồ vệ tinh các điểm nhận hàng và chỉ đường trực tiếp"
            >
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              Bản Đồ Giao Hàng
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/shipments')}
              className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs"
              title="Xem bảng điều phối xe tải và theo dõi hành trình giao than Grab-style"
            >
              <Truck className="w-3.5 h-3.5 text-purple-600" />
              Điều Phối Vận Chuyển
            </Button>
            <Button
              size="sm"
              onClick={() => navigate('/orders')}
              className="h-8 text-xs gap-1.5 cursor-pointer font-semibold shadow-xs"
              title="Quản lý và lập đơn bán hàng mới qua biểu mẫu chuẩn"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Lập Đơn Bán Hàng
            </Button>
          </div>
        }
      />

      {/* Overview Banner - Micro Compact */}
      <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-gradient-to-r from-primary/10 via-background to-muted/30 p-3.5 sm:p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs uppercase tracking-wider text-primary">
                Quy Trình 5 Bước Vận Hành Cốt Lõi (End-to-End Pipeline)
              </span>
              <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                5 Giai đoạn
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Hệ thống ERP đồng bộ toàn vẹn dữ liệu từ lúc tiếp nhận đơn đến khi than được bốc dỡ an toàn, có ảnh chụp bãi than và chữ ký nghiệm thu điện tử (PoD).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/tenant-modules')}
              className="h-7 text-xs px-2.5 gap-1.5 text-primary hover:bg-primary/10 cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" />
              Cấu hình Widget Modules
              <ArrowUpRight className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

      {/* 5-Step Process Pipeline */}
      <div className="space-y-2.5">
        {steps.map((s) => {
          const Icon = s.icon
          return (
            <Card
              key={s.step}
              className="border-border/80 shadow-2xs hover:border-primary/40 hover:shadow-xs transition-all duration-200"
            >
              <CardContent className="p-3.5 sm:p-4">
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${s.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="font-mono text-[10px] py-0 px-1.5 font-bold">
                          BƯỚC {s.step}
                        </Badge>
                        <h3 className="text-xs sm:text-sm font-bold text-foreground">
                          {s.title}
                        </h3>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                        {s.desc}
                      </p>

                      {/* Checklist */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                        {s.checklist.map((item, i) => (
                          <div key={i} className="flex items-center gap-1.5 text-[11px] text-foreground/80">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                            <span className="truncate">{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 w-full lg:w-auto flex justify-end pt-1 lg:pt-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(s.actionPath)}
                      className="h-7 text-xs px-2.5 gap-1.5 w-full lg:w-auto cursor-pointer border-primary/30 text-primary hover:bg-primary/10 hover:text-primary font-medium"
                    >
                      {s.actionText}
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Practical Reference Guides */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        {/* Than Weight Conversion */}
        <Card className="border-border/80 shadow-2xs">
          <CardHeader className="p-3.5 pb-2">
            <CardTitle className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
              <Scale className="h-4 w-4 text-amber-500" />
              Bảng Quy Đổi Trọng Lượng & Đóng Gói
            </CardTitle>
            <CardDescription className="text-[11px]">
              Tiêu chuẩn đóng gói phổ biến trong phân phối than nướng & than công nghiệp
            </CardDescription>
          </CardHeader>
          <CardContent className="p-3.5 pt-0 space-y-1.5 text-xs">
            <div className="flex justify-between items-center p-2 rounded-md bg-muted/40 border border-border/60">
              <span className="font-medium text-foreground">1 Bao Than Mùn Cưa Ép BBQ</span>
              <Badge variant="outline" className="font-mono text-[10px] py-0 px-1.5">
                10 kg (± 0.2kg)
              </Badge>
            </div>
            <div className="flex justify-between items-center p-2 rounded-md bg-muted/40 border border-border/60">
              <span className="font-medium text-foreground">1 Bao Than Củi Đước / Than Cà Phê</span>
              <Badge variant="outline" className="font-mono text-[10px] py-0 px-1.5">
                25 kg (Bao PP dệt)
              </Badge>
            </div>
            <div className="flex justify-between items-center p-2 rounded-md bg-muted/40 border border-border/60">
              <span className="font-medium text-foreground">1 Thùng Than Gáo Dừa Nướng</span>
              <Badge variant="outline" className="font-mono text-[10px] py-0 px-1.5">
                12 kg (Carton 5 lớp)
              </Badge>
            </div>
            <div className="flex justify-between items-center p-2 rounded-md bg-muted/40 border border-border/60">
              <span className="font-medium text-foreground">1 Tấn Than Đá Cục / Than Nồi Hơi</span>
              <Badge variant="outline" className="font-mono text-[10px] py-0 px-1.5 text-primary border-primary/30">
                1.000 kg (Xe tải ben / xe thùng)
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Truck Dispatch Rules */}
        <Card className="border-border/80 shadow-2xs">
          <CardHeader className="p-3.5 pb-2">
            <CardTitle className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
              <AlertTriangle className="h-4 w-4 text-rose-500" />
              Lưu Ý Cấm Tải & An Toàn Kho Bãi
            </CardTitle>
            <CardDescription className="text-[11px]">
              Quy tắc bắt buộc đối với nhân viên điều xe và thủ kho than
            </CardDescription>
          </CardHeader>
          <CardContent className="p-3.5 pt-0 space-y-1.5 text-xs">
            <div className="flex items-start gap-2 p-2 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span className="text-[11px] leading-relaxed">
                Khung giờ cao điểm cấm xe tải nhẹ (&gt;500kg) vào nội đô: 06:00 - 09:00 và 16:00 - 20:00 hàng ngày tại TP.HCM & Hà Nội.
              </span>
            </div>
            <div className="flex items-start gap-2 p-2 rounded-md bg-muted/40 border border-border/60">
              <Truck className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span className="text-[11px] leading-relaxed text-muted-foreground">
                Đơn dưới 100kg giao xe máy; 100kg - 500kg giao ba gác; 500kg - 3.500kg xe tải nhẹ; trên 3.500kg bố trí xe tải nặng/xe ben.
              </span>
            </div>
            <div className="flex items-start gap-2 p-2 rounded-md bg-muted/40 border border-border/60">
              <FileCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span className="text-[11px] leading-relaxed text-muted-foreground">
                Tài xế bắt buộc chụp ảnh bãi than đã hạ và xin chữ ký cảm ứng của chủ quán (PoD) trước khi bấm hoàn tất.
              </span>
            </div>
            <div className="flex items-start gap-2 p-2 rounded-md bg-muted/40 border border-border/60">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span className="text-[11px] leading-relaxed text-muted-foreground">
                Khách hàng có thể mở link /track/:token xem trực tiếp xe than đang chạy trên bản đồ mà không cần đăng nhập.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  )
}
