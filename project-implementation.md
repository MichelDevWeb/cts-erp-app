# Project Implementation – Basic ERP Web App

## 1. Overview

This project is a basic ERP web application for managing orders, invoices, shipments, and item status, built with **ReactJS** on the frontend and **Supabase** (Postgres, Auth, Storage, Realtime) on the backend.

---

## 2. Tech Stack

### 2.1 Frontend

- **ReactJS** (with Vite) as SPA framework.
- **TypeScript** for type safety and maintainability.
- **React Router** for routing (auth pages, dashboard, orders, invoices, settings). 
- **UI Library**: TailwindCSS for consistent design system.  
- **State Management**: 
  - TanStack Query: All data from Supabase (orders, invoices, shipments, customers, products). 
  - Zustand: UI/app-only state – sidebar open/close, active filters, wizard steps, modal visibility, temporary form state. 
  - Context API: Only for small cross-cutting concerns (e.g., theming) if you want zero extra dependency there. 

### 2.2 Backend (Supabase)

- **Supabase Postgres** as primary database (hosted). 
- **Supabase Auth** for user management and access control (email/password, magic link). 
- **Row Level Security (RLS)** to enforce per-tenant and per-user data rules.
- **Supabase Realtime** to update order/invoice status live (optional phase).
- **Supabase Storage** for file attachments (e.g., invoice PDFs, shipping docs) in later phases.

### 2.3 Tooling & DevOps

- **Package manager**: npm.
- **Linting / Formatting**: ESLint + Prettier.
- **Environment**: `.env` for Supabase URL and anon key.
- **Deployment**:  
  - Frontend: Vercel / Netlify / Render. [PENDING - NOT NEED NOW]  
  - Supabase: Hosted Supabase project (managed).
- **GitHub / GitLab** for version control and CI/CD.

---

## 3. Initial Data Model (Minimal ERP)

> Implemented in Supabase as Postgres tables with RLS policies.

- **users** (Supabase `auth.users` + business profile table)  
  - `id (uuid, PK, FK to auth.users)`  
  - `tenant_id (uuid)`  
  - `full_name (text)`  
  - `role (enum: admin, manager, staff, guest, customer)`  
  - `session_valid_after (timestamp, default now())`  
  - `session_timeout_minutes (integer, nullable)`  
  - `created_at (timestamp)`  

- **system_settings** (global system configuration)  
  - `key (text, PK)`  
  - `value (jsonb)`  
  - `description (text)`  
  - `updated_by (uuid, FK to users.id)`  
  - `updated_at (timestamp)`  

- **tenants** (company / organization)  
  - `id (uuid, PK)`  
  - `name (text)`  
  - `is_locked (boolean, default false)`  
  - `locked_at (timestamp, nullable)`  
  - `locked_reason (text, nullable)`  
  - `created_at (timestamp)`  

- **customers**  
  - `id (uuid, PK)`  
  - `tenant_id (uuid, FK)`  
  - `name (text)`  
  - `phone (text)`  
  - `address (text)`  
  - `created_at (timestamp)`  

- **products**  
  - `id (uuid, PK)`  
  - `tenant_id (uuid, FK)`  
  - `sku (text)`  
  - `name (text)`  
  - `unit (text)`  
  - `price (numeric)`  
  - `created_at (timestamp)`  

- **orders**  
  - `id (uuid, PK)`  
  - `tenant_id (uuid, FK)`  
  - `customer_id (uuid, FK)`  
  - `status (enum: draft, confirmed, shipped, completed, canceled)`  
  - `order_date (timestamp)`  
  - `total_amount (numeric)`  
  - `created_by (uuid, FK to users.id)`  

- **order_items**  
  - `id (uuid, PK)`  
  - `order_id (uuid, FK)`  
  - `product_id (uuid, FK)`  
  - `quantity (numeric)`  
  - `unit_price (numeric)`  
  - `line_total (numeric)`  

- **invoices**  
  - `id (uuid, PK)`  
  - `tenant_id (uuid, FK)`  
  - `order_id (uuid, FK)`  
  - `invoice_number (text)`  
  - `status (enum: draft, issued, paid, void)`  
  - `issue_date (timestamp)`  
  - `due_date (timestamp)`  
  - `total_amount (numeric)`

- **shipments**  
  - `id (uuid, PK)`  
  - `tenant_id (uuid, FK)`  
  - `order_id (uuid, FK)`  
  - `shipment_number (text)`  
  - `carrier (text)`  
  - `tracking_code (text)`  
  - `status (enum: pending, in_transit, delivered)`  
  - `shipped_at (timestamp)`  
  - `delivered_at (timestamp)`  

---

## 4. Implementation Phases (Domain: Phân phối Than củi, Than đá & Năng lượng đốt)

> **Chi tiết tham khảo thêm**:
> - [`docs/BUSINESS_DOMAIN_COAL.md`](docs/BUSINESS_DOMAIN_COAL.md): Quy trình nghiệp vụ ngành than.
> - [`docs/DATABASE_SCHEMA_V2.md`](docs/DATABASE_SCHEMA_V2.md): Thiết kế cấu trúc dữ liệu mở rộng.
> - [`docs/EINVOICE_INTEGRATION_SPEC.md`](docs/EINVOICE_INTEGRATION_SPEC.md): Tích hợp Hóa đơn điện tử (MISA, Viettel, VNPT).
> - [`docs/SHIPMENT_TRACKING_SPEC.md`](docs/SHIPMENT_TRACKING_SPEC.md): Theo dõi vận chuyển trực quan phong cách Grab/Shopee.

### Phase 1 – Quản lý Danh mục & Sản phẩm Than Chuyên sâu [ĐÃ HOÀN THÀNH]
**Mục tiêu**: Quản lý toàn bộ danh mục than và phụ kiện chất đốt, hỗ trợ đầy đủ quy chuẩn ngành và đa dạng loại hình doanh nghiệp.
- **Kết quả bàn giao**:
  - `product_categories`: Phân loại 5 nhóm ngành (Than củi tự nhiên, Than nướng sạch BBQ, Than đá công nghiệp, Than sinh hoạt, Bếp & Phụ kiện). Hỗ trợ xem dạng Grid Card và Table List có tooltip mô tả đầy đủ.
  - `products`: Mã SKU, Tên, Đơn vị tính (kg, bao, tấn, thùng...), Giá niêm yết, Giá vốn, Tồn kho thực tế, Ngưỡng cảnh báo hết hàng, Nguồn gốc xuất xứ.
  - **Đơn vị trọng lượng kép**: Hỗ trợ nhập và hiển thị linh hoạt `kg` $\leftrightarrow$ `Tấn` (`1 Tấn = 1.000 kg`) với live preview quy đổi.
  - **Định dạng tiền tệ**: Tích hợp component `CurrencyInput` tự động hiển thị phân cách hàng nghìn VND (`1.000.000 đ`).
  - Thao tác Thêm / Sửa qua Modal dialog full-screen, đồng bộ màu sắc và chuẩn chiều cao `h-9` với bộ lọc Dropdown bên cạnh thanh tìm kiếm.

### Phase 2 – Quản lý Khách hàng & Bản đồ Giao Than [ĐÃ HOÀN THÀNH]
**Mục tiêu**: Xây dựng hồ sơ khách hàng tiêu thụ than, định vị chính xác vị trí nhận hàng trên bản đồ và quy chuẩn hoá luồng tạo đơn/hoá đơn.
- **Kết quả bàn giao**:
  - Mã khách hàng (`KH-001`), tên nhà hàng/quán nướng/đại lý/nhà máy, người liên hệ, số điện thoại, phân loại ngành nghề linh hoạt (không hardcode).
  - Bản đồ giao hàng & chỉ đường (`DeliveryMapPage.tsx`): Tích hợp tìm kiếm kèm bộ lọc Dropdown chuẩn chiều cao `h-9`, liên kết mở trực tiếp Google Maps chỉ đường cho tài xế.
  - **Quy chuẩn UX Modal-First**:
    - Gỡ bỏ trang tạo đơn riêng lẻ `/orders/create`, thay thế bằng `OrderFormModal.tsx` trực tiếp trên `/orders`.
    - Lập Hóa đơn điện tử qua `InvoiceFormModal.tsx` dạng 3-Step Wizard chuyên nghiệp (Khách hàng & Thuế VAT → Chọn đơn & Dòng hàng → Xem trước & Ký số phát hành).

### Phase 3 – Điều Phối Vận Tải & Theo Dõi Lộ Trình Thời Gian Thực [ĐÃ HOÀN THÀNH]
**Mục tiêu**: Trải nghiệm điều phối xe giao than minh bạch kiểu Grab/Shopee, tối ưu tuyến đường cho tài xế xe tải/ba gác và khách hàng tra cứu công khai.
- **Kết quả bàn giao**:
  - `ShipmentsPage.tsx`: Bảng điều phối đa chế độ xem (**Table List** & **Kanban Board**), bộ lọc Dropdown `Select` chuẩn `h-9` đồng bộ, thống kê tải trọng xe `kg` & `Tấn`.
  - `ShipmentFormModal.tsx`: Lập chuyến xe, gán đơn hàng, tự động gợi ý loại xe theo khối lượng than (Xe máy < 100kg, Ba gác 100-500kg, Xe tải 1.5T-8T, Xe ben > 8T), cảnh báo quá tải và **cảnh báo khung giờ cấm tải nội đô TP.HCM / Hà Nội (6h-9h & 16h-20h)**.
  - `ShipmentTrackingModal.tsx`: Màn hình Live Tracking 5 bước Grab-style (*Tiếp nhận* $\rightarrow$ *Bốc than tại kho* $\rightarrow$ *Đang vận chuyển* $\rightarrow$ *Đến điểm giao* $\rightarrow$ *Giao thành công*), nút 1 chạm mở Google Maps chỉ đường và nút gọi điện tài xế.
  - `ProofOfDeliveryModal.tsx`: Biên bản bàn giao điện tử (PoD) cho phép chụp ảnh bãi than đã hạ tại quán nướng/nhà máy và **khung ký nhận cảm ứng (Digital Signature Pad)** bằng tay/chuột.
  - `PublicTrackingPage.tsx` (`/track/:token`): Cổng tra cứu công khai thời gian thực dành riêng cho khách hàng mở qua link SMS/Zalo mà không cần đăng nhập ERP.
  - `migrations/007_shipments_live_tracking_enhancements.sql`: Bổ sung RLS public tracking token và storage bucket `delivery-proofs`.

---

### Lộ Trình Các Phase Kế Tiếp (Upcoming Phases)

### Phase 4 – Kết Nối Cổng Hóa Đơn Điện Tử Thực Tế (E-Invoice Production Integration)
**Mục tiêu**: Kết nối trực tiếp hệ thống với các nhà cung cấp giải pháp Hóa đơn điện tử hàng đầu Việt Nam thông qua Supabase Edge Functions.
- **Hạng mục triển khai**:
  - Tích hợp API chính thức: **MISA meInvoice** (REST API v2), **Viettel Sinvoice** (SOAP/REST), **VNPT SmartCA / E-Invoice**.
  - Supabase Edge Functions bảo mật: Lưu trữ an toàn Token, AppID, TaxCode và Chứng thư số HSM trên server-side.
  - Quy trình ký số tự động, tiếp nhận mã CQT và đồng bộ file XML/PDF lưu trữ vào Supabase Storage bucket `einvoice-docs`.
  - Gửi email tự động kèm link tra cứu hóa đơn điện tử cho khách hàng sau khi phát hành.

### Phase 5 – Quản Lý Công Nợ Đối Tác & Phân Tích Lợi Nhuận Gộp (Debts & Analytics)
**Mục tiêu**: Bức tranh tài chính toàn diện, kiểm soát rủi ro nợ xấu và đo lường biên lợi nhuận kinh doanh than.
- **Hạng mục triển khai**:
  - Quản lý Hạn mức Tín dụng gối đầu (Credit Limit) của từng chuỗi nhà hàng BBQ và đại lý than cấp 2.
  - Bảng tuổi nợ (Aging Report: 0-30 ngày, 31-60 ngày, >90 ngày) và cơ chế cảnh báo tự động khi nợ vượt trần.
  - Báo cáo Lợi nhuận gộp (Gross Profit Margin) theo từng mặt hàng than (Than củi vs Than mùn cưa vs Than đá lò hơi) dựa trên chênh lệch giá vốn và giá bán thực tế.
  - Dashboard tài chính trực quan với biểu đồ dòng tiền thu chi và doanh thu theo khu vực địa lý.

### Phase 6 – Mobile-Optimized PWA Cho Tài Xế & Thủ Kho (Driver & Warehouse View)
**Mục tiêu**: Giao diện tối ưu di động (PWA) 1 chạm hỗ trợ thao tác nhanh cho đội ngũ hiện trường.
- **Hạng mục triển khai**:
  - Giao diện Tài xế: Danh sách chuyến xe hôm nay, 1 chạm mở Google Maps Navigation, nút chuyển trạng thái to dễ bấm khi đang lái xe, chụp ảnh PoD nhanh.
  - Giao diện Thủ kho bốc xếp: Xác nhận cân xe đầu bãi, nhập khối lượng thực tế lúc xuất kho, quét mã QR đơn hàng để bốc dỡ.  

---

## 5. Folder Structure (Frontend)

```txt
src/
  api/
    supabaseClient.ts
    orders.ts
    customers.ts
    products.ts
    invoices.ts
    shipments.ts
    tenants.ts
    tenantRequests.ts
    security.ts
  components/
    layout/
      Sidebar.tsx
      Topbar.tsx
    orders/
      OrderList.tsx
      OrderForm.tsx
      OrderDetail.tsx
    invoices/
    shipments/
    common/
      Table.tsx
      Modal.tsx
      LanguageSwitcher.tsx
    ui/
      button.tsx
      input.tsx
      password-input.tsx
      card.tsx
      label.tsx
  hooks/
    useAuth.ts
  pages/
    Login.tsx
    Register.tsx
    ForgotPassword.tsx
    ResetPassword.tsx
    GuestLandingPage.tsx
    Dashboard.tsx
    OrdersPage.tsx
    OrderDetailPage.tsx
    InvoicesPage.tsx
    ShipmentsPage.tsx
    CustomersPage.tsx
    ProductsPage.tsx
    AdminTenantRequestsPage.tsx
    AdminSecurityPage.tsx
  routes/
    AppRoutes.tsx
    ProtectedRoute.tsx
  styles/
    index.css
  main.tsx
```

---

## 6. Startup Business Suggestions (Early Stage)

### 6.1 Narrow the ICP (Ideal Customer Profile) and job-to-be-done

- **Pick 1–2 verticals first**: e.g., small distributors, import/export, light manufacturing, e-commerce fulfillment, wholesale. “ERP for everyone” is hard to sell early.
- **Pick the core job**: “Quote → order → invoice → shipment with visibility” is a strong wedge. Optimize for speed + accuracy, not feature breadth.
- **Separate buyer vs user**: owner/ops manager (buyer) vs sales admin/warehouse staff (users). Their pain and success metrics differ.

### 6.2 Make the MVP a workflow product (not CRUD screens)

Your current model is good; the early-stage risk is shipping table forms that don’t save time.

- **Suggested MVP workflow**:
  - Create customer/product quickly (inline create, defaults, import).
  - Create order in < 2 minutes (templates, recent products, keyboard-first).
  - One-click generate invoice + shipment from order.
  - Clear order timeline + “next action” prompts (confirmed → invoice → ship → complete).
- **Defer until you have paying users**: deep accounting, procurement, inventory, multi-warehouse, complex permissions, heavy reporting.

### 6.3 Differentiate with “boring but valuable” basics

- **Auditability**: who changed what, and when (audit columns + simple activity feed).
- **Documents**: attach PO/invoice/shipping docs (Supabase Storage). This is sticky.
- **Exports/Imports**: CSV export/import for customers/products/orders (reduces onboarding friction).
- **Notifications**: invoice due, shipment delivered, order stuck in confirmed.

### 6.4 Reduce onboarding friction (where early SaaS wins)

- **Time-to-first-value < 10 minutes**:
  - Seed demo data for new tenants (sample customers/products/orders).
  - Provide a CSV import wizard (customers + products first).
  - Add a dashboard checklist: Add customers → Add products → Create first order.
- **Spreadsheet compatibility**: most prospects start in Excel/Google Sheets—build migration for that.

### 6.5 Pricing & packaging (simple at launch)

- **Start with 2 tiers**:
  - Starter: base price + small number of users.
  - Team: more users + storage + exports + basic roles.
- **Charge around value drivers**: users, orders/month, storage, premium support.
- **Avoid complexity early**: optimize for “I understand this in 30 seconds.”

### 6.6 Go-to-market (GTM) motions that work early

- **Founder-led sales**: interview 20–30 target businesses; convert 3–5 into design partners.
- **Distribution**:
  - Local business communities + industry groups.
  - Partnerships with small bookkeeping/accounting firms or logistics providers.
  - Content that matches real queries (“order tracking spreadsheet alternative”, “invoice + shipment tracking tool”).
- **Proof**: small case studies: “reduced order-to-invoice time by X%”, “fewer missed deliveries”.

### 6.7 Product metrics to track from day one

- **Activation**: % of tenants that create first order within 24h.
- **Time-to-first-value**: minutes from signup to first completed order/invoice.
- **Weekly usage**: active users, orders created, invoices issued, shipments delivered.
- **Retention proxy**: do they return weekly to update statuses and create new orders?

### 6.8 Suggested near-term roadmap (business-driven)

- **Week 1–2 (sellable MVP)**: orders + customers/products + generate invoice + shipment + status timeline + CSV export.
- **Week 3–4 (stickiness)**: attachments + email invoice + reminders + basic audit trail/activity feed.
- **Month 2+ (expansion)**: inventory-lite, permission hardening, analytics, realtime updates, integrations (QuickBooks/Xero/Stripe) only if demanded.

---

## 7. Cập Nhật Triển Khai Tính Năng Vận Hành Nhanh (1-Click Convert & Inventory Live)

### 7.1 Tính Năng Chuyển Đổi 1 Chạm (1-Click Convert)
- **Tạo nhanh Chuyến Vận Chuyển từ Đơn Hàng**:
  - Tại bảng danh sách `OrdersPage` (nút **🚚 Điều xe**) và trang chi tiết `OrderDetailPage` (nút **Điều Xe Giao Hàng**).
  - Tự động nạp: Đơn hàng, địa chỉ giao hàng, link Google Maps, tải trọng (kg & tấn), loại xe đề xuất, cảnh báo giờ cấm tải và quá tải tức thời.
- **Tạo nhanh Hóa Đơn / HĐĐT từ Đơn Hàng**:
  - Tại bảng danh sách `OrdersPage` (nút **🧾 HĐĐT**) và trang chi tiết `OrderDetailPage` (nút **Xuất HĐĐT**).
  - Tự động nạp: Thông tin đơn hàng, tên khách hàng / nhà hàng, mã số thuế, địa chỉ, email và tổng tiền hàng.

### 7.2 Mẫu Xem & Quản Lý Hóa Đơn VAT Điện Tử Chuẩn CQT
- Thành phần `InvoiceDetailModal` xem mẫu hóa đơn GTGT tiêu chuẩn theo Thông tư 78/2021/TT-BTC.
- Tích hợp nút **Xác Nhận Đã Thu Tiền** (chuyển trạng thái sang `paid`), nút **In Hóa Đơn** (`window.print()`) và nút **Tải PDF Gốc**.
- Hiển thị đầy đủ bảng hàng hóa chi tiết từ đơn hàng, thuế suất 8%/10%, tiền thuế và chữ ký số số hóa.

### 7.3 Kiểm Soát Tồn Kho Khả Dụng & Cảnh Báo Khi Lập Đơn
- Dropdown thêm sản phẩm hiển thị tồn kho trực quan `[Tồn: X bao/tấn]`.
- Thẻ mặt hàng hiển thị rõ số lượng tồn kho khả dụng hiện tại.
- Tự động bật badge cảnh báo cam `Vượt tồn khả dụng (X đơn vị)` khi nhân viên nhập số lượng xuất kho vượt quá số lượng than hiện có.

