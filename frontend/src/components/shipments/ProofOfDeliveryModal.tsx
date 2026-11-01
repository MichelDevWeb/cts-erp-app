import { useState, useRef, useEffect } from 'react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { updateShipmentPoD, uploadDeliveryProof } from '@/api/shipments'
import { Camera, Check, RotateCcw, Loader2, AlertCircle, PenLine } from 'lucide-react'

interface ProofOfDeliveryModalProps {
  open: boolean
  onClose: () => void
  shipment: any
  onSuccess: () => void
}

export function ProofOfDeliveryModal({
  open,
  onClose,
  shipment,
  onSuccess,
}: ProofOfDeliveryModalProps) {
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [hasSignature, setHasSignature] = useState(false)
  const [signerName, setSignerName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const isDrawing = useRef(false)

  // Initialize canvas when modal opens
  useEffect(() => {
    if (open) {
      setError(null)
      setPhotoFile(null)
      setPhotoPreview(shipment?.proof_of_delivery_image || null)
      setHasSignature(!!shipment?.signature_url)
      setSignerName(shipment?.order?.customer?.name || '')
      
      setTimeout(() => {
        initCanvas()
      }, 150)
    }
  }, [open, shipment])

  const initCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Set canvas dimensions based on CSS display size for crisp lines
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * 2
    canvas.height = rect.height * 2
    ctx.scale(2, 2)

    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 2.5
    ctx.clearRect(0, 0, rect.width, rect.height)
    setHasSignature(false)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    isDrawing.current = true
    const rect = canvas.getBoundingClientRect()
    ctx.beginPath()
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top)
    canvas.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top)
    ctx.stroke()
    setHasSignature(true)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return
    isDrawing.current = false
    const canvas = canvasRef.current
    if (canvas) {
      canvas.releasePointerCapture(e.pointerId)
    }
  }

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setPhotoFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleClearSignature = () => {
    initCanvas()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!shipment?.id) return

    if (!photoPreview && !photoFile) {
      setError('Vui lòng chụp hoặc tải ảnh hiện trường bãi than đã hạ.')
      return
    }

    if (!hasSignature) {
      setError('Vui lòng thu thập chữ ký nhận của khách hàng hoặc đại diện quán.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // 1. Upload ảnh nghiệm thu
      let photoUrl = photoPreview || ''
      if (photoFile) {
        photoUrl = await uploadDeliveryProof(photoFile, 'proof-photo')
      }

      // 2. Export chữ ký canvas sang image
      let signatureUrl = shipment?.signature_url || ''
      const canvas = canvasRef.current
      if (canvas && hasSignature) {
        const sigDataUrl = canvas.toDataURL('image/png')
        // Convert data URL to blob
        const res = await fetch(sigDataUrl)
        const blob = await res.blob()
        signatureUrl = await uploadDeliveryProof(blob, 'signature')
      }

      // 3. Cập nhật shipment PoD
      await updateShipmentPoD(shipment.id, photoUrl, signatureUrl)

      onSuccess()
      onClose()
    } catch (err: any) {
      console.error('Error saving proof of delivery:', err)
      setError(err.message || 'Không thể lưu biên bản giao nhận. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Biên Bản Bàn Giao & Nghiệm Thu Điện Tử (PoD)"
      description={`Chuyến xe ${shipment?.shipment_number || ''} — Khách nhận: ${shipment?.order?.customer?.name || 'Đang cập nhật'}`}
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Ảnh Nghiệm Thu Bãi Than */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Camera className="h-4 w-4 text-primary" />
              1. Ảnh Chụp Bãi Than Đã Hạ Xuống Kho / Bếp Quán
            </span>
            <span className="text-[11px] text-muted-foreground font-normal">Bắt buộc</span>
          </Label>

          {photoPreview ? (
            <div className="relative rounded-xl border border-border overflow-hidden bg-muted/40 aspect-video max-h-52 flex items-center justify-center">
              <img
                src={photoPreview}
                alt="Ảnh nghiệm thu giao than"
                className="w-full h-full object-cover"
              />
              <label
                htmlFor="photoUpload"
                className="absolute bottom-2 right-2 px-3 py-1.5 bg-background/90 hover:bg-background text-foreground text-xs font-semibold rounded-lg shadow-sm border border-border/80 flex items-center gap-1.5 cursor-pointer backdrop-blur-sm transition-all"
              >
                <Camera className="h-3.5 w-3.5 text-primary" />
                Chụp / Chọn lại
              </label>
            </div>
          ) : (
            <label
              htmlFor="photoUpload"
              className="border-2 border-dashed border-border/80 hover:border-primary/60 rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors bg-muted/20 hover:bg-muted/40"
            >
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <Camera className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">Bấm để chụp ảnh bãi than đã hạ</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Chụp rõ mặt bằng bao than, khối lượng than bàn giao cho quán
                </p>
              </div>
            </label>
          )}

          <input
            id="photoUpload"
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePhotoSelect}
          />
        </div>

        {/* 2. Khung Chữ Ký Cảm Ứng */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <PenLine className="h-4 w-4 text-primary" />
              2. Chữ Ký Xác Nhận Của Đại Diện Nhận Hàng
            </Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearSignature}
              className="h-7 text-[11px] text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Ký Lại
            </Button>
          </div>

          <div className="relative rounded-xl border border-border bg-slate-50 dark:bg-slate-900/50 overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="w-full h-36 cursor-crosshair touch-none"
            />
            {!hasSignature && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <p className="text-xs text-muted-foreground/50 select-none">
                  Ký tên bằng tay hoặc chuột vào khung này
                </p>
              </div>
            )}
            <div className="absolute bottom-2 left-3 pointer-events-none">
              <span className="text-[10px] text-muted-foreground font-mono">
                Người nhận: {signerName || 'Đại diện bên mua'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
            className="cursor-pointer"
          >
            Đóng
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="gap-2 cursor-pointer font-semibold shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang Lưu Nghiệm Thu...
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                Xác Nhận & Hoàn Tất Giao Hàng
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
