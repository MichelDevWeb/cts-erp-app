import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  LayoutTemplate,
  Warehouse,
  Truck,
  DollarSign,
  ShoppingCart,
  Save,
  RotateCcw,
  Sparkles,
  Check,
  Loader2,
  Building2,
  SlidersHorizontal,
  CheckCircle2,
  Layers,
  FileCheck,
} from 'lucide-react'
import {
  BUSINESS_TYPES,
  WIDGET_MODULES,
  getDefaultModulesForBusinessType,
  type BusinessTypeId,
} from '@/config/businessModules'
import { getTenantSettings, updateTenantSettings } from '@/api/tenantSettings'
import { useToast } from '@/hooks/useToast'
import {
  PageContainer,
  PageHeader,
} from '@/components/layout/page'

export function TenantModulesSettingsPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tenantName, setTenantName] = useState<string>('')
  const [businessType, setBusinessType] = useState<BusinessTypeId>('warehouse_yard')
  const [activeModules, setActiveModules] = useState<string[]>([])

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    setLoading(true)
    try {
      const settings = await getTenantSettings()
      if (settings) {
        setTenantName(settings.name || '')
        const bt = (settings.business_type as BusinessTypeId) || 'warehouse_yard'
        setBusinessType(bt)
        const mods = Array.isArray(settings.widget_modules) && settings.widget_modules.length > 0
          ? (settings.widget_modules as string[])
          : getDefaultModulesForBusinessType(bt)
        setActiveModules(mods)
      }
    } catch (err: unknown) {
      console.error(err)
      toast.error('Không thể tải cấu hình Widget Modules của doanh nghiệp.')
    } finally {
      setLoading(false)
    }
  }

  const handleBusinessTypeChange = (newType: BusinessTypeId) => {
    setBusinessType(newType)
  }

  const handleResetToDefault = () => {
    const defaults = getDefaultModulesForBusinessType(businessType)
    setActiveModules(defaults)
    toast.info(`Đã khôi phục các modules mặc định cho mô hình "${BUSINESS_TYPES.find(b => b.id === businessType)?.title}".`)
  }

  const handleToggleModule = (moduleId: string) => {
    setActiveModules((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId]
    )
  }

  const handleSelectAll = () => {
    setActiveModules(WIDGET_MODULES.map((m) => m.id))
  }

  const handleDeselectAll = () => {
    setActiveModules([])
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateTenantSettings({
        business_type: businessType,
        widget_modules: activeModules,
      })
      toast.success('Đã lưu cấu hình Widget Modules thành công!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu cài đặt.')
    } finally {
      setSaving(false)
    }
  }

  // Group modules by category
  const categories = [
    { key: 'inventory', title: 'Quản lý Kho bãi & Tồn than', icon: Warehouse, color: 'text-amber-600' },
    { key: 'sales', title: 'Quản lý Bán hàng & Đơn xuất', icon: ShoppingCart, color: 'text-blue-600' },
    { key: 'logistics', title: 'Vận chuyển & Điều phối xe', icon: Truck, color: 'text-purple-600' },
    { key: 'finance', title: 'Tài chính & Thu chi Hóa đơn', icon: DollarSign, color: 'text-emerald-600' },
  ]

  if (loading) {
    return (
      <PageContainer>
        <div className="py-24 text-center flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">Đang tải cấu hình Widget Modules...</p>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      {/* Page Header */}
      <PageHeader
        title="Cài Đặt Mô Hình & Widget Modules"
        subtitle={`Tùy biến các khối chức năng (Widget Templates) trên Dashboard phù hợp với đặc thù vận hành của ${tenantName || 'doanh nghiệp'}.`}
        badge={
          <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-xs gap-1 font-medium">
            <SlidersHorizontal className="h-3 w-3" />
            {activeModules.length}/{WIDGET_MODULES.length} Modules Đang Kích Hoạt
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/settings/einvoice')}
              className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs"
            >
              <FileCheck className="h-3.5 w-3.5 text-primary" />
              Cấu hình HĐĐT MISA
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleResetToDefault}
              disabled={saving}
              className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs"
              title="Khôi phục danh sách widget gợi ý cho mô hình hiện tại"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Gợi ý mặc định
            </Button>

            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving}
              className="h-8 text-xs gap-1.5 font-semibold cursor-pointer shadow-xs"
              title="Lưu cấu hình và cập nhật Dashboard"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Lưu thay đổi
            </Button>
          </div>
        }
      />

      {/* 1. Chọn Business Type */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="p-3.5 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-xs sm:text-sm font-semibold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Mô Hình Kinh Doanh Doanh Nghiệp (Business Type)
              </CardTitle>
              <CardDescription className="text-[11px] mt-0.5">
                Hệ thống chuẩn hóa quy trình và tự động tối ưu các mẫu widget tương ứng cho từng loại hình doanh nghiệp.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {BUSINESS_TYPES.map((bt) => {
              const isSelected = businessType === bt.id
              return (
                <div
                  key={bt.id}
                  onClick={() => handleBusinessTypeChange(bt.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-primary bg-primary/5 ring-1 ring-primary shadow-2xs'
                      : 'border-border/80 hover:border-border hover:bg-muted/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-semibold text-xs text-foreground">
                          {bt.title}
                        </p>
                        {bt.id === 'warehouse_yard' && (
                          <Badge variant="secondary" className="text-[9px] py-0 px-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 font-normal">
                            Vựa Than Mặc Định
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                        {bt.description}
                      </p>
                    </div>
                    <div
                      className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40'
                      }`}
                    >
                      {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2. Danh mục Widget Modules theo nhóm */}
      <Card className="border-border/80 shadow-2xs">
        <CardHeader className="p-3.5 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50">
          <div>
            <CardTitle className="text-xs sm:text-sm font-semibold flex items-center gap-2">
              <LayoutTemplate className="h-4 w-4 text-primary" />
              Danh Mục Widget Modules ({activeModules.length}/{WIDGET_MODULES.length} Hoạt động)
            </CardTitle>
            <CardDescription className="text-[11px] mt-0.5">
              Bật hoặc tắt từng khối giao diện widget theo nhu cầu quản trị thực tế của đội ngũ.
            </CardDescription>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSelectAll}
              className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Bật tất cả
            </Button>
            <span className="text-border">|</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDeselectAll}
              className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Tắt tất cả
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-3.5 pt-3 space-y-4">
          {categories.map((cat) => {
            const catModules = WIDGET_MODULES.filter((m) => m.category === cat.key)
            if (catModules.length === 0) return null
            const CatIcon = cat.icon

            return (
              <div key={cat.key} className="space-y-2">
                <div className="flex items-center justify-between border-b border-border/50 pb-1.5">
                  <div className="flex items-center gap-2">
                    <CatIcon className={`h-4 w-4 ${cat.color}`} />
                    <h3 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                      {cat.title}
                    </h3>
                  </div>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-mono">
                    {catModules.filter((m) => activeModules.includes(m.id)).length}/{catModules.length} bật
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {catModules.map((module) => {
                    const isEnabled = activeModules.includes(module.id)
                    const isRecommended = (module.defaultBusinessTypes || []).includes(businessType)
                    return (
                      <div
                        key={module.id}
                        onClick={() => handleToggleModule(module.id)}
                        className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                          isEnabled
                            ? 'border-primary/50 bg-primary/5 shadow-2xs'
                            : 'border-border/60 bg-muted/20 opacity-60 hover:opacity-100 hover:border-border'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-foreground text-xs">{module.name}</span>
                              {isRecommended && (
                                <Badge variant="outline" className="text-[9px] py-0 px-1 border-primary/30 text-primary font-normal">
                                  Khuyên dùng
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                              {module.description}
                            </p>
                          </div>

                          <div
                            className={`h-5 w-9 rounded-full p-0.5 transition-colors shrink-0 mt-0.5 ${
                              isEnabled ? 'bg-primary' : 'bg-muted-foreground/30'
                            }`}
                          >
                            <div
                              className={`h-4 w-4 rounded-full bg-white transition-transform ${
                                isEnabled ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </PageContainer>
  )
}
