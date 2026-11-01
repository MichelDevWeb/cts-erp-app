import * as React from 'react'
import { cn } from '@/lib/utils'

export interface PageFilterBarProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

/**
 * PageFilterBar: Thanh lọc và tìm kiếm chuẩn hóa:
 * - Padding: p-2.5
 * - Bo góc: rounded-xl
 * - Viền & bóng: border border-border/80 shadow-2xs bg-card
 * - Layout: flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5
 */
export function PageFilterBar({ className, children, ...props }: PageFilterBarProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-card p-2.5 rounded-xl border border-border/80 shadow-2xs',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
