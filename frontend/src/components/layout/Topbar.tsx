import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Menu, LogOut, User, Settings, Building2, KeyRound } from 'lucide-react'
import { NotificationDropdown } from './NotificationDropdown'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { useTranslation } from 'react-i18next'

export function Topbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, signOut, role, tenantName, isAdmin } = useAuth()
  const { sidebarOpen, toggleSidebar } = useUIStore()
  const { t } = useTranslation()

  // Get initials from email or name
  const getInitials = () => {
    if (!user) return 'U'
    const email = user.email || ''
    const name = user.user_metadata?.full_name || email
    return name
      .split(' ')
      .map((n: string) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const getRoleBadge = () => {
    if (!role) return null
    
    const roleConfig: Record<string, { label: string; className: string }> = {
      admin: { 
        label: t('roles.admin'), 
        className: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' 
      },
      staff: { 
        label: t('roles.staff'), 
        className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' 
      },
      guest: { 
        label: t('roles.guest'), 
        className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' 
      },
      customer: { 
        label: t('roles.customer'), 
        className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' 
      },
    }

    const config = roleConfig[role] || { label: role, className: 'bg-gray-100 text-gray-800' }

    return (
      <span className={cn(
        'px-2 py-0.5 rounded-full text-xs font-medium',
        config.className
      )}>
        {config.label}
      </span>
    )
  }

  return (
    <header
      className={cn(
        'fixed top-0 right-0 z-30 h-16 bg-background border-b flex items-center justify-between px-4 transition-all duration-300',
        sidebarOpen ? 'left-64' : 'left-16'
      )}
    >
      {/* Left side */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={toggleSidebar}
        >
          <Menu className="h-5 w-5" />
        </Button>
        
        {/* Breadcrumbs for easier navigation */}
        <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground/80 hover:text-foreground cursor-pointer" onClick={() => navigate('/dashboard')}>
            CTS ERP
          </span>
          <span>/</span>
          <span className="capitalize font-medium text-foreground">
            {location.pathname.startsWith('/dashboard') && 'Bảng điều khiển'}
            {location.pathname.startsWith('/workflow') && 'Quy trình tác nghiệp'}
            {location.pathname.startsWith('/orders') && 'Đơn hàng'}
            {location.pathname.startsWith('/invoices') && 'Hóa đơn & Thuế'}
            {location.pathname.startsWith('/shipments') && 'Vận chuyển'}
            {location.pathname.startsWith('/products') && 'Mặt hàng & Sản phẩm'}
            {location.pathname.startsWith('/categories') && 'Danh mục & Nhóm hàng'}
            {location.pathname.startsWith('/inventory') && 'Kiểm kê kho bãi'}
            {location.pathname.startsWith('/customers') && 'Danh bạ khách hàng'}
            {location.pathname.startsWith('/delivery-map') && 'Bản đồ giao hàng'}
            {location.pathname.startsWith('/reports') && 'Báo cáo & Thống kê'}
            {location.pathname.startsWith('/admin') && 'Quản trị hệ thống'}
          </span>
        </div>

        {/* Tenant Name */}
        {tenantName && (
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary/80 border border-border text-xs text-muted-foreground font-medium">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            <span className="truncate max-w-[150px]">{tenantName}</span>
          </div>
        )}
      </div>

      {/* Right side */}
      <div className="flex items-center gap-2">
        {/* Quick Workflow Guide button */}
        <Button
          variant="outline"
          size="sm"
          className="hidden md:flex items-center gap-1.5 h-8 text-xs font-medium border-border/80 hover:bg-secondary"
          onClick={() => navigate('/workflow')}
        >
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Hướng dẫn quy trình</span>
        </Button>
        {/* Theme Toggle */}
        <ThemeToggle variant="ghost" />

        {/* Language Switcher */}
        <LanguageSwitcher variant="ghost" />

        {/* Notifications */}
        <NotificationDropdown />

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-9 w-9 rounded-full">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                  {getInitials()}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium leading-none">
                    {user?.user_metadata?.full_name || 'User'}
                  </p>
                  {getRoleBadge()}
                </div>
                <p className="text-xs leading-none text-muted-foreground">
                  {user?.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              <span>{t('nav.profile')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" />
              <span>{t('nav.settings')}</span>
            </DropdownMenuItem>
            {isAdmin && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/admin/security')}>
                  <KeyRound className="mr-2 h-4 w-4" />
                  <span>{t('nav.security', 'Bảo mật & Phiên')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/admin/tenant-requests')}>
                  <Building2 className="mr-2 h-4 w-4" />
                  <span>{t('nav.tenantRequests')}</span>
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => signOut()}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>{t('nav.signOut')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
