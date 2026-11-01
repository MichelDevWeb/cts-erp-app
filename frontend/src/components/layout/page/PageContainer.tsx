import * as React from 'react'
import { cn } from '@/lib/utils'

export interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  maxWidth?: 'full' | '7xl' | '6xl' | '5xl'
}

/**
 * PageContainer chuẩn hóa spacing theo quy chuẩn trang Yêu cầu đăng ký:
 * - Thu nhỏ khoảng cách dọc: space-y-3 hoặc space-y-3.5
 * - Chiều rộng mặc định trải rộng w-full để bảng dữ liệu hiển thị tối đa thông tin các cột
 * - Padding đáy gọn gàng: pb-6
 * - Animation mượt mà: animate-in fade-in duration-150
 */
export function PageContainer({
  className,
  children,
  maxWidth = 'full',
  ...props
}: PageContainerProps) {
  const maxWidthClass = {
    full: 'w-full',
    '7xl': 'max-w-7xl mx-auto',
    '6xl': 'max-w-6xl mx-auto',
    '5xl': 'max-w-5xl mx-auto',
  }[maxWidth]

  return (
    <div
      className={cn('space-y-3.5 w-full pb-6 animate-in fade-in duration-150', maxWidthClass, className)}
      {...props}
    >
      {children}
    </div>
  )
}
