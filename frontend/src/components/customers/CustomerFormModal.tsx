import { useState, useEffect } from 'react'
import { MapPin, ExternalLink, Upload, Users, Building, Phone, FileText, Image as ImageIcon, DollarSign } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/hooks/useToast'
import {
  type Customer,
  createCustomer,
  updateCustomer,
  uploadCustomerAvatar,
} from '@/api/customers'
import { BUSINESS_TYPE_OPTIONS, BUSINESS_TYPES } from '@/lib/constants'

export { BUSINESS_TYPES, BUSINESS_TYPE_OPTIONS }

interface CustomerFormModalProps {
  isOpen: boolean
  onClose: () => void
  customer?: Customer | null
  onSuccess: () => void
}

export function CustomerFormModal({
  isOpen,
  onClose,
  customer,
  onSuccess,
}: CustomerFormModalProps) {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState<'info' | 'delivery' | 'tax'>('info')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  // Form states
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [businessType, setBusinessType] = useState('Nhà hàng / Quán nướng BBQ')
  const [contactPerson, setContactPerson] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [googleMapsUrl, setGoogleMapsUrl] = useState('')
  const [latitude, setLatitude] = useState<number | ''>('')
  const [longitude, setLongitude] = useState<number | ''>('')
  const [deliveryNotes, setDeliveryNotes] = useState('')
  const [creditLimit, setCreditLimit] = useState(50000000)
  const [taxId, setTaxId] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')

  useEffect(() => {
    if (customer) {
      setCode(customer.code || '')
      setName(customer.name)
      setBusinessType(customer.business_type || 'Nhà hàng / Quán nướng BBQ')
      setContactPerson(customer.contact_person || '')
      setPhone(customer.phone || '')
      setEmail(customer.email || '')
      setAddress(customer.address || '')
      setGoogleMapsUrl(customer.google_maps_url || '')
      setLatitude(customer.latitude !== null ? customer.latitude : '')
      setLongitude(customer.longitude !== null ? customer.longitude : '')
      setDeliveryNotes(customer.delivery_notes || '')
      setCreditLimit(Number(customer.credit_limit) || 0)
      setTaxId(customer.tax_id || '')
      setAvatarUrl(customer.avatar_url || '')
    } else {
      setCode(`KH-${Math.floor(1000 + Math.random() * 9000)}`)
      setName('')
      setBusinessType('Nhà hàng / Quán nướng BBQ')
      setContactPerson('')
      setPhone('')
      setEmail('')
      setAddress('')
      setGoogleMapsUrl('')
      setLatitude('')
      setLongitude('')
      setDeliveryNotes('')
      setCreditLimit(50000000)
      setTaxId('')
      setAvatarUrl('')
    }
    setActiveTab('info')
  }, [customer, isOpen])

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      const publicUrl = await uploadCustomerAvatar(file)
      setAvatarUrl(publicUrl)
      toast.success('Tải ảnh đại diện khách hàng thành công!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Tải ảnh thất bại')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên khách hàng / đơn vị!')
      setActiveTab('info')
      return
    }

    setLoading(true)
    try {
      const payload = {
        code: code.trim().toUpperCase() || null,
        name: name.trim(),
        business_type: businessType,
        contact_person: contactPerson.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        google_maps_url: googleMapsUrl.trim() || null,
        latitude: latitude !== '' ? Number(latitude) : null,
        longitude: longitude !== '' ? Number(longitude) : null,
        delivery_notes: deliveryNotes.trim() || null,
        credit_limit: Number(creditLimit) || 0,
        tax_id: taxId.trim() || null,
        avatar_url: avatarUrl || null,
      }

      if (customer) {
        await updateCustomer(customer.id, payload)
        toast.success(`Cập nhật thông tin "${name}" thành công!`)
      } else {
        await createCustomer(payload)
        toast.success(`Đã thêm mới đối tác "${name}" vào hệ thống!`)
      }

      onSuccess()
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Đã có lỗi xảy ra.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="3xl"
      icon={<Building className="h-5 w-5" />}
      title={customer ? 'Chỉnh Sửa Thông Tin Khách Hàng' : 'Thêm Khách Hàng & Đối Tác Mới'}
      description="Quản lý địa chỉ giao hàng, định vị bản đồ và hạn mức thanh toán công nợ"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
            title="Đóng hộp thoại mà không lưu"
          >
            Hủy bỏ
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={loading || uploading}
            className="gap-2 shadow-sm font-semibold"
            title="Lưu hồ sơ khách hàng vào hệ thống"
          >
            {loading ? 'Đang lưu...' : customer ? 'Cập Nhật Thay Đổi' : 'Lưu Khách Hàng'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step Tabs Navigation */}
        <div className="flex border-b border-border/80 pb-px">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'info'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            title="Điền tên đơn vị, loại hình kinh doanh và người liên hệ"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">1</span>
            Thông Tin Cơ Bản
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('delivery')}
            className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'delivery'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            title="Cài đặt địa chỉ giao hàng, link Google Maps và giờ cấm tải"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">2</span>
            Địa Chỉ & Bản Đồ
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tax')}
            className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-all flex items-center justify-center gap-2 ${
              activeTab === 'tax'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            title="Cài đặt mã số thuế và hạn mức tín dụng công nợ"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">3</span>
            Thuế & Công Nợ
          </button>
        </div>

        {/* Tab 1: Basic Information */}
        {activeTab === 'info' && (
          <div className="space-y-4 animate-in fade-in-50 duration-200">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="custName" className="font-semibold text-xs">
                  Tên khách hàng / Đơn vị <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="custName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Chuỗi Nhà Hàng BBQ Gogi, Đại Lý Hoàng Nam..."
                  className="font-medium text-sm"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custCode" className="font-semibold text-xs">
                  Mã khách hàng
                </Label>
                <Input
                  id="custCode"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="KH-001"
                  className="font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {/* Business Type Dropdown */}
              <div className="space-y-1.5">
                <Label htmlFor="custBusinessType" className="font-semibold text-xs">
                  Loại hình kinh doanh
                </Label>
                <Select
                  id="custBusinessType"
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                >
                  {BUSINESS_TYPE_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custContactPerson" className="font-semibold text-xs">
                  Người phụ trách / Đại diện
                </Label>
                <Input
                  id="custContactPerson"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Họ tên quản lý hoặc đầu mối nhận hàng..."
                  className="text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="custPhone" className="font-semibold text-xs">
                  Số điện thoại liên hệ
                </Label>
                <Input
                  id="custPhone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xx..."
                  className="text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custEmail" className="font-semibold text-xs">
                  Email nhận hóa đơn & báo giá
                </Label>
                <Input
                  id="custEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ketoan@doanhnghiep.vn"
                  className="text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Delivery & Map Location */}
        {activeTab === 'delivery' && (
          <div className="space-y-4 animate-in fade-in-50 duration-200">
            <div className="space-y-1.5">
              <Label htmlFor="custAddress" className="font-semibold text-xs">
                Địa chỉ chi tiết nhận hàng
              </Label>
              <Input
                id="custAddress"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố..."
                className="text-sm font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="custMapsUrl" className="font-semibold text-xs flex items-center justify-between">
                <span>Liên kết Google Maps vị trí</span>
                <span className="text-[10px] text-muted-foreground">Giúp tài xế bấm vào để mở bản đồ dẫn đường</span>
              </Label>
              <div className="flex gap-2">
                <Input
                  id="custMapsUrl"
                  value={googleMapsUrl}
                  onChange={(e) => setGoogleMapsUrl(e.target.value)}
                  placeholder="Dán link Google Maps (https://maps.app.goo.gl/...)"
                  className="text-xs font-mono"
                />
                {googleMapsUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(googleMapsUrl, '_blank')}
                    className="gap-1.5 shrink-0 text-xs"
                    title="Mở kiểm tra đường dẫn trên tab mới"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Thử mở Map
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="custDeliveryNotes" className="font-semibold text-xs">
                Ghi chú giao hàng & Khung giờ cấm tải xe hàng
              </Label>
              <textarea
                id="custDeliveryNotes"
                rows={3}
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder="Ví dụ: Cấm xe tải trên 1 tấn từ 06:00-09:00. Bốc dỡ hàng tại kho sau nhà. Gọi trước 30 phút..."
                className="w-full rounded-md border border-input bg-background p-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
        )}

        {/* Tab 3: Tax, Credit Limit & Photo */}
        {activeTab === 'tax' && (
          <div className="space-y-4 animate-in fade-in-50 duration-200">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="custTaxId" className="font-semibold text-xs">
                  Mã số thuế (Xuất HĐĐT)
                </Label>
                <Input
                  id="custTaxId"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder="0312345678"
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custCreditLimit" className="font-semibold text-xs flex items-center justify-between">
                  <span>Hạn mức công nợ (VNĐ)</span>
                  <span className="text-[10px] text-muted-foreground">Tối đa cho phép nợ</span>
                </Label>
                <CurrencyInput
                  id="custCreditLimit"
                  value={creditLimit}
                  onChange={(val) => setCreditLimit(val)}
                  className="font-bold text-sm text-primary"
                />
              </div>
            </div>

            {/* Avatar / Storefront image */}
            <div className="space-y-2 pt-2">
              <Label className="font-semibold text-xs">Hình ảnh mặt bằng / Biển hiệu cửa hàng</Label>
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 rounded-xl border border-dashed flex items-center justify-center overflow-hidden bg-muted/40 shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Storefront" className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon className="h-8 w-8 text-muted-foreground/60" />
                  )}
                </div>

                <div className="space-y-1.5 flex-1">
                  <label className="inline-flex">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2 text-xs"
                      disabled={uploading}
                      onClick={() => document.getElementById('custAvatarUpload')?.click()}
                      title="Tải ảnh mặt tiền quán/kho để tài xế dễ nhận diện"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'Đang tải lên...' : 'Tải ảnh mặt tiền'}
                    </Button>
                    <input
                      id="custAvatarUpload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarUpload}
                    />
                  </label>
                  <p className="text-[11px] text-muted-foreground">
                    Ảnh chụp mặt bằng giúp tài xế nhận diện nhanh vị trí bốc dỡ hàng.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
