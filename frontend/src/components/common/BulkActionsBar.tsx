import { useState } from 'react'
import { Trash2, X, AlertTriangle, CheckSquare, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

interface BulkActionsBarProps {
  selectedCount: number
  entityLabel?: string
  onClear: () => void
  onDelete?: () => Promise<void> | void
  deleteLabel?: string
  isDeleting?: boolean
}

export function BulkActionsBar({
  selectedCount,
  entityLabel = 'mục',
  onClear,
  onDelete,
  deleteLabel,
  isDeleting = false,
}: BulkActionsBarProps) {
  const [showConfirmModal, setShowConfirmModal] = useState(false)

  if (selectedCount === 0) return null

  const handleConfirmDelete = async () => {
    try {
      await onDelete?.()
      setShowConfirmModal(false)
    } catch {
      // lỗi đã được xử lý ở parent component toast
    }
  }

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-foreground/90 text-background dark:bg-card dark:text-foreground shadow-2xl border border-border/60 backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-center gap-2 pr-2 border-r border-background/20 dark:border-border/60 text-xs font-medium">
          <CheckSquare className="h-4 w-4 text-primary" />
          <span>
            Đã chọn <strong className="font-bold text-primary">{selectedCount}</strong> {entityLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            disabled={isDeleting}
            className="h-7 px-2.5 text-xs text-background/80 hover:text-background hover:bg-background/10 dark:text-muted-foreground dark:hover:text-foreground dark:hover:bg-muted/60 cursor-pointer"
          >
            <X className="h-3.5 w-3.5 mr-1" />
            Bỏ chọn
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setShowConfirmModal(true)}
            disabled={isDeleting}
            className="h-7 px-3 text-xs font-semibold gap-1.5 shadow-sm cursor-pointer"
          >
            {isDeleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            {deleteLabel || `Xóa ${selectedCount} mục`}
          </Button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <DialogTitle className="text-center text-lg">
              Xác nhận xóa hàng loạt
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Bạn có chắc chắn muốn xóa vĩnh viễn{' '}
              <strong className="text-destructive font-bold">{selectedCount}</strong> {entityLabel} đã chọn?
              <br />
              <span className="text-[11px] text-amber-600 dark:text-amber-400 mt-2 block font-medium">
                ⚠️ Dữ liệu sau khi xóa sẽ không thể phục hồi lại được.
              </span>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex sm:justify-center gap-2 mt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowConfirmModal(false)}
              disabled={isDeleting}
              className="w-full sm:w-auto text-xs"
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="w-full sm:w-auto text-xs gap-1.5"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Đang xóa...
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  Đồng ý xóa vĩnh viễn
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
