# THIẾT KẾ KIẾN TRÚC WIDGET MODULES & BUSINESS TYPE TEMPLATES

Tài liệu này quy định chi tiết kiến trúc đóng gói quy trình tác nghiệp thành các **Template Widget Modules** linh hoạt theo từng **Mô hình kinh doanh (Business Type)** của Tenant trong hệ thống CTS ERP.

---

## 1. Tổng Quan & Mục Tiêu Kiến Trúc

### 1.1. Bối cảnh
Trước đây, CTS ERP được triển khai trực tiếp với các tính năng chuyên biệt cho ngành kho bãi và vựa than/nhiên liệu đốt. Để hệ thống có thể scale sang nhiều loại hình kinh doanh khác mà không gây rối giao diện hay làm cồng kềnh trải nghiệm người dùng, kiến trúc **Modular Widget Template** được thiết lập.

### 1.2. Mục tiêu
1. **Đóng gói quy trình hiện tại** thành Business Type chuẩn: **"Quản lý kho & vựa" (Warehouse & Yard Management)**.
2. **Gợi ý thông minh (Smart Suggestions)**: Khi đăng ký tenant mới, hệ thống tự động đề xuất bộ widget modules phù hợp nhất với loại hình kinh doanh được chọn. Khách hàng vẫn có thể chủ động bật/tắt các module theo nhu cầu thực tế.
3. **Quản trị linh hoạt (Manager Self-Service)**: Người dùng có vai trò `manager` hoặc `superadmin` có thể truy cập `/settings/modules` để tùy biến bật/tắt các widget bất kỳ lúc nào khi quy trình vận hành thay đổi.
4. **Kiến trúc mở (Open-ended Extensibility)**: Dễ dàng mở rộng thêm các Business Types mới và Widget Modules mới trong tương lai mà không làm ảnh hưởng đến dữ liệu tenant hiện có.

---

## 2. Danh Mục Loại Hình Kinh Doanh (Business Types)

Mỗi Tenant khi đăng ký sẽ gắn liền với một `business_type`. Hệ thống hiện định nghĩa 5 mô hình kinh doanh chính:

| Mã (Code) | Tên Mô Hình | Biểu Tượng | Mô Tả & Đối Tượng Phù Hợp | Trọng Tâm Quy Trình |
| :--- | :--- | :---: | :--- | :--- |
| `warehouse_yard` | **Quản lý kho & vựa (Mặc định)** | 🏭 | Kho bãi, vựa vật liệu xây dựng, bãi than, trạm sang chiết, trạm cân nông sản, kho tổng. | Quản lý bãi, trạm cân, kiểm soát giờ cấm tải xe tải nặng, điều phối đội xe. |
| `wholesale_distribution` | **Phân phối & Bán sỉ** | 🏢 | Nhà phân phối B2B, đại lý cấp 1 hàng tiêu dùng, vật tư công nghiệp. | Quản lý hạn mức công nợ khách hàng B2B, hóa đơn điện tử, đơn hàng số lượng lớn. |
| `logistics_transport` | **Vận tải & Giao nhận** | 🚚 | Đơn vị vận tải logistics, xe kéo container, đội xe tải dịch vụ, nhà xe. | Theo dõi xe live tracking GPS, sự kiện giao hàng (POD), quản lý lộ trình & tải trọng xe. |
| `manufacturing_supply` | **Sản xuất & Cung ứng** | ⚙️ | Xưởng gia công, nhà máy chế biến, sản xuất nhiên liệu sinh khối/than ép. | Định mức tồn kho nguyên liệu, kế hoạch giao hàng theo đợt, hóa đơn VAT. |
| `retail_store` | **Cửa hàng & Bán lẻ** | 🛒 | Chuỗi cửa hàng bán lẻ, điểm bán trực tiếp, kho kiêm showroom. | Tối ưu bán hàng nhanh, phát hành hóa đơn tức thì, quản lý số dư khách hàng thân thiết. |

---

## 3. Danh Mục Widget Modules (Module Catalog)

Các Widget Modules được phân theo 4 nhóm chức năng cốt lõi (`sales`, `operations`, `inventory`, `finance`):

### 3.1. Phân Hệ Đơn Hàng & Khách Hàng (Sales & CRM)
- **`orders_management`** (Quản lý Đơn hàng):
  - *Mô tả*: Lập đơn hàng, xử lý quy trình duyệt đơn, ghi nhận điều phối xe và ghi chú giờ cấm tải.
  - *Phạm vi*: Orders Page, Order Detail, Single/Bulk Delete, Quick Actions Bar.
- **`customer_crm`** (Quản lý Khách hàng & Công nợ):
  - *Mô tả*: Hồ sơ khách hàng B2B/B2C, địa chỉ kho nhận hàng, theo dõi công nợ lũy kế và hạn mức tín dụng.
  - *Phạm vi*: Customers Page, KPI Khách hàng còn nợ, Quản lý số dư.

### 3.2. Phân Hệ Kho Bãi & Vận Hành Bãi (Operations & Logistics)
- **`yard_curfew_control`** (Kiểm soát Giờ Cấm & Xe Ra/Vào):
  - *Mô tả*: Cảnh báo các khung giờ cấm tải xe tải nặng/xe ben vào nội đô theo biển số xe và tuyến đường, ghi chú điều phối bãi.
  - *Phạm vi*: Dashboard Live Widget, Order Create Form Curfew Warning.
- **`shipment_tracking`** (Theo dõi Chuyến hàng & GPS):
  - *Mô tả*: Quản lý danh sách chuyến hàng, gán tài xế & phương tiện, cập nhật trạng thái thời gian thực và biên bản giao nhận (POD).
  - *Phạm vi*: Shipments Page, Shipment Timeline Dialog, Quick Actions.

### 3.3. Phân Hệ Kho & Hàng Hóa (Inventory)
- **`inventory_stock`** (Quản lý Tồn kho & Cảnh báo Hết hàng):
  - *Mô tả*: Theo dõi lượng tồn thực tế của các loại mặt hàng, cảnh báo lượng tồn dưới ngưỡng an toàn (Safety Stock).
  - *Phạm vi*: Products Page, Stock KPI Card, Thao tác nhanh điều chỉnh tồn kho.
- **`weighbridge_slip`** (Quản lý Phiếu Cân & Tải Trọng):
  - *Mô tả*: Tích hợp ghi nhận tải trọng thực tế (Gross/Tare/Net) từ trạm cân tự động của vựa than/vật liệu.
  - *Phạm vi*: Order Items calculation, Tải trọng đơn hàng (kg / tấn).

### 3.4. Phân Hệ Tài Chính & Kế Toán (Finance & Billing)
- **`invoice_einvoice`** (Hóa đơn Bán hàng & HĐĐT):
  - *Mô tả*: Lập hóa đơn từ đơn hàng, xuất bản hóa đơn điện tử chuẩn Tổng Cục Thuế (VNPT/Viettel/Misa), ký số HSM.
  - *Phạm vi*: Invoices Page, Tạo nhanh HĐ từ Đơn hàng, Single/Bulk Delete.
- **`revenue_analytics`** (Phân tích Doanh thu & Dòng tiền):
  - *Mô tả*: Báo cáo doanh số bán hàng, dòng tiền thu hồi thực tế, tỷ lệ thanh toán và xu hướng kinh doanh.
  - *Phạm vi*: Dashboard KPI Doanh thu, Thống kê biểu đồ tài chính.

---

## 4. Ma Trận Đề Xuất Module Mặc Định Theo Loại Hình Kinh Doanh

| Widget Module Code | `warehouse_yard` (Kho & Vựa) | `wholesale_distribution` (Bán sỉ) | `logistics_transport` (Vận tải) | `manufacturing_supply` (Sản xuất) | `retail_store` (Bán lẻ) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `orders_management` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `customer_crm` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `yard_curfew_control` | ✅ | ❌ | ✅ | ❌ | ❌ |
| `shipment_tracking` | ✅ | ✅ | ✅ | ✅ | ❌ |
| `inventory_stock` | ✅ | ✅ | ❌ | ✅ | ✅ |
| `weighbridge_slip` | ✅ | ❌ | ❌ | ✅ | ❌ |
| `invoice_einvoice` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `revenue_analytics` | ✅ | ✅ | ✅ | ✅ | ✅ |

*Ghi chú: Đối với mô hình `warehouse_yard`, toàn bộ 8 modules đều được kích hoạt mặc định nhằm đáp ứng đầy đủ chu trình: Cân hàng -> Soi giờ cấm -> Điều phối xe -> Giao hàng -> Xuất hóa đơn.*

---

## 5. Cơ Sở Dữ Liệu & Migration

### 5.1. Bảng `tenants`
Bổ sung 2 trường lưu cấu hình:
```sql
ALTER TABLE tenants
ADD COLUMN IF NOT EXISTS business_type TEXT NOT NULL DEFAULT 'warehouse_yard',
ADD COLUMN IF NOT EXISTS widget_modules JSONB NOT NULL DEFAULT '["orders_management", "customer_crm", "yard_curfew_control", "shipment_tracking", "inventory_stock", "weighbridge_slip", "invoice_einvoice", "revenue_analytics"]'::jsonb;
```

### 5.2. Bảng `tenant_requests` (Yêu cầu đăng ký Tenant Onboarding)
Bổ sung trường lưu các module do khách hàng chủ động chọn:
```sql
ALTER TABLE tenant_requests
ADD COLUMN IF NOT EXISTS selected_modules JSONB;
```

Khi Superadmin duyệt yêu cầu qua trigger `accept_approved_request`, các module được chọn và `business_type` sẽ tự động chuyển vào bản ghi `tenants` được tạo.

---

## 6. Quy Trình Vận Hành & Tương Tác Người Dùng

### 6.1. Luồng Đăng Ký Tenant (Onboarding Workflow)
1. Người dùng truy cập form yêu cầu tạo Tenant tại trang chủ khách (`GuestLandingPage`).
2. Tại trường "Mô hình kinh doanh", khách hàng chọn 1 trong 5 loại hình (mặc định được chọn là **"Quản lý kho & vựa"**).
3. Hệ thống hiển thị box thông minh **"Widget Modules Đề Xuất Theo Loại Hình"**:
   - Tự động tick chọn các module khuyến nghị.
   - Hiển thị badge danh mục (`Kinh doanh`, `Vận hành`, `Kho bãi`, `Tài chính`).
   - Cho phép khách hàng nhấn chọn/bỏ chọn từng module theo nhu cầu cụ thể.
4. Khi gửi yêu cầu, payload kèm `business_type` và `selected_modules`.

### 6.2. Luồng Tùy Biến Của Manager (`/settings/modules`)
1. Quản lý Tenant truy cập menu **"Cài Đặt -> Widget Modules"**.
2. Màn hình chia thành các thẻ chức năng với switch toggle trực quan cho từng widget.
3. Có nút **"Khôi phục gợi ý theo mô hình"** giúp reset về bộ module tiêu chuẩn của business type hiện tại.
4. Khi nhấn **"Lưu Cấu Hình Modules"**, hệ thống gọi API `updateTenantSettings` lưu vào database.
5. Cập nhật có hiệu lực ngay lập tức trên giao diện Dashboard và các thanh điều hướng.

### 6.3. Dynamic Dashboard Rendering
Trên màn hình Tổng quan (`Dashboard.tsx`):
- KPI "Doanh thu": Chỉ hiển thị khi bật module `revenue_analytics`.
- KPI "Đơn hàng": Chỉ hiển thị khi bật module `orders_management`.
- KPI "Chuyến hàng & Đang giao": Chỉ hiển thị khi bật module `shipment_tracking`.
- KPI "Hóa đơn": Chỉ hiển thị khi bật module `invoice_einvoice`.
- Widget "Cảnh báo giờ cấm tải xe": Chỉ hiển thị khi bật module `yard_curfew_control`.
- Header Dashboard hiển thị pill badge mô hình kinh doanh hiện tại kèm link dẫn nhanh tới trang cấu hình module.

---

## 7. Hướng Dẫn Mở Rộng (Developer Extensibility Guide)

Khi cần bổ sung một Business Type mới hoặc Widget Module mới:
1. **Bổ sung Business Type**:
   - Thêm định nghĩa vào `frontend/src/config/businessModules.ts` trong mảng `BUSINESS_TYPES`.
   - Cập nhật hàm `getDefaultModulesForBusinessType(typeId)`.
2. **Bổ sung Widget Module**:
   - Thêm ID vào type `WidgetModuleId` và mảng `AVAILABLE_WIDGET_MODULES`.
   - Gắn điều kiện hiển thị `activeModules.includes('new_module_id')` trong các component hoặc Dashboard view.
   - Thêm mục tương ứng vào migration script nếu cần default cho tenant mới.
