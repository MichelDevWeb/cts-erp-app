import * as React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface DataTableWrapperProps {
  loading?: boolean
  loadingText?: string
  loadingMessage?: string
  empty?: boolean
  emptyIcon?: React.ReactNode
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: React.ReactNode
  children: React.ReactNode
  className?: string
}

/**
 * DataTableWrapper: Khung bao bọc bảng dữ liệu chuẩn:
 * - Card: border-border/80 shadow-2xs overflow-hidden
 * - Padding Header Th: px-3 py-2
 * - Padding Body Td: px-3 py-2.5
 * - Font Size: text-xs
 * - Hỗ trợ sẵn Empty State & Loading State
 */
export function DataTableWrapper({
  loading,
  loadingText,
  loadingMessage,
  empty,
  emptyIcon,
  emptyTitle = 'Không tìm thấy dữ liệu',
  emptyDescription = 'Chưa có bản ghi nào phù hợp với điều kiện tìm kiếm.',
  emptyAction,
  children,
  className,
}: DataTableWrapperProps) {
  const effectiveLoadingText = loadingMessage || loadingText || 'Đang tải dữ liệu...'

  if (loading) {
    return (
      <Card className="border-border/80 shadow-2xs overflow-hidden">
        <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
          <RefreshCw className="h-7 w-7 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">{effectiveLoadingText}</p>
        </div>
      </Card>
    )
  }

  if (empty) {
    return (
      <Card className="border-dashed border-border shadow-2xs">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center space-y-3">
          {emptyIcon && (
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              {emptyIcon}
            </div>
          )}
          <div className="max-w-md space-y-1">
            <h3 className="text-base font-semibold text-foreground">{emptyTitle}</h3>
            <p className="text-xs text-muted-foreground">{emptyDescription}</p>
          </div>
          {emptyAction && <div className="pt-2">{emptyAction}</div>}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={cn('border-border/80 shadow-2xs overflow-hidden', className)}>
      <div className="overflow-x-auto">{children}</div>
    </Card>
  )
}
