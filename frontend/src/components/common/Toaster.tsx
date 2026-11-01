import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useToastStore, type ToastItem, type ToastType } from '@/stores/toastStore'
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const toastConfig: Record<
  ToastType,
  {
    icon: typeof CheckCircle2
    iconClass: string
    badgeBg: string
    accentBorder: string
  }
> = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/60',
    accentBorder: 'border-l-emerald-500',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-rose-600 dark:text-rose-400',
    badgeBg: 'bg-rose-100 dark:bg-rose-950/60',
    accentBorder: 'border-l-rose-500',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-amber-600 dark:text-amber-400',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/60',
    accentBorder: 'border-l-amber-500',
  },
  info: {
    icon: Info,
    iconClass: 'text-blue-600 dark:text-blue-400',
    badgeBg: 'bg-blue-100 dark:bg-blue-950/60',
    accentBorder: 'border-l-blue-500',
  },
}

function ToastElement({ toast }: { toast: ToastItem }) {
  const dismissToast = useToastStore((state) => state.dismissToast)
  const [isPaused, setIsPaused] = useState(false)
  const [progress, setProgress] = useState(100)
  const startTimeRef = useRef(toast.createdAt)
  const remainingTimeRef = useRef(toast.duration ?? 4000)

  const config = toastConfig[toast.type] || toastConfig.info
  const Icon = config.icon

  useEffect(() => {
    if (!toast.duration || toast.duration === Infinity) return

    let animationFrameId: number

    const step = () => {
      if (!isPaused) {
        const elapsed = Date.now() - startTimeRef.current
        const remaining = Math.max(0, remainingTimeRef.current - elapsed)
        const percent = (remaining / (toast.duration ?? 4000)) * 100

        setProgress(percent)

        if (remaining <= 0) {
          dismissToast(toast.id)
          return
        }
      }
      animationFrameId = requestAnimationFrame(step)
    }

    startTimeRef.current = Date.now()
    animationFrameId = requestAnimationFrame(step)

    return () => cancelAnimationFrame(animationFrameId)
  }, [toast.id, toast.duration, isPaused, dismissToast])

  const handleMouseEnter = () => {
    setIsPaused(true)
    const elapsed = Date.now() - startTimeRef.current
    remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed)
  }

  const handleMouseLeave = () => {
    setIsPaused(false)
    startTimeRef.current = Date.now()
  }

  return (
    <div
      role="alert"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cn(
        'pointer-events-auto relative flex flex-col w-full sm:w-[380px] overflow-hidden rounded-xl border border-border/80 border-l-4 bg-card/95 p-4 shadow-xl backdrop-blur-md transition-all duration-200 hover:shadow-2xl',
        config.accentBorder,
        'animate-in fade-in-0 slide-in-from-top-4 sm:slide-in-from-right-4'
      )}
    >
      <div className="flex items-start gap-3">
        {/* Icon Badge */}
        <div
          className={cn(
            'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg',
            config.badgeBg
          )}
        >
          <Icon className={cn('h-5 w-5', config.iconClass)} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pt-0.5 space-y-1">
          {toast.title && (
            <p className="text-sm font-semibold tracking-tight text-foreground line-clamp-1">
              {toast.title}
            </p>
          )}
          <p className="text-sm text-muted-foreground leading-relaxed break-words">
            {toast.message}
          </p>

          {/* Action Button */}
          {toast.action && (
            <div className="pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  toast.action?.onClick()
                  dismissToast(toast.id)
                }}
                className="h-7 px-2.5 text-xs font-medium"
              >
                {toast.action.label}
              </Button>
            </div>
          )}
        </div>

        {/* Dismiss Button */}
        <button
          type="button"
          onClick={() => dismissToast(toast.id)}
          aria-label="Đóng thông báo"
          className="flex-shrink-0 rounded-md p-1 text-muted-foreground/70 hover:text-foreground hover:bg-muted/80 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Subtle Progress Bar */}
      {toast.duration && toast.duration !== Infinity && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-muted/50 overflow-hidden">
          <div
            className={cn(
              'h-full transition-[width] ease-linear duration-75',
              toast.type === 'success' && 'bg-emerald-500',
              toast.type === 'error' && 'bg-rose-500',
              toast.type === 'warning' && 'bg-amber-500',
              toast.type === 'info' && 'bg-blue-500'
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  )
}

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts)

  if (toasts.length === 0 || typeof document === 'undefined') return null

  return createPortal(
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-4 right-4 z-[99999] flex flex-col gap-2.5 max-w-[calc(100vw-2rem)] pointer-events-none sm:top-5 sm:right-5"
    >
      {toasts.map((item) => (
        <ToastElement key={item.id} toast={item} />
      ))}
    </div>,
    document.body
  )
}
