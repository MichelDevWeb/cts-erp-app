import { useToastStore } from '@/stores/toastStore'
import { toast } from '@/lib/toast'

export function useToast() {
  const toasts = useToastStore((state) => state.toasts)
  const dismissToast = useToastStore((state) => state.dismissToast)
  const clearToasts = useToastStore((state) => state.clearToasts)

  return {
    toasts,
    toast,
    dismiss: dismissToast,
    clear: clearToasts,
  }
}
