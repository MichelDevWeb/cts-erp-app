# Đặc Tả Kiến Trúc Cơ Sở Dữ Liệu V2 (Database Schema V2)
**Hỗ trợ Phân loại Sản phẩm, Định vị Khách hàng, Hoá đơn điện tử & Theo dõi Vận chuyển**

---

## 1. Tổng quan Sơ đồ Thực thể (ERD Diagram)

```mermaid
erDiagram
    tenants ||--o{ product_categories : "sở hữu"
    tenants ||--o{ products : "quản lý"
    product_categories ||--o{ products : "phân loại"
    tenants ||--o{ customers : "phục vụ"
    customers ||--o{ orders : "đặt hàng"
    orders ||--o{ order_items : "chi tiết dòng"
    products ||--o{ order_items : "mặt hàng"
    orders ||--o{ invoices : "xuất hóa đơn"
    orders ||--o{ shipments : "giao hàng"
    shipments ||--o{ shipment_events : "nhật ký lộ trình"
```

---

## 2. Chi Tiết Các Bảng Dữ Liệu (Data Dictionary)

### 2.1 Bảng `product_categories` (Loại Sản Phẩm)
Quản lý các nhóm than và phụ kiện (Ví dụ: Than củi tự nhiên, Than BBQ không khói, Than đá công nghiệp, Bếp & Phụ kiện).

| Cột | Kiểu dữ liệu | Ràng buộc | Diễn giải |
|:---|:---|:---|:---|
| `id` | `uuid` | PK, DEFAULT uuid_generate_v4() | Khóa chính danh mục |
| `tenant_id` | `uuid` | NOT NULL, FK tenants(id) ON DELETE CASCADE | Phân vùng đa doanh nghiệp |
| `code` | `text` | NOT NULL | Mã loại (VD: `THAN-CUI`, `THAN-BBQ`, `THAN-DA`) |
| `name` | `text` | NOT NULL | Tên loại sản phẩm hiển thị |
| `description` | `text` | NULL | Diễn giải chi tiết về loại mặt hàng |
| `icon` | `text` | NULL | Tên icon Lucide (VD: `Flame`, `Mountain`, `Boxes`) |
| `sort_order` | `int` | DEFAULT 0 | Thứ tự sắp xếp hiển thị trên giao diện |
| `is_active` | `boolean` | DEFAULT true | Trạng thái kích hoạt |
| `created_at` | `timestamptz` | DEFAULT now() | Thời gian tạo |
| `updated_at` | `timestamptz` | DEFAULT now() | Thời gian cập nhật |

*Ràng buộc duy nhất*: `UNIQUE (tenant_id, code)`

---

### 2.2 Bảng `products` (Mở Rộng Cho Ngành Than)
Mở rộng bảng `products` hiện tại để hỗ trợ nguồn gốc, đóng bao, quy đổi khối lượng và hình ảnh.

| Cột bổ sung | Kiểu dữ liệu | Mặc định | Diễn giải |
|:---|:---|:---|:---|
| `category_id` | `uuid` | NULL, FK product_categories(id) | Liên kết loại sản phẩm |
| `stock_quantity` | `numeric(12, 2)` | `0` | Số lượng tồn kho theo đơn vị tính |
| `min_stock_level` | `numeric(12, 2)` | `10` | Ngưỡng báo động sắp hết than |
| `origin` | `text` | NULL | Nguồn gốc (VD: Bến Tre, Cà Mau, Quảng Ninh, Bình Phước) |
| `images` | `text[]` | `ARRAY[]::text[]` | Mảng URL hình ảnh lưu trên Supabase Storage |
| `specifications` | `jsonb` | `'{}'::jsonb` | Thông số kỹ thuật: nhiệt lượng, độ ẩm, độ tro, thời gian cháy |
| `cost_price` | `numeric(12, 2)` | `0` | Giá vốn nhập vào |
| `weight_kg` | `numeric(10, 2)` | `1.0` | Khối lượng tương đương (kg) của 1 đơn vị tính |

*Các cột hiện hữu*: `id`, `tenant_id`, `sku`, `name`, `description`, `unit`, `price`, `is_active`, `created_at`, `updated_at`.

---

### 2.3 Bảng `customers` (Mở Rộng Cho Định Vị & Nhận Diện Quán Ăn)
Mở rộng bảng `customers` để phục vụ giao than chính xác bằng xe tải/xe ba gác.

| Cột bổ sung | Kiểu dữ liệu | Diễn giải |
|:---|:---|:---|
| `code` | `text` | Mã khách hàng (VD: `KH-BBQ-001`, `KH-DL-02`) |
| `business_type` | `text` | Loại hình kinh doanh (`bbq_restaurant`, `street_food`, `wholesale_dealer`, `factory`, `household`) |
| `google_maps_url` | `text` | **Link vị trí Google Maps trực tiếp** để mở ứng dụng dẫn đường |
| `latitude` | `double precision` | Vĩ độ GPS phục vụ định vị bản đồ |
| `longitude` | `double precision` | Kinh độ GPS phục vụ định vị bản đồ |
| `avatar_url` | `text` | Ảnh đại diện, logo hoặc ảnh mặt tiền quán ăn |
| `contact_person` | `text` | Tên người nhận hàng / chủ quán / quản lý bếp |
| `delivery_notes` | `text` | Ghi chú giờ giao, hẻm xe vào, vị trí hạ than trong kho |
| `credit_limit` | `numeric(12, 2)` | Hạn mức công nợ cho phép (VND) |
| `tax_id` | `text` | Mã số thuế của khách hàng (phục vụ xuất Hóa đơn điện tử) |

*Các cột hiện hữu*: `id`, `tenant_id`, `name`, `email`, `phone`, `address`, `created_at`, `updated_at`.

---

### 2.4 Bảng `orders` & `order_items` (Lập Đơn Hàng & Tải Trọng Vận Chuyển)

#### Bảng `orders` bổ sung:
- `total_weight_kg numeric(12, 2) DEFAULT 0`: Tổng khối lượng đơn hàng (tự động cộng dồn từ các dòng hàng).
- `suggested_vehicle_type text`: Gợi ý phương tiện vận chuyển (`motorbike`, `trike`, `truck_light`, `truck_heavy`).
- `delivery_address text`: Địa chỉ giao hàng thực tế (sao chép từ khách hàng, có thể chỉnh sửa).
- `delivery_maps_url text`: Link Google Maps giao hàng cho đơn này.
- `contact_phone text`: Số điện thoại nhận than tại điểm giao.
- `delivery_date timestamptz`: Thời gian hẹn giao hàng.

#### Bảng `order_items` bổ sung:
- `weight_kg numeric(10, 2) DEFAULT 0`: Khối lượng dòng hàng (quantity * products.weight_kg).
- `notes text`: Ghi chú riêng cho mặt hàng (VD: than chọn cành lớn, than khô ráo).

---

### 2.5 Bảng `invoices` (Hoá Đơn & Hóa Đơn Điện Tử - E-Invoice)
Mở rộng bảng `invoices` để lưu trữ dữ liệu xuất hóa đơn điện tử:

| Cột bổ sung | Kiểu dữ liệu | Diễn giải |
|:---|:---|:---|
| `einvoice_provider` | `text` | Nhà cung cấp HDĐT: `misa_meinvoice`, `viettel_sinvoice`, `vnpt_invoice`, `bkav_ehoadon` |
| `einvoice_status` | `text` | Trạng thái: `not_issued`, `draft`, `processing`, `issued`, `canceled`, `replaced` |
| `einvoice_series` | `text` | Ký hiệu hóa đơn (VD: `1C26TAA`) |
| `einvoice_number` | `text` | Số hóa đơn điện tử được cấp (VD: `00001234`) |
| `einvoice_lookup_code` | `text` | Mã số bí mật tra cứu hóa đơn của Tổng cục Thuế / Nhà mạng |
### 2.4 Bảng `orders` (Bổ Sung Cân Tải & Giờ Cấm Tải)
- `total_weight_kg numeric(12, 2)`: Tổng khối lượng hàng hóa tính bằng kg.
- `curfew_notes text`: Ghi chú lưu ý khung giờ cấm tải nội đô và điều kiện xe vào bãi dỡ than.

---

### 2.5 Bảng `tenants` & `tenant_requests` (Mô Hình Kinh Doanh & Widget Modules)
- `business_type text DEFAULT 'warehouse_yard'`: Mô hình kinh doanh (`warehouse_yard`, `retail_chain`, `factory_boiler`).
- `widget_modules jsonb DEFAULT '[]'::jsonb`: Mảng định danh các khối tính năng widget dashboard được kích hoạt.

---

### 2.6 Bảng `invoices` (Hóa Đơn Điện Tử Đa Nhà Cung Cấp)

| Cột bổ sung | Kiểu dữ liệu | Diễn giải |
|:---|:---|:---|
| `einvoice_provider` | `text` | Nhà cung cấp HĐĐT (`misa`, `viettel`, `vnpt`) |
| `einvoice_status` | `text` | Trạng thái phát hành (`draft`, `pending`, `issued`, `cancelled`) |
| `einvoice_number` | `text` | Số hóa đơn chính thức do CQT cấp |
| `einvoice_series` | `text` | Ký hiệu mẫu số hóa đơn (VD: `1C24TAA`) |
| `einvoice_issue_date` | `timestamptz` | Ngày giờ phát hành & ký số |
| `einvoice_pdf_url` | `text` | Link file PDF hóa đơn điện tử có chữ ký số |
| `einvoice_xml_url` | `text` | Link file XML gốc hóa đơn điện tử |
| `buyer_tax_id` | `text` | Mã số thuế bên mua |
| `buyer_company_name` | `text` | Tên công ty / đơn vị bên mua trên hóa đơn |
| `buyer_address` | `text` | Địa chỉ đăng ký thuế bên mua |
| `tax_rate` | `numeric(5, 2)` | Mức thuế suất GTGT (VD: 8.00% hoặc 10.00%) |
| `tax_amount` | `numeric(12, 2)` | Tiền thuế GTGT |

---

### 2.7 Bảng `shipments` & Bảng `shipment_events` (Live Tracking & PoD)

#### Mở rộng bảng `shipments`:
- `driver_name text`: Tên tài xế giao than.
- `driver_phone text`: SĐT tài xế (click để gọi trực tiếp).
- `vehicle_type text`: Loại xe (`motorbike`, `trike`, `truck_1t5`, `truck_5t`, `truck_15t`).
- `license_plate text`: Biển kiểm soát xe (VD: `59C-888.99`).
- `pickup_address text`: Địa chỉ kho bốc than.
- `delivery_address text`: Địa chỉ điểm giao.
- `delivery_maps_url text`: Link Google Maps dẫn đường.
- `total_weight_kg numeric(12, 2)`: Tải trọng than thực tế trên xe.
- `tracking_token text UNIQUE`: Mã token bí mật ngẫu nhiên cho link tra cứu công khai không cần đăng nhập (`/track/:token`).
- `proof_of_delivery_image_url text`: Ảnh chụp phiếu cân than / bãi hạ than tại quán (PoD).
- `customer_signature_url text`: Chữ ký điện tử người nhận hàng trên màn hình cảm ứng.

#### Bảng `public.shipment_events` (Nhật ký hành trình):
```sql
CREATE TABLE public.shipment_events (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  status text NOT NULL, -- 'order_placed', 'loading_at_warehouse', 'in_transit', 'arrived', 'delivered', 'failed'
  title text NOT NULL, -- Tiêu đề hiển thị (VD: "Đang bốc dỡ than tại kho")
  description text, -- Diễn giải chi tiết
  location_name text, -- Địa danh
  latitude double precision,
  longitude double precision,
  event_time timestamptz DEFAULT now() NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);
```

---

---

## 3. Hệ Thống SQL Migrations & Thư Mục Gom Nhóm (`migrations/`)

Hệ thống cung cấp 2 phương thức chạy migration tùy theo nhu cầu:
1. **Chạy từng migration lịch sử** (`migrations/001_...sql` đến `010_...sql`).
2. **Chạy theo nhóm hợp nhất** (`migrations/consolidated/`):
   - `00_full_schema_fresh_install.sql`: Dành cho cài đặt database mới 100% từ đầu (đã bao gồm RLS isolation nghiêm ngặt và RPC functions).
   - `01_core_identity_tenants_and_security.sql`: Gom các file 001 -> 005.
   - `02_coal_domain_logistics_and_einvoices.sql`: Gom các file 006 -> 008, kèm secure tracking RPC thay cho public table policy.
   - `03_business_types_and_widget_modules.sql`: Gom file 009 & 010 (cập nhật tenant settings & widget modules via RPC).

---

## 4. Cơ Chế Cô Lập Dữ Liệu Multi-Tenant (RLS Isolation) & RPC Functions (Migration 010)

### 4.1 Triệt tiêu rò rỉ dữ liệu chéo Tenant
- **Vấn đề trước đây**: Chính sách SELECT tra cứu công khai `public_tracking_token IS NOT NULL` cấp quyền cho cả `authenticated`. Do PostgreSQL kết hợp các chính sách `SELECT` bằng toán tử `OR`, bất kỳ user đăng nhập nào cũng đọc được mọi bản ghi `shipments`, `orders`, `customers` của các tenant khác.
- **Giải pháp**: Xóa bỏ toàn bộ các policy SELECT nới lỏng trên các bảng nghiệp vụ. Phục hồi nguyên tắc cô lập tuyệt đối:
  ```sql
  -- Authenticated users CHỈ xem được dữ liệu thuộc tenant của chính họ
  CREATE POLICY "Tenant users can view their own data" 
  ON public.shipments FOR SELECT TO authenticated 
  USING (tenant_id = get_user_tenant_id());
  ```

### 4.2 Stored Procedure tra cứu Live Tracking ẩn danh (`get_public_tracking_shipment`)
Cho phép khách vãng lai và tài xế tra cứu vận đơn theo token mà **không cần mở quyền table-level** trên bảng `shipments`, `orders`, `customers`:
```sql
CREATE OR REPLACE FUNCTION public.get_public_tracking_shipment(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
...
```
Hàm trả về cấu trúc JSON chứa đầy đủ thông tin shipment, customer tên/địa chỉ, đơn hàng, và danh sách sự kiện lộ trình (`shipment_events`) ứng với đúng token đó.

### 4.3 RPC cập nhật phân hệ doanh nghiệp (`update_tenant_settings`)
Cho phép quản lý/nhân viên tenant cập nhật mô hình kinh doanh và danh sách widget modules một cách an toàn mà không bị chặn bởi policy admin:
```sql
CREATE OR REPLACE FUNCTION public.update_tenant_settings(
  p_business_type text DEFAULT NULL,
  p_widget_modules jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
...
```

