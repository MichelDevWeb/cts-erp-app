import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { useUIStore } from '@/stores/uiStore'
import { useAuth } from '@/hooks/useAuth'
import {
  LayoutDashboard,
  ShoppingCart,
  FileText,
  Truck,
  Users,
  ChevronLeft,
  Package2,
  Building2,
  Shield,
  KeyRound,
  Flame,
  Boxes,
  Weight,
  MapPin,
  BookOpen,
  PlusCircle,
  BarChart3,
  LayoutTemplate,
  FileCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

export function Sidebar() {
  const { t } = useTranslation()
  const location = useLocation()
  const { sidebarOpen, toggleSidebar } = useUIStore()
  const { isAdmin, tenantName } = useAuth()

  // 1. Nhóm Tổng quan
  const overviewNav = [
    { key: 'dashboard', name: t('nav.dashboard'), href: '/dashboard', icon: LayoutDashboard },
    { key: 'workflow', name: t('nav.workflow'), href: '/workflow', icon: BookOpen },
  ]

  // 2. Nhóm Bán hàng & Đơn
  const salesNav = [
    { key: 'orders', name: t('nav.orders'), href: '/orders', icon: ShoppingCart },
    { key: 'invoices', name: t('nav.invoices'), href: '/invoices', icon: FileText },
    { key: 'shipments', name: t('nav.shipments'), href: '/shipments', icon: Truck },
  ]

  // 3. Nhóm Kho bãi & Sản phẩm
  const warehouseNav = [
    { key: 'products', name: t('nav.products'), href: '/products', icon: Package2 },
    { key: 'categories', name: t('nav.categories'), href: '/categories', icon: Boxes },
    { key: 'inventory', name: t('nav.inventory'), href: '/inventory', icon: Weight },
  ]

  // 4. Nhóm Khách hàng & Giao nhận
  const deliveryNav = [
    { key: 'customers', name: t('nav.customers'), href: '/customers', icon: Users },
    { key: 'deliveryMap', name: t('nav.deliveryMap'), href: '/delivery-map', icon: MapPin },
  ]

  // 5. Nhóm Báo cáo & Thống kê
  const reportsNav = [
    { key: 'reports', name: t('nav.reports'), href: '/reports', icon: BarChart3 },
  ]

  // 6. Nhóm Cấu hình Doanh nghiệp
  const settingsNav = [
    { key: 'settingsModules', name: 'Widget Modules', href: '/settings/modules', icon: LayoutTemplate },
    { key: 'settingsEInvoice', name: 'Hóa đơn MISA', href: '/settings/einvoice', icon: FileCheck },
  ]

  // 7. Nhóm Quản trị hệ thống
  const adminNav = [
    { key: 'tenantRequests', name: t('nav.tenantRequests'), href: '/admin/tenant-requests', icon: Building2 },
    { key: 'security', name: t('nav.security'), href: '/admin/security', icon: KeyRound },
  ]

  const renderNavGroup = (title: string, items: typeof salesNav) => (
    <div className="py-1.5">
      {sidebarOpen && (
        <p className="px-3 mb-1.5 text-[11px] font-semibold text-muted-foreground/80 uppercase tracking-wider">
          {title}
        </p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => {
          const isActive =
            location.pathname === item.href ||
            (item.href !== '/dashboard' && location.pathname.startsWith(item.href))
          const IconComp = item.icon

          return (
            <Link
              key={item.key}
              to={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all group',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                !sidebarOpen && 'justify-center px-2'
              )}
              title={!sidebarOpen ? item.name : undefined}
            >
              <IconComp
                className={cn(
                  'h-4 w-4 shrink-0 transition-transform group-hover:scale-110',
                  isActive ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-foreground'
                )}
              />
              {sidebarOpen && <span className="truncate">{item.name}</span>}
            </Link>
          )
        })}
      </div>
    </div>
  )

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 h-screen bg-sidebar border-r border-sidebar-border transition-all duration-300 flex flex-col',
        sidebarOpen ? 'w-64' : 'w-16'
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border shrink-0">
        <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
          {sidebarOpen && (
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-sm tracking-tight text-sidebar-foreground truncate">
                CTS ERP
              </span>
              <span className="text-[10px] text-muted-foreground font-medium truncate max-w-[170px]" title={tenantName || 'Quản Trị Doanh Nghiệp'}>
                {tenantName || 'Quản Trị Doanh Nghiệp'}
              </span>
            </div>
          )}
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent shrink-0"
          onClick={toggleSidebar}
        >
          <ChevronLeft
            className={cn(
              'h-4 w-4 transition-transform',
              !sidebarOpen && 'rotate-180'
            )}
          />
        </Button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-2 overflow-y-auto space-y-2 scrollbar-none">
        {/* Tổng quan */}
        {renderNavGroup(t('nav.main'), overviewNav)}

        <Separator className="bg-sidebar-border/60" />

        {/* Bán hàng & Đơn */}
        {renderNavGroup(t('nav.sales'), salesNav)}

        <Separator className="bg-sidebar-border/60" />

        {/* Kho bãi & Mặt hàng */}
        {renderNavGroup(t('nav.warehouse'), warehouseNav)}

        <Separator className="bg-sidebar-border/60" />

        {/* Khách hàng & Giao nhận */}
        {renderNavGroup(t('nav.delivery'), deliveryNav)}

        <Separator className="bg-sidebar-border/60" />

        {/* Báo cáo & Thống kê */}
        {renderNavGroup(t('nav.reportsGroup', 'Báo cáo & Thống kê'), reportsNav)}

        <Separator className="bg-sidebar-border/60" />

        {/* Cấu hình & Modules */}
        {renderNavGroup('Cài Đặt', settingsNav)}

        {/* Quản trị viên */}
        {isAdmin && (
          <>
            <Separator className="bg-sidebar-border/60" />
            {renderNavGroup(t('nav.admin'), adminNav)}
          </>
        )}
      </nav>

      {/* Footer info when expanded */}
      {sidebarOpen && (
        <div className="p-3 border-t border-sidebar-border text-[11px] text-muted-foreground flex items-center justify-between shrink-0">
          <span>Phiên bản v2.0 (Than)</span>
          <span className="h-2 w-2 rounded-full bg-emerald-500" title="Trực tuyến" />
        </div>
      )}
    </aside>
  )
}
