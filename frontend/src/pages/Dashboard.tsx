import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ShoppingCart,
  FileText,
  Truck,
  Users,
  Flame,
  Scale,
  AlertTriangle,
  ArrowRight,
  Plus,
  MapPin,
  BookOpen,
  Sparkles,
  Boxes,
  Clock,
  CheckCircle2,
  SlidersHorizontal,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react'
import { supabase } from '@/api/supabaseClient'
import { getTenantSettings } from '@/api/tenantSettings'
import {
  BUSINESS_TYPES,
  getDefaultModulesForBusinessType,
  type BusinessTypeId,
} from '@/config/businessModules'
import {
  PageContainer,
  PageHeader,
  PageStatsGrid,
  PageStatCard,
} from '@/components/layout/page'

export function Dashboard() {
  const { user, tenantId, isAdmin } = useAuth()
  const navigate = useNavigate()
  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'bạn'

  const [loading, setLoading] = useState(true)
  const [businessType, setBusinessType] = useState<BusinessTypeId>('warehouse_yard')
  const [enabledModules, setEnabledModules] = useState<string[]>([])
  const [stats, setStats] = useState({
    productsCount: 0,
    customersCount: 0,
    ordersCount: 0,
    totalStockTons: 0,
    lowStockCount: 0,
  })

  const isModuleActive = (moduleId: string) => {
    // If not loaded yet or empty array, default to enabled
    if (enabledModules.length === 0) return true
    return enabledModules.includes(moduleId)
  }

  useEffect(() => {
    async function fetchDashboardStats() {
      try {
        setLoading(true)
        let prodQuery = supabase.from('products').select('stock_quantity, min_stock_level, weight_kg')
        let custQuery = supabase.from('customers').select('id', { count: 'exact', head: true })
        let orderQuery = supabase.from('orders').select('id', { count: 'exact', head: true })

        if (!isAdmin && tenantId) {
          prodQuery = prodQuery.eq('tenant_id', tenantId)
          custQuery = custQuery.eq('tenant_id', tenantId)
          orderQuery = orderQuery.eq('tenant_id', tenantId)
        }

        const [prodRes, custRes, orderRes, settingsRes] = await Promise.all([
          prodQuery,
          custQuery,
          orderQuery,
          getTenantSettings().catch(() => null),
        ])

        if (settingsRes) {
          const bt = (settingsRes.business_type as BusinessTypeId) || 'warehouse_yard'
          setBusinessType(bt)
          const mods = Array.isArray(settingsRes.widget_modules) && settingsRes.widget_modules.length > 0
            ? (settingsRes.widget_modules as string[])
            : getDefaultModulesForBusinessType(bt)
          setEnabledModules(mods)
        } else {
          setEnabledModules(getDefaultModulesForBusinessType('warehouse_yard'))
        }

        const products: any[] = prodRes.data || []
        const totalWeightKg = products.reduce(
          (acc, p) => acc + (p.stock_quantity || 0) * (p.weight_kg || 0),
          0
        )
        const lowStock = products.filter(
          (p) => (p.stock_quantity || 0) <= (p.min_stock_level || 0)
        ).length

        setStats({
          productsCount: products.length,
          customersCount: custRes.count || 0,
          ordersCount: orderRes.count || 0,
          totalStockTons: Number((totalWeightKg / 1000).toFixed(1)),
          lowStockCount: lowStock,
        })
      } catch (err) {
        console.error('Error fetching dashboard stats:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardStats()
  }, [tenantId, isAdmin])

  const workflowSteps = [
    {
      num: 1,
      title: 'Kho & Mặt Hàng Than',
      desc: 'Đơn vị kép kg/Tấn, giá phân cách hàng nghìn',
      icon: Flame,
      path: '/products',
      color: 'text-amber-600 bg-amber-500/10 border-amber-500/20',
    },
    {
      num: 2,
      title: 'Khách Hàng & Điểm Giao',
      desc: 'Quán BBQ, liên kết Google Maps & giờ cấm tải',
      icon: Users,
      path: '/customers',
      color: 'text-blue-600 bg-blue-500/10 border-blue-500/20',
    },
    {
      num: 3,
      title: 'Lập Đơn & Tải Trọng',
      desc: 'Modal-first, tự cộng kg/tấn & gợi ý loại xe tải',
      icon: ShoppingCart,
      path: '/orders',
      color: 'text-purple-600 bg-purple-500/10 border-purple-500/20',
    },
    {
      num: 4,
      title: 'Hóa Đơn Điện Tử 3 Bước',
      desc: 'Wizard ký số phát hành MISA, Viettel & VNPT',
      icon: FileText,
      path: '/invoices',
      color: 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      num: 5,
      title: 'Live Tracking Grab-Style',
      desc: 'Lộ trình 5 bước, chụp ảnh bãi than & ký số PoD',
      icon: Truck,
      path: '/shipments',
      color: 'text-indigo-600 bg-indigo-500/10 border-indigo-500/20',
    },
  ]

  const activeBusinessTitle = BUSINESS_TYPES.find((b) => b.id === businessType)?.title || 'Quản lý kho & vựa'

  return (
    <PageContainer>
      {/* Header Chuẩn */}
      <PageHeader
        title={`Xin chào, ${userName}!`}
        subtitle="Hệ thống phân phối than & Quản lý chuỗi cung ứng logistics chuyên nghiệp CTS ERP"
        badge={
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 text-xs font-medium">
              <CheckCircle2 className="h-3 w-3 mr-1" /> Kho Sẵn Sàng
            </Badge>
            <Badge
              variant="outline"
              onClick={() => navigate('/tenant-modules')}
              className="cursor-pointer hover:bg-muted text-xs gap-1 text-primary border-primary/30 bg-primary/5 transition-colors font-medium shadow-2xs"
              title="Nhấn để tùy biến widget modules theo mô hình kinh doanh"
            >
              <SlidersHorizontal className="h-3 w-3" />
              Mô hình: {activeBusinessTitle}
            </Badge>
          </div>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/delivery-map')}
              className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs"
              title="Xem bản đồ vệ tinh các điểm nhận hàng và chỉ đường trực tiếp"
            >
              <MapPin className="h-3.5 w-3.5 text-blue-600" />
              Bản Đồ Giao Hàng
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/workflow')}
              className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs"
              title="Xem toàn bộ quy trình tác nghiệp chuẩn SOP"
            >
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              Quy Trình Tác Nghiệp
            </Button>
            {isModuleActive('order_dispatch') && (
              <Button
                size="sm"
                onClick={() => navigate('/orders')}
                className="h-8 text-xs gap-1.5 font-semibold cursor-pointer shadow-xs"
                title="Quản lý và lập đơn bán hàng mới"
              >
                <Plus className="h-3.5 w-3.5" />
                Lập Đơn Bán Hàng
              </Button>
            )}
          </div>
        }
      />

      {/* 4 Core Warehouse KPIs - PageStatsGrid Dense */}
      <PageStatsGrid columns={4}>
        {/* KPI 1: Tonnage in Yard */}
        {isModuleActive('yard_stock_tons') && (
          <PageStatCard
            label="Tổng Trữ Bãi Kho Than"
            value={loading ? '...' : `${stats.totalStockTons}`}
            unit="Tấn"
            subtitle="Đo lường thời gian thực (kg/Tấn)"
            icon={Scale}
            variant="amber"
            onClick={() => navigate('/inventory')}
            className="cursor-pointer"
          />
        )}

        {/* KPI 2: Products Count */}
        {isModuleActive('product_catalog') && (
          <PageStatCard
            label="Mặt Hàng Phân Phối"
            value={loading ? '...' : `${stats.productsCount}`}
            unit="Sản phẩm"
            subtitle={stats.lowStockCount > 0 ? `${stats.lowStockCount} loại sắp hết than` : 'Tồn kho bãi ổn định'}
            icon={Flame}
            variant="primary"
            onClick={() => navigate('/products')}
            className="cursor-pointer"
          />
        )}

        {/* KPI 3: Customers Count */}
        {isModuleActive('customer_directory') && (
          <PageStatCard
            label="Quán BBQ & Đại Lý"
            value={loading ? '...' : `${stats.customersCount}`}
            unit="Điểm giao"
            subtitle="Đã đồng bộ link Maps & cấm tải"
            icon={Users}
            variant="blue"
            onClick={() => navigate('/customers')}
            className="cursor-pointer"
          />
        )}

        {/* KPI 4: Orders */}
        {isModuleActive('order_dispatch') && (
          <PageStatCard
            label="Đơn Bán Xuất Kho"
            value={loading ? '...' : `${stats.ordersCount}`}
            unit="Đơn hàng"
            subtitle="Tính toán tải trọng xe tức thời"
            icon={ShoppingCart}
            variant="purple"
            onClick={() => navigate('/orders')}
            className="cursor-pointer"
          />
        )}
      </PageStatsGrid>

      {/* Onboarding Interactive Process Pipeline (5 Bước SOP) */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="p-3.5 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50">
          <div>
            <CardTitle className="text-xs sm:text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Quy Trình Xử Lý Đơn Hàng & Logistics 5 Bước (SOP)
            </CardTitle>
            <CardDescription className="text-[11px] mt-0.5">
              Nhấp vào từng giai đoạn để chuyển nhanh đến màn hình tác nghiệp tương ứng
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/workflow')}
            className="h-7 text-xs px-2 gap-1 text-primary hover:bg-primary/10 cursor-pointer shrink-0"
          >
            <span>Cẩm nang chi tiết</span>
            <ArrowRight className="h-3 w-3" />
          </Button>
        </CardHeader>
        <CardContent className="p-3.5 pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2">
            {workflowSteps.map((step) => {
              const Icon = step.icon
              return (
                <div
                  key={step.num}
                  onClick={() => navigate(step.path)}
                  className="group relative p-2.5 rounded-lg border border-border/70 bg-card hover:bg-muted/40 transition-all duration-150 cursor-pointer flex flex-col justify-between space-y-1.5 hover:border-primary/40 hover:shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="font-mono text-[10px] py-0 px-1 font-bold">
                      0{step.num}
                    </Badge>
                    <div className={`p-1 rounded-md border ${step.color}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                      {step.title}
                    </h4>
                    <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Operational Highlights & Shortcuts (Conditional on active modules) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Delivery Map & Curfew Widget */}
        {isModuleActive('delivery_curfew_map') && (
          <Card className="border-border/80 shadow-2xs">
            <CardHeader className="p-3.5 pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs sm:text-sm font-semibold flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-600" />
                  Bản Đồ Giao Than & Giờ Cấm Tải
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/delivery-map')}
                  className="h-7 text-xs px-2 gap-1 text-primary border-primary/30 hover:bg-primary/10 cursor-pointer"
                >
                  <MapPin className="h-3 w-3" />
                  Mở Bản Đồ
                  <ArrowUpRight className="h-3 w-3" />
                </Button>
              </div>
              <CardDescription className="text-[11px] mt-0.5">
                Theo dõi tọa độ khách hàng và kiểm soát khung giờ cấm xe tải nội đô
              </CardDescription>
            </CardHeader>
            <CardContent className="p-3.5 pt-1 space-y-2">
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-bold">Cảnh báo giờ cấm tải nội đô: </span>
                  <span>06:00 - 09:00 & 16:00 - 20:00 (TP.HCM / Hà Nội). Vui lòng bố trí xe máy &lt;100kg hoặc xe ba gác trong khung giờ này.</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Đồng bộ dẫn đường 1-chạm Google Maps cho tài xế
                </span>
                <span className="font-mono text-primary font-semibold">
                  {stats.customersCount} Điểm giao
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Stock & Low Inventory Status */}
        {isModuleActive('stock_alert') && (
          <Card className="border-border/80 shadow-2xs">
            <CardHeader className="p-3.5 pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs sm:text-sm font-semibold flex items-center gap-2">
                  <Boxes className="h-4 w-4 text-amber-600" />
                  Tình Trạng Kho Bãi Than
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/inventory')}
                  className="h-7 text-xs px-2 gap-1 text-primary border-primary/30 hover:bg-primary/10 cursor-pointer"
                >
                  <Scale className="h-3 w-3" />
                  Kiểm Kê Kho
                  <ArrowUpRight className="h-3 w-3" />
                </Button>
              </div>
              <CardDescription className="text-[11px] mt-0.5">
                Kiểm tra nhanh mức tồn kho an toàn và tình trạng bãi trữ than
              </CardDescription>
            </CardHeader>
            <CardContent className="p-3.5 pt-1 space-y-2">
              {stats.lowStockCount > 0 ? (
                <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    <span className="font-bold">Cảnh báo tồn kho: </span>
                    <span>Có {stats.lowStockCount} mặt hàng than đang dưới mức tối thiểu. Cần nhập bổ sung vào bãi.</span>
                  </div>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
                  <div className="text-[11px] leading-relaxed">
                    <span className="font-bold">Trữ lượng an toàn: </span>
                    <span>Toàn bộ các mặt hàng than đều đáp ứng đủ nhu cầu giao hàng tuần này.</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                <span>Tổng sản lượng trữ bãi:</span>
                <span className="font-mono text-primary font-bold">
                  {stats.totalStockTons} Tấn than
                </span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </PageContainer>
  )
}
