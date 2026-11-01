import { useState, useEffect, useRef } from 'react'
import {
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Users,
  Check,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import { CurrencyInput } from '@/components/ui/currency-input'
import { useToast } from '@/hooks/useToast'
import { getOrders } from '@/api/orders'
import { getCustomers, type Customer } from '@/api/customers'
import { createInvoice } from '@/api/invoices'
import { getTenantEInvoiceConfig } from '@/api/einvoiceConfig'
import { publishEInvoiceToMisa } from '@/api/einvoiceService'
import { TAX_RATE_OPTIONS, EINVOICE_PROVIDER_OPTIONS } from '@/lib/constants'

interface InvoiceFormModalProps {
  open?: boolean
  isOpen?: boolean
  onClose: () => void
  onSuccess: () => void
  initialOrderId?: string
}

export function InvoiceFormModal({
  open,
  isOpen,
  onClose,
  onSuccess,
  initialOrderId,
}: InvoiceFormModalProps) {
  const modalOpen = open ?? isOpen ?? false
  const { toast } = useToast()
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1)
  const [orders, setOrders] = useState<any[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false)
  const customerDropdownRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Step 1: Customer & Linked Order
  const [selectedOrderId, setSelectedOrderId] = useState('')
  const [buyerCompanyName, setBuyerCompanyName] = useState('')
  const [buyerTaxId, setBuyerTaxId] = useState('')
  const [buyerAddress, setBuyerAddress] = useState('')
  const [buyerEmail, setBuyerEmail] = useState('')

  // Step 2: Amount & Tax Details
  const [totalAmount, setTotalAmount] = useState<number>(0)
  const [taxRate, setTaxRate] = useState<number>(8)

  // Step 3: E-Invoice & Dates
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [einvoiceSeries, setEinvoiceSeries] = useState('1C26TML')
  const [provider, setProvider] = useState('MISA meInvoice')
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10))
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')
  const [misaConfig, setMisaConfig] = useState<any | null>(null)
  const [autoSignMisa, setAutoSignMisa] = useState(true)

  // Close customer dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        customerDropdownRef.current &&
        !customerDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCustomerDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const applyOrderData = (ord: any) => {
    setSelectedOrderId(ord.id)
    setBuyerCompanyName(ord.customer?.name || '')
    setBuyerTaxId(ord.customer?.tax_id || '')
    setBuyerAddress(ord.customer?.address || '')
    setBuyerEmail(ord.customer?.email || '')
    setTotalAmount(Number(ord.total_amount) || 0)
  }

  useEffect(() => {
    if (!modalOpen) return

    async function loadData() {
      try {
        setLoading(true)
        const [ordersData, customersData, einvoiceCfg] = await Promise.all([
          getOrders(),
          getCustomers(),
          getTenantEInvoiceConfig(),
        ])
        setOrders(ordersData || [])
        setCustomers(customersData || [])
        if (einvoiceCfg) {
          setMisaConfig(einvoiceCfg)
          if (einvoiceCfg.invoice_series) {
            setEinvoiceSeries(einvoiceCfg.invoice_series)
          }
        }

        if (initialOrderId) {
          const ord = (ordersData || []).find((o: any) => o.id === initialOrderId)
          if (ord) {
            applyOrderData(ord)
          }
        }
      } catch (err: unknown) {
        console.error(err)
        toast.error('Không thể tải danh sách đơn hàng hoặc khách hàng.')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [modalOpen, initialOrderId])

  useEffect(() => {
    if (modalOpen) {
      setCurrentStep(1)
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      const randomSuffix = Math.floor(1000 + Math.random() * 9000)
      setInvoiceNumber(`HD-${todayStr}-${randomSuffix}`)
      if (!initialOrderId) {
        setSelectedOrderId('')
        setBuyerCompanyName('')
        setBuyerTaxId('')
        setBuyerAddress('')
        setBuyerEmail('')
        setTotalAmount(0)
      }
      setTaxRate(8)
      setProvider('MISA meInvoice')
      setIssueDate(new Date().toISOString().slice(0, 10))
      setDueDate('')
      setNotes('')
      setIsCustomerDropdownOpen(false)
    }
  }, [modalOpen, initialOrderId])

  const handleOrderChange = (orderId: string) => {
    setSelectedOrderId(orderId)
    const ord = orders.find((o) => o.id === orderId)
    if (ord) {
      applyOrderData(ord)
    }
  }

  const handleSelectCustomer = (cust: Customer) => {
    setBuyerCompanyName(cust.name)
    setBuyerTaxId(cust.tax_id || '')
    setBuyerAddress(cust.address || '')
    setBuyerEmail(cust.email || '')
    setIsCustomerDropdownOpen(false)
  }

  const filteredCustomers = customers.filter((c) => {
    if (!buyerCompanyName.trim()) return true
    const q = buyerCompanyName.toLowerCase()
    return (
      c.name.toLowerCase().includes(q) ||
      (c.code && c.code.toLowerCase().includes(q)) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.tax_id && c.tax_id.toLowerCase().includes(q))
    )
  })

  const taxAmount = Math.round((totalAmount * taxRate) / 100)
  const grandTotal = totalAmount + taxAmount

  const selectedOrder = orders.find((o) => o.id === selectedOrderId)
  const mappedOrderItems = (selectedOrder?.order_items || []).map((item: any) => {
    const qty = Number(item.quantity) || 1
    const price = Number(item.unit_price) || 0
    const lineAmt = Number(item.line_total) || qty * price
    return {
      itemName: item.product?.name || 'Than nhiên liệu đốt',
      unitName: item.product?.unit || 'Bao',
      quantity: qty,
      unitPrice: price,
      amount: lineAmt,
      taxRate,
    }
  })

  const handleNextStep = () => {
    if (currentStep === 1) {
      if (!buyerCompanyName.trim()) {
        toast.error('Vui lòng nhập tên đơn vị mua hàng / đối tác!')
        return
      }
      setCurrentStep(2)
    } else if (currentStep === 2) {
      if (totalAmount <= 0) {
        toast.error('Vui lòng nhập số tiền hàng trước thuế lớn hơn 0!')
        return
      }
      setCurrentStep(3)
    }
  }

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3)
    }
  }

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!buyerCompanyName.trim()) {
      toast.error('Vui lòng nhập tên đơn vị mua hàng!')
      setCurrentStep(1)
      return
    }

    if (totalAmount <= 0) {
      toast.error('Vui lòng nhập số tiền hàng hợp lệ!')
      setCurrentStep(2)
      return
    }

    setSubmitting(true)
    try {
      const created = await createInvoice({
        order_id: selectedOrderId || null,
        invoice_number: invoiceNumber,
        buyer_company_name: buyerCompanyName.trim(),
        buyer_tax_id: buyerTaxId.trim() || null,
        buyer_address: buyerAddress.trim() || null,
        total_amount: grandTotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        einvoice_provider: provider,
        einvoice_series: einvoiceSeries,
        einvoice_status: autoSignMisa ? 'issued' : 'not_issued',
        issue_date: issueDate,
        due_date: dueDate || null,
        status: 'issued',
        notes: notes || null,
      })

      if (autoSignMisa && created?.id) {
        toast.info('Đang kết nối MISA meInvoice & Ký số qua eSign Cloud...')
        try {
          const pubRes = await publishEInvoiceToMisa({
            invoiceId: created.id,
            orderId: selectedOrderId || null,
            invoiceNumber,
            buyerCompanyName: buyerCompanyName.trim(),
            buyerTaxId: buyerTaxId.trim() || null,
            buyerAddress: buyerAddress.trim() || null,
            buyerEmail: buyerEmail.trim() || null,
            totalAmount: grandTotal,
            taxRate,
            taxAmount,
            notes: notes || null,
            items: mappedOrderItems.length > 0 ? mappedOrderItems : undefined,
          })
          toast.success(pubRes.message || 'Phát hành HĐĐT MISA thành công!')
        } catch (pubErr: any) {
          console.warn('E-Invoice issuance error:', pubErr)
          toast.warning(`Đã tạo hóa đơn nội bộ, ký số MISA tạm thời: ${pubErr.message || 'Không thể kết nối'}`)
        }
      } else {
        toast.success('Lập hóa đơn thành công!')
      }

      onSuccess()
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể tạo hóa đơn.')
    } finally {
      setSubmitting(false)
    }
  }

  const stepTitles = [
    { num: 1, title: 'Đơn Vị Mua Hàng', desc: 'Chọn đơn bán hoặc nhập đối tác' },
    { num: 2, title: 'Doanh Thu & Thuế', desc: 'Khai báo tiền hàng và GTGT' },
    { num: 3, title: 'Phát Hành HĐĐT', desc: 'Chọn đơn vị phát hành & số hóa đơn' },
  ]

  return (
    <Modal
      open={modalOpen}
      isOpen={modalOpen}
      onClose={onClose}
      maxWidth="3xl"
      title="Lập Hóa Đơn Bán Hàng & HĐĐT"
      description="Quy trình 3 bước lập hóa đơn tài chính chuẩn kết nối cổng Cơ quan Thuế"
    >
      <div className="space-y-6">
        {/* Step Indicator Header */}
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-muted/60 border border-border/80">
          {stepTitles.map((s) => {
            const isActive = currentStep === s.num
            const isCompleted = currentStep > s.num
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num === 1) setCurrentStep(1)
                  else if (s.num === 2 && buyerCompanyName.trim()) setCurrentStep(2)
                  else if (s.num === 3 && buyerCompanyName.trim() && totalAmount > 0) setCurrentStep(3)
                }}
                className={`flex items-center gap-2.5 p-2 rounded-lg text-left transition-all ${
                  isActive
                    ? 'bg-background shadow-sm text-foreground'
                    : isCompleted
                    ? 'text-primary hover:bg-background/50'
                    : 'text-muted-foreground opacity-60'
                }`}
              >
                <div
                  className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : isCompleted
                      ? 'bg-primary/20 text-primary'
                      : 'bg-muted-foreground/20 text-muted-foreground'
                  }`}
                >
                  {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : s.num}
                </div>
                <div className="hidden sm:block overflow-hidden">
                  <p className="text-xs font-bold truncate leading-tight">{s.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{s.desc}</p>
                </div>
              </button>
            )
          })}
        </div>

        {/* Form Body by Step */}
        <div className="min-h-[280px]">
          {/* STEP 1 */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Linked Order Option */}
              <div className="space-y-1.5 p-3.5 rounded-xl border border-border/80 bg-muted/20">
                <Label htmlFor="linkedOrder" className="text-xs font-semibold flex items-center justify-between">
                  <span>Liên kết đơn bán hàng xuất kho (Tự động nạp dữ liệu)</span>
                  <span className="text-[11px] font-normal text-muted-foreground">Tùy chọn</span>
                </Label>
                <select
                  id="linkedOrder"
                  value={selectedOrderId}
                  onChange={(e) => handleOrderChange(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary h-9"
                  title="Chọn đơn bán hàng để tự động điền đối tác mua và tổng tiền"
                >
                  <option value="">-- Lập hóa đơn độc lập (Không gắn đơn hàng) --</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.order_number} — {o.customer?.name} ({Number(o.total_amount || 0).toLocaleString('vi-VN')} đ)
                    </option>
                  ))}
                </select>
              </div>

              {/* Buyer info fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 sm:col-span-2 relative" ref={customerDropdownRef}>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="buyerName" className="text-xs font-semibold">
                      Tên Đơn Vị Mua Hàng / Doanh Nghiệp / Khách Hàng <span className="text-destructive">*</span>
                    </Label>
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Users className="h-3 w-3 text-primary" /> Chọn từ danh mục hoặc nhập mới
                    </span>
                  </div>

                  <div className="relative">
                    <Input
                      id="buyerName"
                      value={buyerCompanyName}
                      onChange={(e) => {
                        setBuyerCompanyName(e.target.value)
                        setIsCustomerDropdownOpen(true)
                      }}
                      onFocus={() => setIsCustomerDropdownOpen(true)}
                      placeholder="Gõ để tìm nhanh trong danh sách hoặc nhập tên khách hàng mới..."
                      className="h-9 text-xs sm:text-sm font-medium pr-16"
                      required
                      autoComplete="off"
                    />
                    <div className="absolute right-1 top-0 bottom-0 flex items-center gap-0.5 pr-1">
                      {buyerCompanyName && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setBuyerCompanyName('')
                            setIsCustomerDropdownOpen(true)
                          }}
                          className="h-6 w-6 flex items-center justify-center text-muted-foreground hover:text-foreground text-sm rounded hover:bg-muted/80 transition-colors"
                          title="Xóa nhanh"
                        >
                          ✕
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsCustomerDropdownOpen((prev) => !prev)}
                        className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground rounded hover:bg-muted/80 transition-colors"
                        title="Xem danh sách khách hàng"
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isCustomerDropdownOpen ? 'rotate-180 text-primary' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Customer Suggestion Dropdown */}
                  {isCustomerDropdownOpen && (
                    <div className="absolute z-50 left-0 right-0 top-[100%] mt-1 max-h-60 overflow-y-auto rounded-xl border border-border bg-popover shadow-xl animate-in fade-in-50 zoom-in-95 divide-y divide-border/40">
                      <div className="p-2 bg-muted/40 px-3 flex items-center justify-between text-[11px] text-muted-foreground font-medium">
                        <span className="flex items-center gap-1.5 font-semibold text-foreground/80">
                          <Users className="h-3.5 w-3.5 text-primary" />
                          Danh sách khách hàng ({filteredCustomers.length})
                        </span>
                        <span className="text-[10px] text-muted-foreground">Tự động nạp MST & Địa chỉ</span>
                      </div>
                      {filteredCustomers.length === 0 ? (
                        <div className="p-4 text-center text-xs text-muted-foreground">
                          Không tìm thấy khách hàng khớp từ khóa. Bạn có thể tiếp tục sử dụng tên vừa nhập.
                        </div>
                      ) : (
                        <div className="p-1 space-y-0.5">
                          {filteredCustomers.map((cust) => {
                            const isSelected = buyerCompanyName.trim() === cust.name.trim()
                            return (
                              <button
                                key={cust.id}
                                type="button"
                                onClick={() => handleSelectCustomer(cust)}
                                className={`w-full text-left px-3 py-2 rounded-lg transition-all flex items-start justify-between gap-2 hover:bg-accent/70 ${
                                  isSelected
                                    ? 'bg-primary/10 border border-primary/20 text-foreground font-semibold'
                                    : 'text-foreground/90'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <p className="text-xs font-semibold text-foreground truncate">{cust.name}</p>
                                    {cust.code && (
                                      <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-muted text-muted-foreground shrink-0">
                                        {cust.code}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11px] text-muted-foreground font-normal">
                                    {cust.tax_id && (
                                      <span>
                                        MST: <strong className="font-mono text-foreground/85">{cust.tax_id}</strong>
                                      </span>
                                    )}
                                    {cust.phone && <span>SĐT: {cust.phone}</span>}
                                    {cust.address && (
                                      <span className="truncate max-w-[200px]" title={cust.address}>
                                        Đ/C: {cust.address}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {isSelected && (
                                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                )}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="taxId" className="text-xs font-semibold">
                    Mã Số Thuế (MST)
                  </Label>
                  <Input
                    id="taxId"
                    value={buyerTaxId}
                    onChange={(e) => setBuyerTaxId(e.target.value)}
                    placeholder="0301234567"
                    className="h-9 text-xs sm:text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="address" className="text-xs font-semibold">
                    Địa Chỉ Trụ Sở Doanh Nghiệp
                  </Label>
                  <Input
                    id="address"
                    value={buyerAddress}
                    onChange={(e) => setBuyerAddress(e.target.value)}
                    placeholder="Địa chỉ xuất hóa đơn GTGT đăng ký thuế..."
                    className="h-9 text-xs sm:text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold">
                    Email Nhận HĐĐT
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="ketoan@company.com"
                    className="h-9 text-xs sm:text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="totalAmount" className="text-xs font-semibold">
                    Tiền Hàng Trước Thuế (VNĐ) <span className="text-destructive">*</span>
                  </Label>
                  <CurrencyInput
                    id="totalAmount"
                    value={totalAmount}
                    onChange={(val) => setTotalAmount(val)}
                    placeholder="Nhập số tiền..."
                    className="h-9 text-sm font-bold"
                    title="Nhập số tiền hàng hóa trước thuế GTGT"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Tự động định dạng phân cách hàng nghìn (VD: 1.000.000 đ)
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="taxRateSelect" className="text-xs font-semibold">
                    Thuế Suất GTGT (%)
                  </Label>
                  <select
                    id="taxRateSelect"
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs sm:text-sm font-medium focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
                  >
                    {TAX_RATE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-muted-foreground">
                    Theo quy định chính sách thuế đối với nhóm hàng hóa hiện hành
                  </p>
                </div>
              </div>

              {/* Linked Order Items Preview */}
              {mappedOrderItems.length > 0 && (
                <div className="rounded-xl border border-border/80 overflow-hidden bg-muted/20">
                  <div className="px-3 py-2 bg-muted/50 border-b border-border/60 flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      Chi tiết dòng hàng đồng bộ sang MISA meInvoice ({mappedOrderItems.length} mặt hàng)
                    </span>
                    <span className="font-mono text-[11px] text-primary font-semibold">
                      {selectedOrder?.order_number}
                    </span>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-border/40 text-xs">
                    {mappedOrderItems.map((it: any, idx: number) => (
                      <div key={idx} className="px-3 py-1.5 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="text-muted-foreground mr-1.5">{idx + 1}.</span>
                          <span className="font-medium text-foreground">{it.itemName}</span>
                          <span className="text-muted-foreground ml-1.5">
                            ({it.quantity} {it.unitName} × {it.unitPrice.toLocaleString('vi-VN')} đ)
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-foreground shrink-0">
                          {it.amount.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Visual Calculation Summary */}
              <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-2.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Tiền hàng chưa thuế:</span>
                  <span className="font-mono font-bold text-foreground">
                    {totalAmount.toLocaleString('vi-VN')} đ
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Tiền thuế GTGT ({taxRate}%):</span>
                  <span className="font-mono font-semibold text-primary">
                    + {taxAmount.toLocaleString('vi-VN')} đ
                  </span>
                </div>
                <div className="pt-2 border-t border-primary/20 flex justify-between items-center text-sm font-bold">
                  <span className="text-foreground">Tổng Thanh Toán Hóa Đơn:</span>
                  <span className="text-base text-primary font-mono font-extrabold">
                    {grandTotal.toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="invNum" className="text-xs font-semibold">
                    Số Hóa Đơn <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="invNum"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="h-9 font-mono text-xs font-bold"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="invSeries" className="text-xs font-semibold">
                    Ký Hiệu Mẫu Số
                  </Label>
                  <Input
                    id="invSeries"
                    value={einvoiceSeries}
                    onChange={(e) => setEinvoiceSeries(e.target.value)}
                    className="h-9 font-mono text-xs font-bold"
                    placeholder="VD: 1C26TML"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="invProvider" className="text-xs font-semibold">
                    Nhà Cung Cấp HĐĐT
                  </Label>
                  <select
                    id="invProvider"
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
                  >
                    {EINVOICE_PROVIDER_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="issueDate" className="text-xs font-semibold">
                    Ngày Phát Hành
                  </Label>
                  <Input
                    id="issueDate"
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dueDate" className="text-xs font-semibold">
                    Hạn Thanh Toán (Nếu có)
                  </Label>
                  <Input
                    id="dueDate"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notes" className="text-xs font-semibold">
                  Ghi Chú Chứng Từ
                </Label>
                <Input
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Phương thức thanh toán: Chuyển khoản hoặc tiền mặt..."
                  className="h-9 text-xs"
                />
              </div>

              {/* MISA meInvoice & Cloud eSign Banner */}
              <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Ký số & Phát hành qua MISA meInvoice v2
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {misaConfig
                          ? `MST: ${misaConfig.tax_code} • Ký hiệu: ${misaConfig.invoice_series || einvoiceSeries} • ${misaConfig.is_sandbox ? 'Sandbox Thử nghiệm' : 'Production Ký Thật'}`
                          : 'Cổng MISA eSign Cloud HSM sẵn sàng kết nối'}
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSignMisa}
                      onChange={(e) => setAutoSignMisa(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                  </label>
                </div>
                {autoSignMisa && (
                  <p className="text-[11px] text-primary/90 flex items-center gap-1.5 pt-1 border-t border-primary/10">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                    Hệ thống sẽ tự động gọi MISA eSign Cloud HSM ký số và xin cấp mã từ Tổng Cục Thuế
                  </p>
                )}
              </div>

              {/* Review summary preview */}
              <div className="p-3.5 rounded-xl border bg-muted/30 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Đối tác nhận:</span>
                  <span className="font-semibold text-foreground">{buyerCompanyName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tổng tiền thanh toán:</span>
                  <span className="font-bold text-primary font-mono">{grandTotal.toLocaleString('vi-VN')} đ</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cổng HĐĐT:</span>
                  <span className="font-medium">{provider}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Wizard Footer Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-border/80">
          <div>
            {currentStep > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrevStep}
                disabled={submitting}
                className="gap-1.5 cursor-pointer"
                title="Quay lại bước trước"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay Lại
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={submitting}
              className="cursor-pointer"
              title="Hủy bỏ và đóng hộp thoại"
            >
              Hủy Bỏ
            </Button>

            {currentStep < 3 ? (
              <Button
                type="button"
                size="sm"
                onClick={handleNextStep}
                className="gap-1.5 shadow-sm font-semibold cursor-pointer"
                title="Chuyển sang bước tiếp theo"
              >
                Tiếp Tục
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => handleSubmit()}
                disabled={submitting}
                className="gap-1.5 shadow-sm font-semibold cursor-pointer"
                title="Xác nhận hoàn tất và phát hành hóa đơn điện tử"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Đang phát hành...' : 'Phát Hành Hóa Đơn'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
