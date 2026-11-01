import { useState } from 'react'
import { useNavigate, Link, useSearchParams, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Package2, Loader2, AlertCircle, ShieldAlert, Clock, CheckCircle2 } from 'lucide-react'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { toast } from '@/lib/toast'

export function Login() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navState = location.state as { email?: string; registered?: boolean } | null
  const reason = searchParams.get('reason')
  const isRegistered = reason === 'registered' || Boolean(navState?.registered)

  const [email, setEmail] = useState(navState?.email || '')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  
  const { signIn } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setErrorMessage(null)

    const { error, profile } = await signIn(email, password)

    if (error) {
      toast.fromError(error)
      setErrorMessage(error.message)
      setIsLoading(false)
    } else {
      toast.success(t('auth.loginSuccess', 'Đăng nhập thành công!'))
      const hasTenant = Boolean(profile?.tenant_id)
      const isAdmin = profile?.role === 'admin'
      const target = (!hasTenant && !isAdmin) ? '/onboarding' : '/dashboard'
      navigate(target)
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 p-4">
      {/* Top right language and theme switchers */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <ThemeToggle variant="outline" />
        <LanguageSwitcher variant="outline" />
      </div>

      <div className="w-full max-w-md">
        {/* Logo and Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 bg-primary rounded-lg">
              <Package2 className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold tracking-tight">CTS ERP</span>
          </div>
          <p className="text-muted-foreground text-sm">
            {t('auth.appTagline')}
          </p>
        </div>

        {/* Login Card */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-2xl font-semibold">{t('auth.welcomeBack')}</CardTitle>
            <CardDescription>
              {t('auth.signInSubtitle')}
            </CardDescription>
          </CardHeader>
          
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {isRegistered && (
                <div className="flex items-start gap-3 p-3.5 text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg animate-in fade-in duration-200">
                  <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                  <div>
                    <p className="font-semibold">{t('auth.accountCreatedTitle', 'Đăng ký tài khoản thành công!')}</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400/90 mt-0.5">
                      {t('auth.accountCreatedVerify')}
                    </p>
                  </div>
                </div>
              )}

              {reason === 'session_reset' && (
                <div className="flex items-start gap-3 p-3.5 text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg">
                  <ShieldAlert className="h-5 w-5 flex-shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                  <div>
                    <p className="font-semibold">{t('auth.sessionResetTitle')}</p>
                    <p className="text-xs text-amber-700 dark:text-amber-400/90 mt-0.5">
                      {t('auth.sessionResetNotice')}
                    </p>
                  </div>
                </div>
              )}

              {reason === 'session_expired' && (
                <div className="flex items-start gap-3 p-3.5 text-sm text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-lg">
                  <Clock className="h-5 w-5 flex-shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
                  <div>
                    <p className="font-semibold">{t('auth.sessionExpiredTitle')}</p>
                    <p className="text-xs text-blue-700 dark:text-blue-400/90 mt-0.5">
                      {t('auth.sessionExpiredNotice')}
                    </p>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 rounded-lg">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="email">{t('auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={t('auth.emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                  autoComplete="email"
                  className="h-11"
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">{t('auth.password')}</Label>
                  <Link 
                    to="/forgot-password" 
                    className="text-sm text-primary hover:underline"
                  >
                    {t('auth.forgotPassword')}
                  </Link>
                </div>
                <PasswordInput
                  id="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading}
                  autoComplete="current-password"
                  className="h-11"
                />
              </div>
            </CardContent>
            
            <CardFooter className="flex flex-col gap-4">
              <Button 
                type="submit" 
                className="w-full h-11" 
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('auth.signingIn')}
                  </>
                ) : (
                  t('auth.signIn')
                )}
              </Button>
              
              <p className="text-sm text-muted-foreground text-center">
                {t('auth.dontHaveAccount')}{' '}
                <Link to="/register" className="text-primary hover:underline font-medium">
                  {t('auth.signUp')}
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground mt-6">
          {t('common.bySigningInAgree')}
        </p>
      </div>
    </div>
  )
}

