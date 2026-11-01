import { useTranslation } from 'react-i18next'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Sun, Moon, Monitor, Check } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'
import type { Theme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

interface ThemeToggleProps {
  variant?: 'ghost' | 'outline' | 'default'
  size?: 'default' | 'sm' | 'icon'
  className?: string
  showLabel?: boolean
}

export function ThemeToggle({
  variant = 'ghost',
  size = 'sm',
  className,
  showLabel = false,
}: ThemeToggleProps) {
  const { t } = useTranslation()
  const { theme, setTheme, isDark } = useTheme()

  const options: { value: Theme; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: t('theme.light'), icon: Sun },
    { value: 'dark', label: t('theme.dark'), icon: Moon },
    { value: 'system', label: t('theme.system'), icon: Monitor },
  ]

  const ActiveIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : isDark ? Moon : Sun

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={variant}
          size={size}
          className={cn(
            'flex items-center gap-2 font-medium text-xs md:text-sm h-9 px-2.5 transition-colors',
            className
          )}
          title={t('theme.toggle')}
          aria-label={t('theme.toggle')}
        >
          <ActiveIcon className="h-4 w-4 transition-transform hover:rotate-12" />
          {showLabel && (
            <span className="hidden sm:inline-block font-medium capitalize">
              {t(`theme.${theme}`)}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36 min-w-[8.5rem]">
        {options.map((opt) => {
          const Icon = opt.icon
          const isSelected = theme === opt.value

          return (
            <DropdownMenuItem
              key={opt.value}
              onClick={() => setTheme(opt.value)}
              className="flex items-center justify-between cursor-pointer py-2 px-3 text-xs md:text-sm"
            >
              <div className="flex items-center gap-2">
                <Icon className={cn('h-4 w-4', isSelected ? 'text-primary' : 'text-muted-foreground')} />
                <span className={cn(isSelected && 'font-semibold text-primary')}>
                  {opt.label}
                </span>
              </div>
              {isSelected && (
                <Check className="h-4 w-4 text-primary ml-auto flex-shrink-0" />
              )}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
