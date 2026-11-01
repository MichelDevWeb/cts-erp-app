import * as React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface PageStatCardProps {
  label: string
  value: React.ReactNode
  unit?: string
  subtext?: string
  subtitle?: string
  icon?: React.ComponentType<{ className?: string }> | React.ReactNode
  iconClassName?: string
  valueClassName?: string
  variant?: 'default' | 'primary' | 'amber' | 'purple' | 'emerald' | 'blue' | 'rose' | string
  className?: string
  onClick?: () => void
}

/**
 * PageStatCard: Thẻ KPI kích thước Dense chuẩn:
 * - Card padding: p-2.5 sm:p-3
 * - Label: text-[10px] uppercase font-semibold
 * - Value: text-lg font-bold leading-tight mt-0.5
 * - Icon Box: h-8 w-8 rounded-lg
 */
export function PageStatCard({
  label,
  value,
  unit,
  subtext,
  subtitle,
  icon,
  iconClassName,
  valueClassName,
  variant = 'default',
  className,
  onClick,
}: PageStatCardProps) {
  const effectiveSubtext = subtext || subtitle

  const variantIconStyles: Record<string, string> = {
    default: 'bg-primary/10 text-primary',
    primary: 'bg-primary/10 text-primary',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    purple: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  }

  const renderIcon = () => {
    if (!icon) return null
    if (React.isValidElement(icon)) {
      return icon
    }
    const IconComponent = icon as React.ComponentType<{ className?: string }>
    return <IconComponent className="h-4 w-4" />
  }

  return (
    <Card
      className={cn(
        'border-border/80 bg-card shadow-2xs transition-all',
        onClick && 'cursor-pointer hover:border-primary/40 hover:bg-muted/20',
        className
      )}
      onClick={onClick}
    >
      <CardContent className="p-2.5 sm:p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider truncate">
            {label}
          </p>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className={cn('text-lg font-bold leading-tight text-foreground truncate', valueClassName)}>
              {value}
            </span>
            {unit && (
              <span className="text-[10px] text-muted-foreground font-normal shrink-0">
                {unit}
              </span>
            )}
          </div>
          {effectiveSubtext && (
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
              {effectiveSubtext}
            </p>
          )}
        </div>

        {icon && (
          <div
            className={cn(
              'h-8 w-8 rounded-lg flex items-center justify-center shrink-0',
              variantIconStyles[variant] || variantIconStyles.default,
              iconClassName
            )}
          >
            {renderIcon()}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
