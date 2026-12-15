# CTS ERP - Hướng Dẫn Sử Dụng Thư Mục Migrations

Thư mục này chứa toàn bộ các script SQL định nghĩa cấu trúc dữ liệu, Row Level Security (RLS), Stored Procedures và Seed Data cho hệ thống CTS ERP (Supabase / PostgreSQL).

---

## 1. Cấu Trúc Thư Mục

```text
migrations/
├── consolidated/                                       # 🌟 CÁC FILE SQL ĐÃ GOM NHÓM THEO LOGIC (KHUYẾN NGHỊ)
│   ├── 00_full_schema_fresh_install.sql                # Chạy 1 lần cho dự án mới từ A-Z (clean database)
│   ├── 01_core_identity_tenants_and_security.sql       # Cụm 1: Quản trị tài khoản, Tenant Onboarding, Khóa/Mở, Session Timeout
│   ├── 02_coal_domain_logistics_and_einvoices.sql      # Cụm 2: Nghiệp vụ Than, Cân tải kg, E-Invoice, Live Tracking, Storage PoD
│   └── 03_business_types_and_widget_modules.sql        # Cụm 3: Mô hình kinh doanh & Template Widget Modules
│
├── 001_tenant_onboarding_flow.sql                      # (Lịch sử) Flow đăng ký xét duyệt tenant & notifications
├── 002_fix_tenant_requests_fk.sql                      # (Lịch sử) Fix khóa ngoại profiles và view admin
├── 003_tenant_lock_unlock.sql                          # (Lịch sử) Chức năng khóa / mở khóa công ty
├── 004_session_timeout_and_reset.sql                   # (Lịch sử) Cơ chế hết hạn phiên & Reset phiên làm việc
├── 005_admin_delete_user.sql                           # (Lịch sử) Xóa tài khoản nhân viên & bảo toàn dữ liệu tenant
├── 006_coal_erp_domain_enhancements.sql                # (Lịch sử) Bổ sung trường ngành than, hóa đơn điện tử, tracking
├── 007_shipments_live_tracking_enhancements.sql        # (Lịch sử) Bổ sung public token tra cứu & storage bucket proof
├── 008_orders_curfew_notes.sql                         # (Lịch sử) Bổ sung cột lưu ý cấm tải đơn hàng
├── 010_fix_tenant_isolation_and_widget_permissions.sql # (Quan trọng) Khắc phục rò rỉ dữ liệu đa tenant & sửa lỗi lưu widget modules
├── 011_commercial_features_and_einvoice_configs.sql     # Tự động trừ/hoàn tồn kho, tính nợ khách hàng & bảng cấu hình MISA meInvoice
├── 012_p0_security_hardening.sql                       # (BẮT BUỘC) Vá bảo mật P0: phân quyền theo vai trò, Vault cho mật khẩu MISA, RPC tạo đơn, token tracking
├── 013_tenant_legal_info.sql                           # Tên & địa chỉ pháp lý người bán theo từng doanh nghiệp (in trên hóa đơn GTGT)
└── tests/                                              # Bộ test bảo mật chạy trên PostgreSQL cục bộ (run_local.sh)
```

---

## 2. Khi Nào Nên Dùng File Nào?

### Trường hợp A: Cài đặt mới hoàn toàn cho Database mới (Fresh Install)
👉 **Sử dụng duy nhất:** `migrations/consolidated/00_full_schema_fresh_install.sql`
- **Cách chạy:** Mở Supabase SQL Editor, copy toàn bộ nội dung file này và bấm **RUN**.
- **Kết quả:** Tạo đầy đủ tất cả các bảng, enum, extensions, function, trigger, indexes, RLS policies, bucket storage và seed data mẫu sẵn sàng hoạt động ngay mà không cần chạy từng file lẻ.

---

### Trường hợp B: Đang nâng cấp từ phiên bản cũ theo cụm tính năng
👉 **Sử dụng các file gộp theo cụm trong `migrations/consolidated/`:**
1. Chạy `01_core_identity_tenants_and_security.sql` nếu nâng cấp hệ thống phân quyền, onboarding, khóa tenant và timeout session.
2. Chạy `02_coal_domain_logistics_and_einvoices.sql` nếu nâng cấp nghiệp vụ phân loại than, cân xe, theo dõi đơn Grab-style và hóa đơn điện tử.
3. Chạy `03_business_types_and_widget_modules.sql` nếu nâng cấp bảng điều khiển cá nhân hóa theo ngành nghề (kho vựa than, phân phối, vận tải, bán lẻ).

---

### Trường hợp C: Kiểm tra lại lịch sử thay đổi (Audit History)
👉 Các file đánh số `001_...sql` đến `009_...sql` ở thư mục gốc được giữ nguyên nguyên trạng để đối chiếu lịch sử commit và quá trình phát triển tính năng qua từng sprint.

---

## 3. Thứ Tự Phụ Thuộc Của Các Bảng (Dependency Order)
Khi chỉnh sửa hoặc viết migration mới, lưu ý tuân thủ đúng thứ tự quan hệ bảng sau:
1. `tenants`
2. `profiles` (tham chiếu `auth.users` và `tenants`)
3. `system_settings`
4. `notifications`
5. `tenant_requests` (tham chiếu `profiles` và `tenants`)
6. `product_categories` (tham chiếu `tenants`)
7. `products` (tham chiếu `tenants` và `product_categories`)
8. `customers` (tham chiếu `tenants`)
9. `orders` (tham chiếu `tenants`, `customers`, `profiles`)
10. `order_items` (tham chiếu `orders`, `products`)
11. `invoices` (tham chiếu `tenants`, `orders`)
12. `shipments` (tham chiếu `tenants`, `orders`)
13. `shipment_events` (tham chiếu `shipments`, `profiles`)


---

## 4. Migration 012 – Vá Bảo Mật P0 (BẮT BUỘC)

**Đã có database đang chạy:** chạy `012_p0_security_hardening.sql` trong Supabase SQL Editor (chạy lại nhiều lần vẫn an toàn).
**Cài mới:** `consolidated/00_full_schema_fresh_install.sql` đã bao gồm 012.

### Thay đổi chính
| Vấn đề | Cách xử lý |
| :--- | :--- |
| Người dùng tự sửa `profiles.role`/`tenant_id` (tự lên `admin`, nhảy sang công ty khác) | Trigger `trg_00_profiles_guard` chặn mọi thay đổi vai trò/doanh nghiệp/phiên từ trình duyệt (trừ admin) |
| Nhân viên tự mở khóa công ty bị khóa | Trigger `trg_00_tenants_guard`; chỉ `manager` được sửa thông tin công ty |
| Không phân quyền theo vai trò | Xóa dữ liệu (đơn, khách, sản phẩm, hóa đơn, chuyến xe, danh mục) chỉ dành cho `manager`/`admin`. Người tạo công ty giờ là `manager` (dữ liệu cũ được nâng cấp tự động) |
| Mật khẩu MISA lưu dạng chữ, mọi nhân viên đọc được | Chuyển sang **Supabase Vault** (mã hóa). Cột `password_hash` bị xóa. Lưu qua RPC `save_einvoice_config` (chỉ manager); chỉ `service_role` đọc được qua `get_einvoice_credentials` |
| Trình duyệt tự đánh dấu hóa đơn "đã phát hành", số HĐ giả | Trigger `trg_00_invoices_guard`: các cột `einvoice_*` chỉ máy chủ (Edge Function) được ghi; HĐĐT đã phát hành không sửa/xóa được, chỉ được đánh dấu đã thanh toán |
| Tạo đơn 2 request, tổng tiền do client tính, số đơn ngẫu nhiên | RPC `create_order_with_items` (1 giao dịch, tính tổng trên server, số đơn `DH-YYYYMMDD-0001` tuần tự theo công ty). Trình duyệt không còn quyền INSERT trực tiếp `orders`/`order_items` |
| Xóa đơn đã trừ kho làm mất tồn | Trigger hoàn tồn kho khi xóa đơn |
| Token tra cứu sinh bằng `Math.random()`, lộ SĐT/địa chỉ khách | Token sinh trong DB (2×UUIDv4, 244 bit). RPC công khai chỉ trả trường cần thiết, link hết hạn 7 ngày sau giao |
| Ai cũng tạo được thông báo cho người khác; khách vãng lai upload file | Siết policy `notifications` và bucket `delivery-proofs` |

### Sau khi chạy migration: triển khai lại Edge Function
```bash
supabase functions deploy misa-einvoice
```
```bash
supabase secrets set ALLOWED_ORIGINS=https://erp.cua-ban.vn
```
- Edge Function giờ **bắt buộc đăng nhập**, tự lấy doanh nghiệp/vai trò từ DB và tự đọc mật khẩu MISA từ Vault.
- **Không còn chế độ giả lập**: nếu MISA không trả về số hóa đơn thật, hóa đơn ở trạng thái `failed` kèm `einvoice_last_error`.
- Đường dẫn API MISA (`/api/v2/auth/token`, `/api/v2/invoices/publish`, `/api/v2/invoices/cancel`) và tên trường phản hồi (`InvNo`, `TransactionID`, `PdfUrl`…) giữ nguyên như bản trước. **Cần đối chiếu lại với tài liệu MISA meInvoice chính thức** trước khi chạy Production; có thể đổi base URL bằng `MISA_SANDBOX_BASE_URL` / `MISA_PRODUCTION_BASE_URL`.

### Chạy bộ test bảo mật cục bộ
```bash
PGHOST=localhost PGUSER=postgres ./migrations/tests/run_local.sh
```
Các dòng `ERROR` trong kết quả là thao tác tấn công bị chặn đúng (hiện có 17), các dòng `OK`/`expect` là thao tác hợp lệ.

---

## 5. Migration 013 – Thông Tin Người Bán Theo Doanh Nghiệp

**Đã có database đang chạy (đã chạy 012):** chạy `013_tenant_legal_info.sql` (chạy lại vẫn an toàn).
**Cài mới:** `consolidated/00_full_schema_fresh_install.sql` đã bao gồm 013.

- Thêm cột `legal_name`, `legal_address` vào `tenant_einvoice_configs` (cạnh `tax_code` đã có).
- `save_einvoice_config` nhận thêm 2 khóa này; client cũ không gửi khóa thì giá trị đã lưu được giữ nguyên.
- Không tự điền dữ liệu cũ: mẫu hóa đơn hiện "Chưa cấu hình thông tin người bán" cho tới khi quản lý nhập tại **Cài đặt > Hóa đơn MISA**.
- Triển khai lại Edge Function để gửi `SellerTaxCode` / `SellerLegalName` / `SellerAddress` sang MISA: `supabase functions deploy misa-einvoice`.
