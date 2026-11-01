import * as React from 'react'
import { cn } from '@/lib/utils'

export interface PageStatsGridProps extends React.HTMLAttributes<HTMLDivElement> {
  columns?: 2 | 3 | 4 | 5
  children: React.ReactNode
}

/**
 * PageStatsGrid: Lưới chứa thẻ thống kê KPI chuẩn dense:
 * - Khoảng cách: gap-2.5
 * - Cột linh hoạt (2, 3, 4, 5)
 */
export function PageStatsGrid({
  columns = 4,
  className,
  children,
  ...props
}: PageStatsGridProps) {
  const columnClasses = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
    5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5',
  }

  return (
    <div
      className={cn('grid gap-2.5', columnClasses[columns], className)}
      {...props}
    >
      {children}
    </div>
  )
}
