import { useToastStore } from '@/stores/toastStore'
import type { ToastType } from '@/stores/toastStore'

export interface ToastOptions {
  title?: string
  duration?: number
  action?: {
    label: string
    onClick: () => void
  }
}

function show(type: ToastType, message: string, options?: ToastOptions): string {
  return useToastStore.getState().addToast({
    type,
    message,
    title: options?.title,
    duration: options?.duration,
    action: options?.action,
  })
}

export const toast = Object.assign(
  (message: string, options?: ToastOptions) => show('info', message, options),
  {
    success: (message: string, options?: ToastOptions) => show('success', message, options),
    error: (message: string, options?: ToastOptions) => show('error', message, options),
    warning: (message: string, options?: ToastOptions) => show('warning', message, options),
    info: (message: string, options?: ToastOptions) => show('info', message, options),
    dismiss: (id: string) => useToastStore.getState().dismissToast(id),
    clear: () => useToastStore.getState().clearToasts(),

    /**
     * Extracts a user-friendly message from backend/Supabase/API errors and displays an error toast.
     */
    fromError: (error: unknown, defaultMessage = 'Đã có lỗi xảy ra. Vui lòng thử lại.'): string => {
      let message = defaultMessage

      if (typeof error === 'string') {
        message = error
      } else if (error && typeof error === 'object') {
        const err = error as Record<string, unknown>
        if (typeof err.message === 'string' && err.message.trim()) {
          message = err.message
        } else if (typeof err.error_description === 'string' && err.error_description.trim()) {
          message = err.error_description
        } else if (typeof err.details === 'string' && err.details.trim()) {
          message = err.details
        }
      }

      // Friendly translations for common Supabase auth errors
      if (message.includes('Invalid login credentials')) {
        message = 'Email hoặc mật khẩu không chính xác.'
      } else if (message.includes('User already registered')) {
        message = 'Email này đã được đăng ký trong hệ thống.'
      } else if (message.includes('Password should be at least')) {
        message = 'Mật khẩu phải có ít nhất 6 ký tự.'
      } else if (message.includes('Email not confirmed')) {
        message = 'Vui lòng xác nhận email trước khi đăng nhập.'
      } else if (message.includes('rate limit')) {
        message = 'Bạn thao tác quá nhanh. Vui lòng thử lại sau giây lát.'
      }

      return show('error', message, { title: 'Thông báo lỗi' })
    },
  }
)
