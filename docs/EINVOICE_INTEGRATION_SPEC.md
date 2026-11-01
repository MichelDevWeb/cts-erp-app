# Đặc Tả Kỹ Thuật Tích Hợp Hóa Đơn Điện Tử (E-Invoice Integration Spec)
**Kết nối các đơn vị cung cấp HĐĐT tại Việt Nam: MISA meInvoice, Viettel Sinvoice, VNPT-Invoice**

---

## 1. Mục tiêu & Kiến Trúc Adapter

Hệ thống **CTS ERP** cần hỗ trợ xuất hóa đơn điện tử hợp chuẩn Tổng cục Thuế theo Thông tư 78/2021/TT-BTC và Nghị định 123/2020/NĐ-CP.
Mỗi khách hàng (Tenant) có thể đang sử dụng một nhà cung cấp Hóa đơn điện tử khác nhau. Do đó, hệ thống sử dụng **Adapter Pattern (Mẫu chuyển đổi)** để chuẩn hóa giao tiếp:

```mermaid
graph TD
    ERP[CTS ERP - Invoice Module] --> AdapterInterface[E-Invoice Adapter Interface]
    AdapterInterface --> Misa[MISA meInvoice Adapter]
    AdapterInterface --> Viettel[Viettel S-Invoice Adapter]
    AdapterInterface --> Vnpt[VNPT-Invoice Adapter]
    AdapterInterface --> Mock[Mock Sandbox Adapter - Dùng kiểm thử]

    Misa --> MisaAPI[(MISA Cloud OpenAPI)]
    Viettel --> ViettelAPI[(Viettel Web Service)]
    Vnpt --> VnptAPI[(VNPT REST/SOAP API)]
    Mock --> Memory[(Supabase Mock Database)]
```

---

## 2. Giao Diện Chuẩn (E-Invoice Provider Interface)

Mọi adapter nhà mạng đều phải triển khai chung một interface TypeScript:

```typescript
export interface EInvoiceProviderConfig {
  provider: 'misa_meinvoice' | 'viettel_sinvoice' | 'vnpt_invoice' | 'mock_sandbox'
  apiUrl: string
  appId?: string
  username: string
  password: string
  taxCode: string // Mã số thuế của Tenant
  invoicePattern: string // Mẫu số (VD: 1/001)
  invoiceSerial: string // Ký hiệu (VD: C26TAA)
}

export interface EInvoiceCreationRequest {
  invoiceId: string
  invoiceNumber: string
  issueDate: string
  buyer: {
    name: string
    companyName: string
    taxCode?: string
    address: string
    email?: string
    phone?: string
  }
  items: Array<{
    name: string
    unit: string
    quantity: number
    unitPrice: number
    amount: number
    taxRate: number // 8% hoặc 10%
    taxAmount: number
  }>
  totalAmountBeforeTax: number
  totalTaxAmount: number
  totalAmountAfterTax: number
  paymentMethod: 'cash' | 'transfer' | 'credit'
}

export interface EInvoiceResult {
  success: boolean
  providerInvoiceNumber?: string // Số hóa đơn chính thức (VD: 00000123)
  lookupCode?: string // Mã tra cứu (CQT cấp)
  pdfUrl?: string // URL tải/xem hóa đơn định dạng PDF
  xmlUrl?: string // URL tải file XML gốc
  errorCode?: string
  errorMessage?: string
}

export interface IEInvoiceService {
  createDraftInvoice(request: EInvoiceCreationRequest): Promise<EInvoiceResult>
  issueInvoice(invoiceId: string): Promise<EInvoiceResult> // Ký số & phát hành
  cancelInvoice(invoiceId: string, reason: string): Promise<EInvoiceResult>
  getInvoicePdfUrl(lookupCode: string): Promise<string>
}
```

---

## 3. Đặc Tả Tích Hợp Từng Nhà Cung Cấp

### 3.1 MISA meInvoice (OpenAPI MISA)
- **Cơ chế xác thực**: OAuth 2.0 / Bearer Token thông qua AppId và SecretKey.
- **Endpoint tiêu biểu**:
  - Đăng nhập lấy Token: `POST https://api.meinvoice.vn/v1/auth/token`
  - Tạo và phát hành hóa đơn có mã CQT: `POST https://api.meinvoice.vn/v1/invoices/publish`
  - Tra cứu thông tin hóa đơn: `GET https://api.meinvoice.vn/v1/invoices/{lookupCode}`
- **Ký số**: Hỗ trợ ký số máy chủ HSM (Cloud CA) của MISA, không cần cắm USB Token vật lý vào máy tính.

### 3.2 Viettel Sinvoice
- **Cơ chế xác thực**: HTTP Basic Auth kết hợp mã số thuế và tài khoản dịch vụ Viettel cấp.
- **Endpoint tiêu biểu**:
  - Phát hành hóa đơn nháp: `POST https://sinvoice.viettel.vn/InvoiceAPI/InvoiceWS/createInvoiceDraft`
  - Ký số HSM và phát hành chính thức: `POST https://sinvoice.viettel.vn/InvoiceAPI/InvoiceWS/createOrUpdateInvoiceDraftWithUSBToken`
  - Lấy file PDF hóa đơn: `POST https://sinvoice.viettel.vn/InvoiceAPI/InvoiceWS/getInvoiceRepresentationFile`
- **Mã tra cứu**: Viettel sinh chuỗi tra cứu gồm 10-12 ký tự ngẫu nhiên kèm mã cơ quan thuế.

### 3.3 VNPT-Invoice
- **Cơ chế xác thực**: Web Service Token thông qua Portal VNPT.
- **Endpoint tiêu biểu**:
  - `PublishService.asmx` - Hàm `ImportAndPublishInv`: Tạo và phát hành lập tức.
  - `BusinessService.asmx` - Hàm `downloadInvPDFFactor`: Trả về mảng byte dữ liệu file PDF hóa đơn.

---

## 4. Chế Độ Mock Sandbox (Kiểm Thử Phát Triển)

Trong giai đoạn phát triển và thử nghiệm của CTS ERP khi người dùng chưa đăng ký tài khoản doanh nghiệp với cơ quan thuế:
- Hệ thống kích hoạt **Mock E-Invoice Adapter**.
- Khi người dùng nhấn nút **"Phát hành Hóa đơn điện tử"**:
  - Sinh số hóa đơn giả lập tăng dần (VD: `HD-2026-000145`).
  - Cấp mã tra cứu ngẫu nhiên (VD: `CQT-9F8A2B7C`).
  - Sinh đường dẫn file PDF mẫu hiển thị thông tin than, khối lượng, thuế suất 8%, mã CQT.
  - Cập nhật trạng thái `invoices.einvoice_status = 'issued'`.
- Cho phép đội ngũ phát triển và người dùng kiểm thử toàn diện quy trình trước khi nhập API key sản xuất.

---

## 5. Cấu Hình Bảo Mật (Tenant Settings)
Thông tin kết nối nhà cung cấp hóa đơn điện tử của mỗi doanh nghiệp được mã hóa và lưu tại bảng `public.system_settings`:
- Khóa: `einvoice_config`
- Giá trị:
  ```json
  {
    "provider": "misa_meinvoice",
    "is_sandbox": true,
    "api_url": "https://api-sandbox.meinvoice.vn",
    "app_id": "cts-erp-app",
    "tax_code": "0312345678",
    "username": "ketoan_than@ctserp.vn",
    "password_encrypted": "********",
    "invoice_pattern": "1/001",
    "invoice_serial": "C26TBB"
  }
  ```
Chỉ người dùng có vai trò `admin` mới có quyền xem và cập nhật cấu hình này.
