import * as React from 'react'
import { cn } from '@/lib/utils'

export interface PageHeaderProps {
  title: string
  badge?: React.ReactNode
  description?: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

/**
 * PageHeader chuẩn hóa tiêu đề trang, huy hiệu, mô tả phụ và cụm nút thao tác
 * theo đúng tỷ lệ chuẩn:
 * - Tiêu đề: text-xl sm:text-2xl font-bold tracking-tight
 * - Mô tả: text-xs text-muted-foreground mt-0.5
 * - Actions: h-8 button components, gap-2
 */
export function PageHeader({
  title,
  badge,
  description,
  subtitle,
  actions,
  className,
}: PageHeaderProps) {
  const effectiveDescription = description || subtitle

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        className
      )}
    >
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          {badge}
        </div>
        {effectiveDescription && (
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {effectiveDescription}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {actions}
        </div>
      )}
    </div>
  )
}
