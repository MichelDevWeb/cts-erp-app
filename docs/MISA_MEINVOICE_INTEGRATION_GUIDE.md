# Hướng Dẫn Tích Hợp Cổng Hóa Đơn Điện Tử MISA meInvoice & Chữ Ký Số MISA eSign

Tài liệu này cung cấp hướng dẫn kỹ thuật chi tiết từng bước cho quản trị viên và đội ngũ lập trình để kết nối hệ thống **CTS ERP** với dịch vụ **MISA meInvoice v2** và chữ ký số đám mây **MISA eSign (Remote Signing HSM)**.

---

## 1. Tổng Quan Kiến Trúc Kết Nối

Nhằm bảo đảm an toàn tuyệt đối cho chữ ký số và tài khoản thuế của doanh nghiệp, hệ thống áp dụng kiến trúc **Server-Side Edge Functions**, không gọi trực tiếp API MISA từ trình duyệt người dùng.

```mermaid
sequenceDiagram
    autonumber
    actor Staff as Kế toán / Thủ kho
    participant UI as CTS ERP Frontend (Wizard 3 bước)
    participant Edge as Supabase Edge Function (issue-misa-invoice)
    participant DB as Supabase PostgreSQL
    participant MISA as Cổng MISA meInvoice v2 API
    participant eSign as Cổng MISA eSign Cloud HSM
    participant CQT as Tổng Cục Thuế (TCT)

    Staff->>UI: Bấm "Ký Số & Phát Hành Hóa Đơn"
    UI->>Edge: POST /functions/v1/issue-misa-invoice (kèm Order ID, Tax Info)
    Edge->>DB: Lấy cấu hình MISA của Tenant (app_id, tax_code, eSign credentials)
    Edge->>MISA: POST /api/v2/auth/token (Lấy Bearer Access Token)
    Edge->>MISA: POST /api/v2/invoices/publish (Đẩy dữ liệu hóa đơn + lệnh ký eSign)
    MISA->>eSign: Xác thực chứng thư số HSM & Ký số hóa đơn
    MISA->>CQT: Gửi hóa đơn xin cấp mã (nếu có mã CQT)
    CQT-->>MISA: Cấp mã CQT (MCCQT)
    MISA-->>Edge: Trả về Số HĐ, MCCQT, Link PDF & Link XML
    Edge->>DB: Cập nhật invoices (status='issued', einvoice_number, einvoice_pdf_url, einvoice_xml_url)
    Edge-->>UI: Báo phát hành thành công (Hiển thị bản thể hiện & Nút in)
```

---

## 2. Các Thông Tin Cần Chuẩn Bị Từ MISA

Sau khi bạn đã đăng ký meInvoice và eSign thành công với đại diện MISA, hãy chuẩn bị các thông số sau:

### 2.1 Thông tin Tài khoản meInvoice
1. **Mã số thuế (Tax Code)**: Mã số thuế của doanh nghiệp (VD: `0312345678`).
2. **Tài khoản đăng nhập meInvoice**: Email hoặc tên đăng nhập quản trị meInvoice.
3. **Mật khẩu meInvoice**: Mật khẩu tài khoản meInvoice (dùng để lấy Bearer Token qua API).
4. **AppID (Mã tích hợp đối tác)**:
   - Được MISA cấp khi đăng ký tích hợp hệ thống bên thứ ba.
   - Thường có dạng chuỗi UUID (VD: `b7d48341-2a1e-4cb8-9b88-18e5e6a98123`).
5. **Mẫu số hóa đơn (Invoice Template)**:
   - Loại hóa đơn: Hóa đơn Giá trị gia tăng (mã `1`).
   - Mẫu số: VD `1/001` hoặc `1C24TML`.
6. **Ký hiệu hóa đơn (Invoice Series)**:
   - Ký hiệu theo Thông tư 78/2021/TT-BTC: VD `C24TML` (C = có mã CQT, 24 = năm 2024, T = hóa đơn điện tử, ML = 2 chữ cái do doanh nghiệp tự đặt).

### 2.2 Thông tin Chữ Ký Số MISA eSign (Cloud HSM)
1. **Tài khoản eSign**: Tên đăng nhập dịch vụ ký số từ xa MISA eSign.
2. **Mã PIN / Mật khẩu ký số**: Mã PIN xác thực khi ký số tài liệu từ xa.
3. **Serial Number Chứng Thư Số**: Số serial của chứng thư số doanh nghiệp đang kích hoạt trên eSign Cloud.

---

## 3. Cấu Trúc Bảng Cấu Hình Trong Database (`tenant_einvoice_configs`)

Hệ thống lưu trữ cấu hình riêng biệt cho từng Tenant:

```sql
CREATE TABLE public.tenant_einvoice_configs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider text DEFAULT 'misa' NOT NULL, -- 'misa' | 'sandbox'
  tax_code text NOT NULL,
  app_id text,
  username text NOT NULL,
  password_hash text NOT NULL,
  invoice_template_code text NOT NULL, -- VD: '1/001'
  invoice_series text NOT NULL, -- VD: 'C24TML'
  esign_type text DEFAULT 'hsm_cloud' NOT NULL, -- 'hsm_cloud' | 'usb_token'
  esign_serial text,
  is_sandbox boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(tenant_id, provider)
);
```

---

## 4. Các Bước Triển Khai Chi Tiết Kế Tiếp

### Bước 1: Kích Hoạt Môi Trường Thử Nghiệm (MISA Sandbox)
- **Đường dẫn API Sandbox của MISA**: `https://testapi.meinvoice.vn`
- Bạn có thể liên hệ tổng đài kỹ thuật MISA xin cấp 1 tài khoản Sandbox để thử nghiệm xuất hóa đơn mẫu trước khi ký thật trên môi trường chính thức (`https://api.meinvoice.vn`).

### Bước 2: Triển Khai Supabase Edge Function `misa-einvoice`
- Mã nguồn Edge Function đã được hoàn thiện tại `supabase/functions/misa-einvoice/index.ts` (hỗ trợ 3 action: `test_connection`, `publish_invoice`, `cancel_invoice`).
- Để deploy lên Supabase Cloud:
  ```bash
  supabase functions deploy misa-einvoice
  ```
- Các bước xử lý tự động bên trong Edge Function:
  1. **Lấy Token xác thực**:
     ```http
     POST https://api.meinvoice.vn/api/v2/auth/token
     Content-Type: application/json

     {
       "username": "your_misa_username",
       "password": "your_misa_password",
       "taxcode": "your_tax_code",
       "appid": "your_app_id"
     }
     ```
     Nhận về: `{ "token": "Bearer eyJhbGciOi...", "expires_in": 86400 }`
  2. **Gửi lệnh phát hành và ký số hóa đơn**:
     ```http
     POST https://api.meinvoice.vn/api/v2/invoices/publish
     Authorization: Bearer <TOKEN>
     Content-Type: application/json

     {
       "RefID": "order-uuid",
       "InvSeries": "C24TML",
       "InvDate": "2026-11-01",
       "BuyerLegalName": "CÔNG TY TNHH NHÀ HÀNG NƯỚNG BBQ",
       "BuyerTaxCode": "0316543210",
       "BuyerAddress": "123 Đường 3/2, Quận 10, TP.HCM",
       "TotalSaleAmount": 15000000,
       "VATRate": 8,
       "VATAmount": 1200000,
       "TotalAmount": 1620000,
       "OriginalItems": [
         {
           "ItemName": "Than ép mùn cưa xuất khẩu BBQ",
           "UnitName": "Bao 10kg",
           "Quantity": 100,
           "UnitPrice": 150000,
           "Amount": 15000000,
           "VATRate": 8
         }
       ]
     }
     ```
  3. **Lưu trữ file PDF & XML**:
     - Tải PDF bản thể hiện từ MISA và lưu trữ vào Supabase Storage bucket `einvoice-docs`.
     - Cập nhật số hóa đơn và mã CQT vào bảng `invoices`.

### Bước 3: Đổi Cờ Sang Production (`is_sandbox = false`)
- Khi kiểm thử trên Sandbox hoàn tất và nhân viên kế toán đã quen thao tác, chỉ cần chuyển URL API sang `https://api.meinvoice.vn` và điền tài khoản eSign thật để chính thức phát hành hóa đơn có giá trị pháp lý với Cơ quan Thuế.
