import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { 
  getMyPendingRequest, 
  getMyApprovedRequest, 
  createTenantRequest,
  type CreateTenantRequestData 
} from '@/api/tenantRequests'
import { acceptApprovedRequest } from '@/api/tenantRequests'
import { formatDate } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  Building2, 
  Loader2, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  PartyPopper,
  LogOut,
  Warehouse,
  Boxes,
  Truck,
  Factory,
  Store,
  Check,
} from 'lucide-react'
import type { TenantRequest } from '@/types/database.types'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { toast } from '@/lib/toast'
import {
  BUSINESS_TYPES,
  WIDGET_MODULES,
  getDefaultModulesForBusinessType,
  type BusinessTypeId,
} from '@/config/businessModules'

type ViewState = 'loading' | 'form' | 'pending' | 'approved' | 'rejected'

export function GuestLandingPage() {
  const { t } = useTranslation()
  const { user, signOut, refreshProfile } = useAuth()
  const navigate = useNavigate()
  
  const [viewState, setViewState] = useState<ViewState>('loading')
  const [existingRequest, setExistingRequest] = useState<TenantRequest | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Business type & widget modules state
  const [selectedBusinessType, setSelectedBusinessType] = useState<BusinessTypeId>('warehouse_yard')
  const [selectedModules, setSelectedModules] = useState<string[]>(
    getDefaultModulesForBusinessType('warehouse_yard')
  )

  // Form state
  const [formData, setFormData] = useState<CreateTenantRequestData>({
    company_name: '',
    company_address: '',
    company_phone: '',
    company_email: '',
    business_type: 'warehouse_yard',
    description: '',
  })

  useEffect(() => {
    checkExistingRequest()
  }, [])

  const checkExistingRequest = async () => {
    try {
      // Check for approved request first
      const approved = await getMyApprovedRequest()
      if (approved) {
        setExistingRequest(approved)
        setViewState('approved')
        return
      }

      // Check for pending request
      const pending = await getMyPendingRequest()
      if (pending) {
        setExistingRequest(pending)
        setViewState('pending')
        return
      }

      // No existing request, show form
      setViewState('form')
    } catch (err) {
      console.error('Error checking existing request:', err)
      setViewState('form')
    }
  }

  const handleBusinessTypeChange = (typeId: BusinessTypeId) => {
    setSelectedBusinessType(typeId)
    setSelectedModules(getDefaultModulesForBusinessType(typeId))
    setFormData((prev) => ({ ...prev, business_type: typeId }))
  }

  const handleToggleModule = (moduleId: string) => {
    setSelectedModules((prev) =>
      prev.includes(moduleId) ? prev.filter((m) => m !== moduleId) : [...prev, moduleId]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)

    try {
      const request = await createTenantRequest({
        ...formData,
        business_type: selectedBusinessType,
        selected_modules: selectedModules,
      })
      setExistingRequest(request)
      setViewState('pending')
      toast.success(t('guestOnboarding.submittedSuccess', 'Yêu cầu đăng ký doanh nghiệp đã được gửi thành công!'))
    } catch (err) {
      toast.fromError(err, 'Không thể gửi yêu cầu đăng ký doanh nghiệp')
      setError(err instanceof Error ? err.message : 'Failed to submit request')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAcceptApproval = async () => {
    if (!existingRequest) return

    setIsSubmitting(true)
    setError(null)

    try {
      await acceptApprovedRequest(existingRequest.id)
      await refreshProfile()
      toast.success(t('guestOnboarding.activatedSuccess', 'Doanh nghiệp đã được kích hoạt thành công! Đang chuyển đến bảng điều khiển...'))
      navigate('/dashboard')
    } catch (err) {
      toast.fromError(err, 'Không thể kích hoạt doanh nghiệp')
      setError(err instanceof Error ? err.message : 'Failed to accept approval')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  // Loading state
  if (viewState === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-6">
      <div className="max-w-5xl mx-auto pt-4 sm:pt-6 pb-12">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary rounded-lg shadow-sm">
              <Building2 className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight">CTS ERP</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle variant="outline" />
            <LanguageSwitcher variant="outline" />
            <Button variant="ghost" size="sm" onClick={() => signOut()} className="cursor-pointer">
              <LogOut className="h-4 w-4 mr-1.5" />
              {t('guestOnboarding.signOut')}
            </Button>
          </div>
        </div>

        {/* Welcome message */}
        <div className="text-center mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-1 text-foreground">
            {t('dashboard.welcome', { name: user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User' })}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl mx-auto">
            {viewState === 'form' && t('guestOnboarding.welcomeSubtitle')}
            {viewState === 'pending' && t('guestOnboarding.pendingDesc')}
            {viewState === 'approved' && t('guestOnboarding.approvedDesc')}
          </p>
        </div>

        {/* Pending State */}
        {viewState === 'pending' && existingRequest && (
          <div className="max-w-xl mx-auto">
            <Card className="border border-border/80 shadow-md">
              <CardHeader className="text-center pb-2">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900/30">
                  <Clock className="h-8 w-8 text-yellow-600 dark:text-yellow-500" />
                </div>
                <CardTitle className="text-xl">{t('guestOnboarding.pendingTitle')}</CardTitle>
                <CardDescription>
                  {t('guestOnboarding.pendingDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-sm text-muted-foreground mb-4">
                  {t('guestOnboarding.pendingTip')}
                </p>
                <div className="bg-muted/60 border border-border/60 rounded-lg p-4 text-left">
                  <h4 className="font-medium mb-2 text-xs uppercase tracking-wider text-muted-foreground">{t('common.details')}</h4>
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('common.company')}:</dt>
                      <dd className="font-semibold text-foreground">{existingRequest.company_name}</dd>
                    </div>
                    {existingRequest.business_type && (
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">{t('guestOnboarding.businessType')}:</dt>
                        <dd className="font-medium text-primary">
                          {BUSINESS_TYPES.find(b => b.id === existingRequest.business_type)?.title || existingRequest.business_type}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('common.status')}:</dt>
                      <dd className="text-amber-600 font-semibold">{t('admin.statusPending')}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('common.details')}:</dt>
                      <dd className="text-muted-foreground font-mono">{formatDate(existingRequest.created_at)}</dd>
                    </div>
                  </dl>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Approved State */}
        {viewState === 'approved' && existingRequest && (
          <div className="max-w-xl mx-auto">
            <Card className="border border-border/80 shadow-md">
              <CardHeader className="text-center pb-2">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
                  <PartyPopper className="h-8 w-8 text-green-600 dark:text-green-500" />
                </div>
                <CardTitle className="text-xl">{t('guestOnboarding.approvedTitle')}</CardTitle>
                <CardDescription>
                  {t('guestOnboarding.approvedDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {error && (
                  <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="bg-muted/50 border rounded-lg p-4 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{t('common.company', 'Doanh nghiệp')}:</span>
                    <span className="text-sm font-semibold text-foreground">{existingRequest.company_name}</span>
                  </div>
                  {existingRequest.business_type && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Mô hình:</span>
                      <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded">
                        {BUSINESS_TYPES.find((b) => b.id === existingRequest.business_type)?.title || existingRequest.business_type}
                      </span>
                    </div>
                  )}
                  {existingRequest.company_email && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Email:</span>
                      <span className="text-xs text-foreground">{existingRequest.company_email}</span>
                    </div>
                  )}
                </div>

                <p className="text-xs text-muted-foreground text-center">
                  Không gian làm việc đã được kích hoạt. Nhấn nút bên dưới để chuyển thẳng vào bảng điều khiển hệ thống.
                </p>
              </CardContent>
              <CardFooter>
                <Button 
                  className="w-full h-11 font-semibold cursor-pointer shadow-xs" 
                  onClick={handleAcceptApproval}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('guestOnboarding.entering')}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      {t('guestOnboarding.enterWorkspaceBtn')}
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>
        )}

        {/* Registration Form */}
        {viewState === 'form' && (
          <Card className="border border-border/80 shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                {t('guestOnboarding.formTitle')}
              </CardTitle>
              <CardDescription>
                {t('guestOnboarding.formSubtitle')}
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                {error && (
                  <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="company_name" className="text-xs font-semibold">
                      {t('guestOnboarding.companyName')} *
                    </Label>
                    <Input
                      id="company_name"
                      name="company_name"
                      placeholder={t('guestOnboarding.companyNamePlaceholder')}
                      value={formData.company_name}
                      onChange={handleInputChange}
                      required
                      disabled={isSubmitting}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="company_address" className="text-xs font-semibold">
                      {t('guestOnboarding.companyAddress')}
                    </Label>
                    <Input
                      id="company_address"
                      name="company_address"
                      placeholder={t('guestOnboarding.companyAddressPlaceholder')}
                      value={formData.company_address}
                      onChange={handleInputChange}
                      disabled={isSubmitting}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="company_email" className="text-xs font-semibold">
                      {t('guestOnboarding.companyEmail')}
                    </Label>
                    <Input
                      id="company_email"
                      name="company_email"
                      type="email"
                      placeholder={t('guestOnboarding.companyEmailPlaceholder')}
                      value={formData.company_email}
                      onChange={handleInputChange}
                      disabled={isSubmitting}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="company_phone" className="text-xs font-semibold">
                      {t('guestOnboarding.companyPhone')}
                    </Label>
                    <Input
                      id="company_phone"
                      name="company_phone"
                      type="tel"
                      placeholder={t('guestOnboarding.companyPhonePlaceholder')}
                      value={formData.company_phone}
                      onChange={handleInputChange}
                      disabled={isSubmitting}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                {/* Business Type Selector (3 Cột Rộng Rãi) */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-foreground uppercase tracking-wider">
                      Mô hình kinh doanh (Business Type) *
                    </Label>
                    <span className="text-[11px] text-muted-foreground">
                      Tự động gợi ý các widget tương ứng
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {BUSINESS_TYPES.map((bt) => {
                      const isSelected = selectedBusinessType === bt.id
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
                            <div className="space-y-1 min-w-0">
                              <p className="font-semibold text-xs text-foreground flex items-center gap-1.5 flex-wrap">
                                {bt.title}
                                {bt.id === 'warehouse_yard' && (
                                  <Badge variant="secondary" className="text-[9px] py-0 px-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 font-normal">
                                    Mặc định
                                  </Badge>
                                )}
                              </p>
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
                </div>

                {/* Recommended Widget Modules (3 Cột Thông Thoáng) */}
                <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3 sm:p-3.5 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-border/50 pb-2">
                    <div>
                      <Label className="text-xs font-bold text-foreground uppercase tracking-wider">
                        Widget Modules tương ứng ({selectedModules.length}/{WIDGET_MODULES.length} đã kích hoạt)
                      </Label>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Bạn có thể bật/tắt từng widget ngay bây giờ hoặc chỉnh lại trong phần Cài đặt sau khi được duyệt.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                    {WIDGET_MODULES.map((wm) => {
                      const isChecked = selectedModules.includes(wm.id)
                      return (
                        <div
                          key={wm.id}
                          onClick={() => handleToggleModule(wm.id)}
                          className={`p-2.5 rounded-lg border text-xs cursor-pointer flex items-start gap-2.5 transition-all ${
                            isChecked
                              ? 'border-primary/50 bg-background shadow-2xs'
                              : 'border-border/60 bg-muted/30 opacity-65 hover:opacity-100 hover:border-border'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleModule(wm.id)}
                            className="mt-0.5 rounded border-border text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer shrink-0"
                          />
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[11px] text-foreground truncate">{wm.name}</span>
                              <Badge variant="outline" className="text-[9px] py-0 px-1 font-normal">
                                {wm.category === 'inventory'
                                  ? 'Kho bãi'
                                  : wm.category === 'sales'
                                  ? 'Bán hàng'
                                  : wm.category === 'logistics'
                                  ? 'Vận tải'
                                  : 'Tài chính'}
                              </Badge>
                            </div>
                            <p className="text-[10px] text-muted-foreground line-clamp-2 leading-relaxed">
                              {wm.description}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="description" className="text-xs font-semibold">
                    {t('guestOnboarding.description')}
                  </Label>
                  <textarea
                    id="description"
                    name="description"
                    className="flex min-h-[64px] w-full rounded-md border border-input bg-background px-3 py-2 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                    placeholder={t('guestOnboarding.descriptionPlaceholder')}
                    value={formData.description}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                  />
                </div>
              </CardContent>
              <CardFooter>
                <Button 
                  type="submit" 
                  className="w-full h-12" 
                  disabled={isSubmitting || !formData.company_name}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('guestOnboarding.submitting')}
                    </>
                  ) : (
                    t('guestOnboarding.submitBtn')
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground mt-8">
          CTS ERP © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  )
}

