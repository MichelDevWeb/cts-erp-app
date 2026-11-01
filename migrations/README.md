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
└── 011_commercial_features_and_einvoice_configs.sql     # (Mới) Tự động trừ/hoàn tồn kho, tính nợ khách hàng & bảng cấu hình MISA meInvoice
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
