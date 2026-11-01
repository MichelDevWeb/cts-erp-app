import { useContext } from 'react'
import { ThemeContext } from '@/contexts/ThemeContext'
import type { Theme, ThemeContextType } from '@/contexts/ThemeContext'

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

export type { Theme, ThemeContextType }

