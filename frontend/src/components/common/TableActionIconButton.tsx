import * as React from 'react'
import { cn } from '@/lib/utils'

export type TableActionVariant =
  | 'outline'
  | 'ghost'
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'primary'
  | 'amber'
  | 'purple'
  | 'emerald'
  | 'blue'
  | 'rose'

export interface TableActionIconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: React.ComponentType<{ className?: string }> | React.ReactNode
  label: string
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right'
  variant?: TableActionVariant
  colorScheme?: 'default' | 'primary' | 'amber' | 'purple' | 'emerald' | 'blue' | 'rose'
}

/**
 * TableActionIconButton: Nút icon siêu gọn cho các bảng dữ liệu
 * - Kích thước h-7 w-7 tiết kiệm diện tích tối đa cho các cột thông tin
 * - Tooltip hiển thị nhãn & mô tả rõ ràng khi hover
 * - Hỗ trợ các màu sắc nghiệp vụ (amber: bốc than, purple: vận chuyển, emerald: hoàn tất, blue: xác nhận)
 */
export const TableActionIconButton = React.forwardRef<HTMLButtonElement, TableActionIconButtonProps>(
  (
    {
      icon,
      label,
      tooltipSide = 'top',
      variant = 'outline',
      colorScheme,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    // Resolve effective colorScheme: if variant is a color name, use it
    const isNamedColor = ['primary', 'amber', 'purple', 'emerald', 'blue', 'rose'].includes(variant)
    const effectiveColor = colorScheme || (isNamedColor ? (variant as 'primary' | 'amber' | 'purple' | 'emerald' | 'blue' | 'rose') : 'default')

    const colorStyles = {
      default: 'border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50',
      primary: 'border-primary/40 text-primary hover:bg-primary/10',
      amber: 'border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10',
      purple: 'border-purple-500/40 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10',
      emerald: 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10',
      blue: 'border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10',
      rose: 'border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10',
    }[effectiveColor]

    const tooltipPositionStyles = {
      top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
      bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
      left: 'right-full top-1/2 -translate-y-1/2 mr-1.5',
      right: 'left-full top-1/2 -translate-y-1/2 ml-1.5',
    }[tooltipSide]

    // Render icon node whether it's a React component (function/forwardRef) or an already-instantiated element
    const renderIcon = () => {
      if (!icon) return null
      if (React.isValidElement(icon)) {
        return icon
      }
      const IconComponent = icon as React.ComponentType<{ className?: string }>
      return <IconComponent className="h-3.5 w-3.5" />
    }

    return (
      <div className="relative group inline-flex shrink-0">
        <button
          ref={ref}
          type="button"
          title={label}
          disabled={disabled}
          className={cn(
            'h-7 w-7 p-0 inline-flex items-center justify-center rounded-md text-xs transition-all shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 disabled:pointer-events-none',
            variant === 'ghost'
              ? 'text-muted-foreground hover:text-foreground hover:bg-muted/60 border border-transparent hover:border-border/40'
              : colorStyles,
            className
          )}
          {...props}
        >
          {renderIcon()}
        </button>

        {/* Floating Tooltip Bubble */}
        <div
          role="tooltip"
          className={cn(
            'pointer-events-none absolute hidden group-hover:flex items-center justify-center whitespace-nowrap rounded-md bg-popover text-popover-foreground border border-border px-2 py-0.5 text-[11px] font-medium shadow-md z-50 animate-in fade-in zoom-in-95 duration-150',
            tooltipPositionStyles
          )}
        >
          {label}
        </div>
      </div>
    )
  }
)
TableActionIconButton.displayName = 'TableActionIconButton'
