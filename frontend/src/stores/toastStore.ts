import { create } from 'zustand'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastItem {
  id: string
  type: ToastType
  title?: string
  message: string
  duration?: number
  action?: {
    label: string
    onClick: () => void
  }
  createdAt: number
}

interface ToastState {
  toasts: ToastItem[]
  addToast: (toast: Omit<ToastItem, 'id' | 'createdAt'>) => string
  dismissToast: (id: string) => void
  clearToasts: () => void
}

const MAX_TOASTS = 5
const DEFAULT_DURATION = 4000

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],

  addToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const newToast: ToastItem = {
      ...toast,
      id,
      duration: toast.duration ?? DEFAULT_DURATION,
      createdAt: Date.now(),
    }

    set((state) => ({
      toasts: [newToast, ...state.toasts].slice(0, MAX_TOASTS),
    }))

    return id
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }))
  },

  clearToasts: () => {
    set({ toasts: [] })
  },
}))
