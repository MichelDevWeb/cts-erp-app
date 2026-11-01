# CTS ERP - User Flows Documentation

This document describes all user flows in the CTS ERP application.

## Table of Contents

1. [Role System](#role-system)
2. [User Registration Flow](#user-registration-flow)
3. [Tenant Onboarding Flow](#tenant-onboarding-flow)
4. [Admin Approval Flow](#admin-approval-flow)
5. [Notification System](#notification-system)
6. [Authentication Flow](#authentication-flow)
7. [Session Management & Expiration Flow](#session-management--expiration-flow)
8. [Coal & Fuel Product Management Flow](#8-coal--fuel-product-management-flow)
9. [Customer Profiling & Delivery Mapping Flow](#9-customer-profiling--delivery-mapping-flow)
10. [Order Processing & Weight Calculation Flow](#10-order-processing--weight-calculation-flow)
11. [E-Invoice Issuance Flow (Hóa Đơn Điện Tử 3 Bước)](#11-e-invoice-issuance-flow-hóa-đơn-điện-tử-3-bước)
12. [Grab/Shopee Style Live Shipment Tracking Flow](#12-grabshopee-style-live-shipment-tracking-flow)
13. [Quy Chuẩn Giao Diện & Trải Nghiệm Người Dùng ERP (UI/UX Standards)](#13-quy-chuẩn-giao-diện--trải-nghiệm-người-dùng-erp-uiux-standards)
14. [Documentation Roadmap](#14-documentation-roadmap)
15. [Quy Trình Chuyển Đổi Nhanh 1 Chạm (1-Click Convert) & Kiểm Soát Tồn Kho Tức Thời](#15-quy-trình-chuyển-đổi-nhanh-1-chạm-1-click-convert--kiểm-soát-tồn-kho-tức-thời)
16. [Quy Chuẩn Dense Table Layout & Thao Tác Xóa Hàng Loạt (Bulk & Single Delete)](#16-quy-chuẩn-dense-table-layout--thao-tác-xóa-hàng-loạt-bulk--single-delete)
17. [Quy Trình Đăng Ký & Tùy Biến Widget Modules Theo Mô Hình Kinh Doanh (Business Type Modules)](#17-quy-trình-đăng-ký--tùy-biến-widget-modules-theo-mô-hình-kinh-doanh-business-type-modules)
18. [Quy Chuẩn Bố Cục Tái Sử Dụng (Shared Page Layout System) & Bản Đồ Tuyến Giao Hàng Table](#18-quy-chuẩn-bố-cục-tái-sử-dụng-shared-page-layout-system--bản-đồ-tuyến-giao-hàng-table)
19. [Quy Chuẩn Spacing Toàn Màn Hình & Nút Thao Tác Icon Kèm Tooltip Trong Bảng](#19-quy-chuẩn-spacing-toàn-màn-hình--nút-thao-tác-icon-kèm-tooltip-trong-bảng)
20. [Bảo Mật Cách Ly Dữ Liệu Multi-Tenant, Tra Cứu Live Tracking Ẩn Danh & Tối Ưu UX Onboarding](#20-bảo-mật-cách-ly-dữ-liệu-multi-tenant-tra-cứu-live-tracking-ẩn-danh--tối-ưu-ux-onboarding)

---

## Role System

The application has four user roles with different permissions:

### Roles

| Role | Description | Permissions |
|------|-------------|-------------|
| **Admin** | System administrator | Full access, approve/reject tenant requests, manage all data |
| **Guest** | New user without company | Can only access onboarding page, submit tenant request |
| **Staff** | Employee of a company | Full access to tenant's data (orders, invoices, customers, etc.) |
| **Customer** | External customer | Limited access (view their orders, invoices) - *Future feature* |

### Role Transitions

```
New User Signs Up
       │
       ▼
    [Guest] ──────────────────────────────┐
       │                                   │
       │ Submit Tenant Request             │ (Can't access main app)
       ▼                                   │
  Admin Approves                           │
       │                                   │
       ▼                                   │
  Guest Accepts                            │
       │                                   │
       ▼                                   │
    [Staff] ◄─────────────────────────────┘
       │
       │ (Admin promotes)
       ▼
    [Admin]
```

---

## User Registration Flow

### 1. Sign Up

1. User navigates to `/register`
2. Enters email, password, and full name
3. Submits registration form
4. Supabase Auth creates the user
5. Trigger `handle_new_user()` creates profile with:
   - `role = 'guest'`
   - `tenant_id = NULL`
6. User receives confirmation email (if email confirmation enabled)
7. User is redirected to login page

### 2. First Login

1. User logs in at `/login`
2. System detects user is a `guest` without `tenant_id`
3. User is automatically redirected to `/onboarding`

---

## Tenant Onboarding Flow

### Overview

```mermaid
sequenceDiagram
    participant Guest
    participant App
    participant Admin
    participant Database

    Guest->>App: Login
    App->>App: Detect guest role
    App->>Guest: Redirect to /onboarding
    Guest->>App: Fill company registration form
    App->>Database: Create tenant_request (status: pending)
    Database->>Admin: Notification: New request
    Guest->>Guest: See "Pending Review" message
    
    Admin->>App: Review request at /admin/tenant-requests
    Admin->>Database: approve_tenant_request()
    Database->>Guest: Notification: Request approved
    
    Guest->>App: Refresh or click notification
    Guest->>App: See "Approved" state
    Guest->>App: Click "Complete Setup"
    App->>Database: accept_approved_request()
    Database->>Database: Create tenant
    Database->>Database: Update profile (role: staff, tenant_id: new_tenant)
    App->>Guest: Redirect to /dashboard
```

### Step-by-Step

#### Guest Submits Registration

1. Guest sees the onboarding page at `/onboarding`
2. Fills out company registration form:
   - Company Name (required)
   - Business Email
   - Phone Number
   - Business Address
   - Business Type
   - Description
3. Submits the form
4. System creates `tenant_request` record with `status = 'pending'`
5. System creates notification for admins
6. Guest sees "Pending Review" state

#### Admin Reviews Request

1. Admin navigates to `/admin/tenant-requests`
2. Sees list of pending requests
3. Reviews company information
4. Either:
   - **Approves**: Clicks "Approve" (optionally adds notes)
   - **Rejects**: Clicks "Reject" (optionally adds reason)
5. System updates `tenant_request.status`
6. System creates notification for the guest

#### Guest Completes Setup

1. Guest receives notification (in-app or email)
2. If approved:
   - Guest sees "Congratulations" message
   - Clicks "Complete Setup & Enter Dashboard"
   - System calls `accept_approved_request()` which:
     - Creates new tenant with company name
     - Updates user's profile: `role = 'staff'`, `tenant_id = new_tenant`
     - Updates request status to `accepted`
   - User is redirected to `/dashboard`
3. If rejected:
   - Guest sees rejection message with reason
   - Can submit a new request

---

## Admin Approval Flow

### Viewing Requests

**Location**: `/admin/tenant-requests`

**Features**:
- Filter by status: All, Pending, Approved, Rejected, Accepted
- Search by company name, email, or user name
- View request details
- Approve or reject pending requests

### Approval Process

1. Admin clicks "Approve" on a pending request
2. Optionally adds notes for the user
3. System calls `approve_tenant_request()` function
4. Function:
   - Updates request `status = 'approved'`
   - Sets `reviewed_by` and `reviewed_at`
   - Creates notification for the user
5. User can now complete setup

### Rejection Process

1. Admin clicks "Reject" on a pending request
2. Should add reason in notes field
3. System calls `reject_tenant_request()` function
4. Function:
   - Updates request `status = 'rejected'`
   - Sets `reviewed_by` and `reviewed_at`
   - Creates notification with rejection reason
5. User sees rejection message

---

## Notification System

### Notification Types

| Type | Trigger | Message |
|------|---------|---------|
| `tenant_request_submitted` | Guest submits request | (For admins) New request received |
| `tenant_request_approved` | Admin approves | Your registration has been approved! |
| `tenant_request_rejected` | Admin rejects | Your registration was not approved |
| `tenant_created` | Guest accepts approval | Welcome to your new company! |
| `role_updated` | Role changes | Your role has been updated |
| `system` | System events | Various system messages |

### Features

- **In-app notifications**: Bell icon in topbar shows unread count
- **Real-time updates**: Using Supabase Realtime subscriptions
- **Mark as read**: Click notification or "Mark all read"
- **Notification history**: View recent notifications

### Database Schema

```sql
CREATE TABLE notifications (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  type notification_type NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  data jsonb DEFAULT '{}',
  is_read boolean DEFAULT false,
  read_at timestamptz,
  created_at timestamptz DEFAULT now()
);
```

---

## Authentication Flow

### Login

1. User enters email and password at `/login`
2. Supabase Auth validates credentials
3. Session is created
4. User profile is fetched (includes role and tenant)
5. Routing based on role:
   - **Guest without tenant**: Redirect to `/onboarding`
   - **Staff/Admin with tenant**: Redirect to `/dashboard`

### Logout

1. User clicks "Sign out" (Đăng xuất) in topbar or guest header
2. `signOut()` is executed via `AuthContext`:
   - Supabase auth session is destroyed (`supabase.auth.signOut()`)
   - Shared client auth state is cleared
   - User is cleanly redirected directly to `/login` via `window.location.href = '/login'`

### Tenant Lock & Unlock Lifecycle (Admin Management)

Administrators have full authority to lock or unlock tenants that have completed registration:

1. **Admin Management UI**:
   - Located at `/admin/tenant-requests` in the "Doanh nghiệp đã hoàn thành" (Completed Tenants) tab.
   - Shows all active and locked companies with owner information, member counts, and lock records.
2. **Lock Action**:
   - Admin clicks "Khoá doanh nghiệp" (Lock Tenant).
   - Admin can input an optional suspension reason (e.g. "Payment overdue", "Terms violation").
   - System calls `toggle_tenant_lock(p_tenant_id, true, reason)`:
     - Sets `tenants.is_locked = true`, `locked_at = now()`, `locked_reason = reason`.
     - Automatically creates system notifications for all members of that tenant.
3. **Access Restriction (`TenantLockedScreen`)**:
   - If a member of a locked tenant logs in or navigates to any protected route, `ProtectedRoute` intercepts them and renders `TenantLockedScreen`.
   - Displays the company name, lock reason, a "Recheck Status" button, and an explicit "Sign out" button.
   - System administrators (`role = 'admin'`) are immune to tenant locking and can always manage and unlock tenants.
4. **Unlock Action**:
   - Admin clicks "Mở khoá" (Unlock Tenant) and confirms.
   - System calls `toggle_tenant_lock(p_tenant_id, false)`:
     - Clears `is_locked`, `locked_at`, `locked_reason`.
     - Notifies members that their company account has been reactivated.
     - Members immediately regain full access upon refresh/navigation.

### Forgot Password & Recovery Flow

1. **Request Reset**:
   - User clicks "Forgot password?" at `/login` and navigates to `/forgot-password`.
   - User inputs their registered email address.
   - Application calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` })`.
   - Page presents a confirmation card with the submitted email, a 60-second cooldown on the resend button, and a link back to `/login`.
2. **Email Verification Link**:
   - User receives an email with an action link pointing to `/reset-password`.
   - The link contains recovery tokens/parameters (`type=recovery` or auth code).
3. **Password Update**:
   - User lands on `/reset-password`.
   - If accessed directly or if link is expired/invalid, an informative "Link Expired or Invalid" card is displayed with a button to request a new link.
   - If recovery token is valid, user inputs new password and confirm password using the `PasswordInput` component (with show/hide eye toggle).
   - Application validates minimum 6 characters and password matching.
   - Application calls `supabase.auth.updateUser({ password })`.
4. **Post-Reset Security**:
   - For security-first design, active recovery session is terminated (`signOut()`).
   - Success screen displays with a countdown timer, then automatically redirects to `/login`.

### Password Visibility Toggle (`PasswordInput`)

- All password fields throughout the application (`Login`, `Register`, `ResetPassword`) use the unified `PasswordInput` component.
- Features an accessible eye icon button (`Eye` / `EyeOff` from Lucide) enabling users to toggle plaintext/masked input.
- Fully localized with `aria-label` for screen readers and optimized keyboard navigation (`tabIndex={-1}`).

### Session Persistence

- Sessions are stored in browser
- `onAuthStateChange` listener handles session changes
- Profile is fetched whenever session changes

---

## Route Protection

### Route Types

| Route | Protection | Description |
|-------|------------|-------------|
| `/login`, `/register` | Public | Anyone can access |
| `/forgot-password`, `/reset-password` | Public | Password recovery flow |
| `/onboarding` | Guest Only | Only guests without tenant |
| `/dashboard`, `/orders`, etc. | Protected + Tenant | Requires auth + tenant |
| `/admin/*` | Admin Only | Requires admin role |

### Protection Logic

```typescript
// ProtectedRoute (requireTenant = true)
1. If loading → Show spinner
2. If not authenticated → Redirect to /login
3. If guest without tenant → Redirect to /onboarding
4. If requireAdmin and not admin → Redirect to /dashboard
5. Otherwise → Show content

// GuestOnlyRoute
1. If loading → Show spinner
2. If not authenticated → Redirect to /login
3. If not guest or has tenant → Redirect to /dashboard
4. Otherwise → Show onboarding
```

---

## Session Management & Expiration Flow

### Overview

CTS ERP implements a centralized, database-backed session duration limit and session invalidation capability controlled by Super Administrators at `/admin/security`.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Super Administrator
    actor User as Standard User / Staff
    participant Frontend as Client App (AuthContext)
    participant DB as Supabase Postgres

    Note over Admin, DB: 1. Admin Configures Global Expiration
    Admin->>Frontend: Select 4h timeout & click Save
    Frontend->>DB: update_session_config(p_timeout_minutes: 240)
    DB-->>Frontend: Updated session_config jsonb

    Note over Admin, DB: 2. Admin Resets User Session
    Admin->>Frontend: Click "Reset Session" for Target User
    Frontend->>DB: reset_user_session(p_user_id)
    DB->>DB: UPDATE profiles SET session_valid_after = now()
    DB->>DB: Create system notification for user

    Note over User, Frontend: 3. Client-Side Enforcement
    Frontend->>Frontend: Periodic check (30s) / On visibility focus
    alt Elapsed Time > timeout_minutes
        Frontend->>Frontend: signOut('session_expired')
        Frontend-->>User: Redirect to /login?reason=session_expired
    else session_valid_after > session_start_time
        Frontend->>Frontend: signOut('session_reset')
        Frontend-->>User: Redirect to /login?reason=session_reset
    end
```

### Key Features

1. **Configurable Global Session Timeout**:
   - Presets: 15m, 30m, 1h, 4h, 8h, 24h (default), 7d, or custom minutes.
   - Enforced client-side via `AuthContext` checking elapsed session time from `cts_session_start_time`.
2. **Global Session Reset**:
   - Super Admin can invalidate all non-admin sessions across the entire platform.
   - Calling Admin's session is excluded so administrative work is not interrupted.
3. **Per-User Session Reset**:
   - Super Admin can target an individual user to immediately terminate their access across all devices.
4. **Transparent Login Notices**:
   - Clean alert banners rendered on `/login` when redirected due to `?reason=session_reset` or `?reason=session_expired`.

---

## Database Functions

### `get_session_config()`

**Security**: SECURITY DEFINER, public authenticated access

**Returns**: `jsonb` configuration containing `timeout_minutes`, `inactivity_timeout_minutes`, `enable_inactivity_timeout`, and `last_global_reset_at`.

### `update_session_config(p_timeout_minutes, p_inactivity_minutes, p_enable_inactivity)`

**Security**: SECURITY DEFINER, requires admin role (`is_admin()`)

**Actions**:
1. Verifies caller has administrator role.
2. Updates `system_settings` table where `key = 'session_config'`.
3. Sets minimum duration boundary (5 minutes).

### `reset_user_session(p_user_id)`

**Security**: SECURITY DEFINER, requires admin role (`is_admin()`)

**Actions**:
1. Verifies caller has administrator role.
2. Updates `profiles.session_valid_after = now()` for target user.
3. Inserts an automated system notification informing the user of the session reset.

### `reset_all_sessions(p_tenant_id)`

**Security**: SECURITY DEFINER, requires admin role (`is_admin()`)

**Actions**:
1. Verifies caller has administrator role.
2. If `p_tenant_id` provided: updates `session_valid_after = now()` for all users in that tenant.
3. If `p_tenant_id` NULL: updates `session_valid_after = now()` for all non-admin users system-wide and records `last_global_reset_at`.

### `get_users_admin()`

**Security**: SECURITY DEFINER, requires admin role (`is_admin()`)

**Returns**: Table of all user accounts joined with auth data, tenant name, and `session_valid_after` timestamps.

### `approve_tenant_request(p_request_id, p_notes)`

**Security**: SECURITY DEFINER, requires admin role

**Actions**:
1. Validates caller is admin
2. Finds pending request
3. Updates status to 'approved'
4. Creates notification for user

### `reject_tenant_request(p_request_id, p_notes)`

**Security**: SECURITY DEFINER, requires admin role

**Actions**:
1. Validates caller is admin
2. Finds pending request
3. Updates status to 'rejected'
4. Creates notification with reason

### `accept_approved_request(p_request_id)`

**Security**: SECURITY DEFINER

**Actions**:
1. Validates request belongs to caller
2. Validates status is 'approved'
3. Creates tenant with company name
4. Updates user profile (role → staff, tenant_id → new)
5. Updates request status to 'accepted'
6. Creates welcome notification

---

## 8. Coal & Fuel Product Management Flow

```mermaid
graph TD
    Staff[Thủ kho / Nhân viên] --> CreateCat[1. Tạo Danh mục: Than củi, Than BBQ, Than đá, Bếp]
    CreateCat --> AddProduct[2. Tạo Sản phẩm than]
    AddProduct --> SetAttrs[3. Thiết lập: Tồn kho, Nguồn gốc xuất xứ, Quy cách bao/kg/tấn, Khối lượng quy đổi]
    SetAttrs --> UploadMedia[4. Tải ảnh thực tế than & quy cách đóng bao]
    UploadMedia --> ActiveListing[5. Sản phẩm hiển thị sẵn sàng cho bán hàng]
```

1. **Category Setup**: Phân loại theo ngành than (Than củi tự nhiên, Than mùn cưa BBQ không khói, Than gáo dừa, Than đá công nghiệp, Bếp nướng).
2. **Product Specification**: Khai báo xuất xứ (Bến Tre, Quảng Ninh...), quy cách đóng bao (10kg, 25kg, tấn), khối lượng quy đổi để tự động tính tải trọng điều xe.
3. **Stock Control**: Theo dõi tồn kho thực tế, cảnh báo khi kho than chạm ngưỡng tối thiểu (`min_stock_level`).

---

## 9. Customer Profiling & Delivery Mapping Flow

```mermaid
graph TD
    Staff[Nhân viên kinh doanh] --> AddCust[1. Nhập thông tin quán ăn / nhà máy]
    AddCust --> SetBiz[2. Chọn loại hình: Nhà hàng BBQ, Quán nướng, Đại lý cấp 2, Nhà máy]
    SetBiz --> MapPin[3. Dán link Google Maps & Tọa độ GPS]
    MapPin --> DeliveryNote[4. Ghi chú đặc thù: Giờ cấm tải, vị trí cửa hạ than, SĐT chủ bếp]
    DeliveryNote --> StorePhoto[5. Tải ảnh mặt tiền quán để tài xế nhận diện]
```

1. Nhân viên lưu trữ mã khách hàng (`KH-001`), tên quán/đại lý, số điện thoại.
2. Lưu trữ **Link vị trí Google Maps** phục vụ tài xế bật dẫn đường tức thì.
3. Lưu hình ảnh biển hiệu/mặt bằng quán để tài xế không giao nhầm địa chỉ.

---

## 10. Order Processing & Weight Calculation Flow

```mermaid
graph TD
    Cust[Khách hàng] --> Call[Đặt than qua Điện thoại / Zalo]
    Call --> Staff[Nhân viên bấm "+ Tạo đơn hàng" tại /orders]
    Staff --> Modal[Mở OrderFormModal trực tiếp không đổi URL]
    Modal --> SelectCust[Chọn khách hàng: Tự điền địa chỉ & Link Maps]
    SelectCust --> AddItems[Thêm dòng hàng: Than bao/kg/tấn + Bếp cồn]
    AddItems --> AutoCalc[Tự động tính: Tiền VND + Trọng lượng kép kg/tấn]
    AutoCalc --> SuggestVehicle[Gợi ý xe: Xe máy / Ba gác / Tải nhẹ / Xe ben]
    SuggestVehicle --> ConfirmOrder[Lưu đơn hàng & Tự động cập nhật danh sách]
```

1. **Modal-First Creation**: Thao tác tạo mới đơn hàng diễn ra ngay trong `OrderFormModal` trên trang `/orders`, không chuyển trang, giúp nhân viên giữ nguyên ngữ cảnh danh sách đơn.
2. **Dual-Unit Weight Calculation**: Tự động nhận diện quy đổi giữa `kg` và `Tấn` (`1 Tấn = 1.000 kg`) và hiển thị trực quan tổng trọng lượng của đơn hàng.
3. **Smart Vehicle Recommendation**:
   - Dưới 150 kg: Gợi ý *Xe máy*.
   - 150 kg - 1.000 kg: Gợi ý *Xe ba gác*.
   - 1.000 kg - 3.500 kg: Gợi ý *Xe tải nhẹ (1.5T - 3.5T)*.
   - Trên 3.500 kg: Gợi ý *Xe tải nặng / Xe ben chuyên dụng*.

---

## 11. E-Invoice Issuance Flow (Hóa Đơn Điện Tử 3 Bước)

```mermaid
sequenceDiagram
    autonumber
    actor KeToan as Kế toán doanh nghiệp
    participant Modal as 3-Step InvoiceFormModal
    participant Adapter as E-Invoice Engine (Mock/MISA/Viettel/VNPT)
    participant CQT as Tổng Cục Thuế / Nhà mạng

    KeToan->>Modal: 1. Mở modal "Lập Hóa Đơn Điện Tử"
    Note over Modal: Bước 1: Khách hàng & Thuế VAT (MST, Tên Cty, Địa chỉ, Email)
    KeToan->>Modal: 2. Nhập/chọn khách hàng & kiểm tra MST
    Note over Modal: Bước 2: Chọn Đơn hàng than & Chi tiết dòng hàng (VAT 8%/10%)
    KeToan->>Modal: 3. Chọn đơn hàng, hệ thống load sản phẩm & tính tiền tự động
    Note over Modal: Bước 3: Xem trước bản tính & Lựa chọn Cổng phát hành
    KeToan->>Modal: 4. Bấm "Ký số & Phát hành Hóa đơn"
    Modal->>Adapter: 5. Gửi payload hóa đơn điện tử chuẩn
    Adapter->>CQT: 6. Ký số HSM & Đăng ký cấp mã CQT
    CQT-->>Adapter: 7. Cấp số HĐ, Mã tra cứu & File PDF
    Adapter-->>Modal: 8. Cập nhật trạng thái "Đã phát hành" (issued)
```

1. **3-Step Wizard Modal**: Thay vì một biểu mẫu dài dễ nhầm lẫn, `InvoiceFormModal` chia thành 3 bước trực quan:
   - **Bước 1 (Thông tin pháp lý & Khách hàng)**: Mã số thuế, Tên doanh nghiệp/Quán, Địa chỉ xuất hóa đơn, Email nhận hóa đơn.
   - **Bước 2 (Liên kết đơn hàng & Thuế VAT)**: Chọn đơn hàng xuất than, kiểm tra các mặt hàng, chọn thuế suất 8% hoặc 10%.
   - **Bước 3 (Xem trước & Ký số)**: Tổng hợp giá trị trước thuế, tiền thuế VAT, tổng thanh toán và lựa chọn nhà cung cấp hóa đơn điện tử (MISA / Viettel / VNPT / Sandbox) để phát hành.

---

## 12. Grab/Shopee Style Live Shipment Tracking Flow

```mermaid
sequenceDiagram
    autonumber
    actor NVKD as Điều phối kho
    actor TaiXe as Tài xế giao than
    actor Khach as Quán nướng / Khách hàng
    participant ERP as CTS ERP Tracking Engine

    NVKD->>ERP: 1. Chỉ định tài xế, SĐT & Biển số xe tải
    ERP->>Khach: 2. Gửi link tra cứu công khai (Zalo/SMS): erp.domain/track/:token
    NVKD->>TaiXe: 3. Chuyển trạng thái: "Đang bốc dỡ than tại bãi kho"
    TaiXe->>ERP: 4. Bấm "Bắt đầu giao": Cập nhật ETA 25 phút
    Khach->>ERP: 5. Khách mở link: Xem mốc thời gian, tài xế, SĐT gọi điện
    TaiXe->>TaiXe: 6. Chạm "Mở Google Maps" để dẫn đường tới quán
    TaiXe->>ERP: 7. Đến nơi: Chụp ảnh bãi than đã hạ & Lấy chữ ký nhận
    TaiXe->>ERP: 8. Hoàn tất đơn: Trạng thái chuyển thành "Đã giao hàng thành công"
```

---

## 13. Quy Chuẩn Giao Diện & Trải Nghiệm Người Dùng ERP (UI/UX Standards)

1. **Modal-First Pattern cho Thêm/Sửa**:
   - Mọi hoạt động Thêm mới và Chỉnh sửa Sản phẩm, Danh mục, Khách hàng, Đơn hàng, Hóa đơn đều hiển thị dạng Modal có độ rộng tối ưu (`max-w-xl` đến `max-w-4xl`), nền mờ toàn màn hình `fixed inset-0 z-50`.
   - Các trang route URL độc lập chỉ dành cho màn hình Chi tiết nghiệp vụ chuyên sâu (`/orders/:id`, `/admin/*`).
2. **Đồng Bộ Chiều Cao và Bố Cục Bộ Lọc**:
   - Tất cả bộ lọc phân loại/trạng thái kế bên thanh tìm kiếm đều dùng component `Select` wrapper chuẩn chiều cao `h-9` (36px), bo góc `rounded-lg`, border `border-slate-200` và icon `ChevronDown` căn giữa.
3. **Định Dạng Tiền Tệ Tự Động (Currency Input)**:
   - Các trường nhập liệu tiền tệ (giá lẻ, giá sỉ, giá vốn, thanh toán) dùng component `CurrencyInput` tự động hiển thị dấu chấm phân cách hàng nghìn `.` chuẩn Việt Nam.
4. **Hỗ Trợ Đơn Vị Kép Khối Lượng (Weight Calculation)**:
   - Hỗ trợ lựa chọn và tự động quy đổi `kg` $\leftrightarrow$ `Tấn` (`1 Tấn = 1.000 kg`) với live preview quy đổi.

---

## 14. Documentation Roadmap

- [x] `docs/BUSINESS_DOMAIN_COAL.md`: Phân tích nghiệp vụ buôn bán than & chất đốt.
- [x] `docs/DATABASE_SCHEMA_V2.md`: Thiết kế schema chi tiết cho toàn bộ các thực thể mở rộng.
- [x] `docs/EINVOICE_INTEGRATION_SPEC.md`: Đặc tả kết nối hóa đơn điện tử Viettel, MISA, VNPT.
- [x] `docs/SHIPMENT_TRACKING_SPEC.md`: Đặc tả giao diện theo dõi vận chuyển trực quan Grab/Shopee.
- [x] `docs/FLOWS.md`: Cập nhật toàn bộ các luồng nghiệp vụ và UI/UX standards.

---

## 15. Quy Trình Chuyển Đổi Nhanh 1 Chạm (1-Click Convert) & Kiểm Soát Tồn Kho Tức Thời

### 15.1 Sơ Đồ Quy Trình Tác Nghiệp 1-Chạm

```mermaid
sequenceDiagram
    autonumber
    actor NVKD as Nhân viên Bán hàng / Kho
    participant Order as Đơn Hàng (Orders)
    participant ModalShip as ShipmentFormModal
    participant ModalInv as InvoiceFormModal
    participant InvDetail as InvoiceDetailModal

    NVKD->>Order: 1. Xem danh sách đơn hoặc trang chi tiết đơn hàng
    alt Tạo chuyến xe giao than
        NVKD->>Order: 2a. Bấm nút "🚚 Điều xe"
        Order->>ModalShip: 3a. Mở modal kèm initialOrderId
        ModalShip->>ModalShip: 4a. Tự động điền: Đơn hàng, địa chỉ, maps url, tải trọng (tấn/kg), loại xe
        NVKD->>ModalShip: 5a. Kiểm tra biển số, tài xế & bấm "Khởi tạo chuyến"
    else Xuất hóa đơn bán hàng / HĐĐT
        NVKD->>Order: 2b. Bấm nút "🧾 HĐĐT"
        Order->>ModalInv: 3b. Mở modal kèm initialOrderId
        ModalInv->>ModalInv: 4b. Tự động điền: Mã đơn, Khách hàng, MST, địa chỉ, tổng tiền hàng
        NVKD->>ModalInv: 5b. Chọn thuế suất 8%/10% & bấm "Phát hành hóa đơn"
    end
    NVKD->>InvDetail: 6. Tại trang Hóa đơn, bấm "Chi tiết" để xem HĐ GTGT chuẩn TT78
    InvDetail->>InvDetail: 7. Bấm "In Hóa Đơn" hoặc "Xác Nhận Đã Thu Tiền" (status: paid)
```

### 15.2 Kiểm Soát Tồn Kho Khả Dụng Khi Lập Đơn (Live Stock Warning)
- Khi nhân viên mở dropdown chọn sản phẩm than, mỗi dòng hiển thị kèm số lượng tồn khả dụng hiện tại: `[Tồn: 150 Bao] (Bao - 25kg)`.
- Khi đã thêm sản phẩm vào đơn, thẻ dòng hàng hiển thị trực quan thông số tồn kho.
- Nếu nhân viên nhập số lượng xuất bán lớn hơn số lượng tồn trong kho, hệ thống hiển thị ngay huy hiệu cảnh báo màu hổ phách: `⚠️ Vượt tồn khả dụng (X Bao)`. Nhân viên vẫn có thể linh hoạt lập đơn nếu đang chờ than về cảng/kho bãi, nhưng có cảnh báo rõ ràng để tránh giao trễ.

### 15.3 Thiết Kế Button Dropdown Menu Thao Tác Nhanh (Table Quick Dropdown Actions)

Nhằm tối ưu hóa không gian hiển thị của bảng dữ liệu, tránh tình trạng hàng nút dàn trải làm vỡ layout, hệ thống áp dụng cấu trúc **"1 Primary Action + 1 Dropdown Menu (Thao tác ▾)"** đồng bộ trên toàn bộ 5 phân hệ cốt lõi:

```
[ Primary Action Button ] [ Thao tác ▾ ]
                                │
                                ├── Nhóm 1: Tiến trình nghiệp vụ chính (Icons + Dòng trạng thái)
                                ├── [Divider]
                                ├── Nhóm 2: Thao tác liên quan & Thông tin bổ sung
                                ├── [Divider]
                                └── Nhóm 3: Tiện ích sao chép / Điều hướng / Xóa
```

#### 1. Quản Lý Đơn Hàng (`OrdersPage`):
- **Nút chính (Primary)**: Chuyển bước quy trình tương ứng với trạng thái đơn (`Xác nhận đơn`, `Xuất bến giao than`, `Hoàn tất đơn`).
- **Dropdown Menu (`Thao tác ▾`)**:
  - `🚚 Điều xe vận chuyển`: Hiển thị kèm tổng khối lượng hàng cần chở (vd: `Tải trọng: 2,500 kg`) $\rightarrow$ Mở `ShipmentFormModal` đã điền sẵn dữ liệu.
  - `🧾 Lập HĐĐT / Bán hàng`: Hiển thị kèm tổng tiền đơn $\rightarrow$ Mở `InvoiceFormModal` tự động điền đơn giá, thuế GTGT.
  - `🖨️ In phiếu đơn hàng`: In nhanh phiếu xuất kho kiêm đơn hàng giao than.
  - `📋 Sao chép mã đơn`: Copy mã đơn (vd: `ORD-2026-001`) vào clipboard.
  - `👁️ Xem chi tiết đơn`: Mở modal chi tiết sản phẩm và lịch trình giao hàng.
  - `🚫 Hủy đơn hàng`: Xác nhận hủy đơn có kiểm tra quyền.

#### 2. Quản Lý Vận Chuyển (`ShipmentsPage`):
- **Nút chính (Primary)**: Chuyển nhanh tiến độ điều vận (`Bốc than lên xe`, `Bắt đầu xuất bến`, `Đã đến nơi nhận`, `Ký biên bản PoD`).
- **Dropdown Menu (`Thao tác ▾`)**:
  - `🗺️ Dẫn đường Google Maps`: Mở vị trí tọa độ GPS hoặc địa chỉ kho bãi của khách hàng.
  - `🔗 Sao chép link tra cứu`: Copy liên kết tracking công khai gửi cho khách hàng / tài xế qua Zalo, SMS.
  - `🖨️ In lệnh điều xe`: In phiếu điều xe kèm hướng dẫn cấm tải.
  - `📋 Sao chép mã vận đơn`: Copy tracking number vào clipboard.
  - `✏️ Điều chỉnh lệnh xe`: Cập nhật biển số, tài xế hoặc trọng tải xe.

#### 3. Quản Lý Hóa Đơn (`InvoicesPage`):
- **Nút chính (Primary)**: `Thu tiền` (chuyển sang `paid` ngay tại dòng cho các hóa đơn chưa thanh toán).
- **Dropdown Menu (`Thao tác ▾`)**:
  - `👁️ Xem bảng kê chi tiết`: Mở modal hạch toán thuế suất 8%/10% và thanh toán.
  - `🖨️ In hóa đơn bán hàng`: In phiếu thu tiền hoặc hóa đơn GTGT.
  - `📥 Tải file PDF HĐĐT`: Tải bản lưu trữ hóa đơn điện tử hợp lệ.
  - `📋 Sao chép số hóa đơn`: Copy số hóa đơn hoặc mã tra cứu CQT vào bộ nhớ tạm.

#### 4. Danh Bạ Khách Hàng (`CustomersPage`):
- **Nút chính (Primary)**: `🛒 Lập đơn` (Mở `OrderFormModal` tự động gắn khách hàng, địa chỉ và lưu ý cấm tải).
- **Dropdown Menu (`Thao tác ▾`)**:
  - `📜 Lịch sử đơn hàng`: Lọc ngay toàn bộ đơn hàng của khách hàng này.
  - `📞 Gọi điện thoại`: Kích hoạt cuộc gọi trực tiếp `tel:...` cho tài xế/nhân viên kinh doanh.
  - `🗺️ Mở định vị Google Maps`: Chỉ đường tới kho bãi/nhà máy của khách hàng.
  - `📋 Sao chép thông tin`: Copy nhanh tên khách hoặc số điện thoại.
  - `✏️ Chỉnh sửa hồ sơ`: Sửa thông tin liên hệ, công nợ, tuyến cấm tải.
  - `🗑️ Xóa đối tác`: Xóa khách hàng kèm cảnh báo an toàn.

#### 5. Quản Lý Kho Than & Mặt Hàng (`ProductsPage`):
- **Nút chính (Primary)**: `Chỉnh kho` (Mở modal mini điều chỉnh tồn kho trong 3 giây).
- **Dropdown Menu (`Thao tác ▾`)**:
  - `📦 Điều chỉnh tồn kho`: Hiển thị số lượng khả dụng hiện tại (vd: `Hiện có: 15.5 tấn`).
  - `⚡ Tạm dừng / Kích hoạt bán`: Bật tắt `is_active` kèm giải thích ngữ cảnh kinh doanh.
  - `✏️ Chỉnh sửa thông số / giá`: Mở modal cấu hình quy cách, đơn giá than.
  - `📋 Sao chép mã SKU`: Copy mã than (vd: `THAN-CAM-01`) vào clipboard.
  - `🗑️ Xóa mặt hàng`: Xóa sản phẩm khỏi danh mục quản lý kho.

---

## 16. Quy Chuẩn Dense Table Layout & Thao Tác Xóa Hàng Loạt (Bulk & Single Delete)

Nhằm tối ưu hóa năng suất làm việc của điều độ viên, nhân viên kho bãi và kế toán khi phải xử lý hàng trăm đơn hàng mỗi ngày, toàn bộ 5 bảng danh mục chính (`Orders`, `Invoices`, `Shipments`, `Customers`, `Products`) được chuẩn hóa theo phong cách **Dense/Compact Spacing**:

### 16.1 Tối Ưu Hóa Không Gian Hiển Thị (Dense Spacing)
- **Cell Padding**: Giảm từ `p-4` xuống `px-3 py-2.5` cho body cells và `px-3 py-2` cho header cells, tăng số lượng dòng hiển thị trên một màn hình lên **gấp 1.8 lần**.
- **Compact Badges & Text**: Giảm font size của badge trạng thái xuống `text-[11px]`, badge ngày tháng `text-xs`, line-height vừa vặn không bị đứt dòng.
- **Micro-KPI Cards**: Các thẻ thống kê nhanh đầu trang sử dụng `p-3.5` hoặc `p-4` thay vì card lớn chiếm diện tích, giúp nhân viên nắm bắt nhanh tổng quan mà vẫn có tối đa diện tích cho bảng dữ liệu.

### 16.2 Thao Tác Xóa Đơn (Single Delete) & Xóa Hàng Loạt (Bulk Delete)
- **Hộp chọn (Checkbox)**:
  - Header Table: Checkbox hỗ trợ trạng thái `indeterminate` (khi chọn một phần) và `checked` (khi chọn toàn bộ trang).
  - Từng dòng dữ liệu: Checkbox độc lập, có `e.stopPropagation()` để không vô tình kích hoạt click mở modal dòng.
- **Thanh Tác Vụ Nổi (Floating Bulk Actions Bar)**:
  - Khi có ít nhất 1 dòng được chọn (`selectedCount > 0`), thanh công cụ màu tối cao cấp sẽ trượt mượt mà lên ở đáy màn hình.
  - Hiển thị số lượng mục đang chọn (vd: `Đã chọn 3 đơn hàng`).
  - Nút **"Bỏ chọn"** giúp clear nhanh trạng thái.
  - Nút hành động nổi bật **"Xóa các mục đã chọn"** (Bulk Delete) màu đỏ kèm biểu tượng thùng rác.
- **Hộp Thoại Xác Nhận An Toàn (Safe Confirmation Dialog)**:
  - Xác nhận rõ ràng số lượng bản ghi sẽ xóa và cảnh báo tính không thể hoàn tác.
  - Hiển thị spinner trạng thái khi đang gửi yêu cầu xóa qua Supabase API.
  - Tự động xóa danh sách `selectedIds` và refresh bảng khi xóa thành công.
  - Hỗ trợ đầy đủ Single Delete từ menu `Thao tác ▾ -> Xóa` cho cả 5 phân hệ (đặc biệt Đơn hàng và Hóa đơn).

---

## 17. Quy Trình Đăng Ký & Tùy Biến Widget Modules Theo Mô Hình Kinh Doanh (Business Type Modules)

Xem chi tiết đặc tả tại [docs/WIDGET_MODULES_SPEC.md](file:///Users/michelnguyen/Desktop/Native%20App%20Projects/cts-erp-app/docs/WIDGET_MODULES_SPEC.md).

### 17.1 Đăng Ký Tenant Với Gợi Ý Module Tự Động (Onboarding)
1. **Khách hàng truy cập** trang đăng ký yêu cầu khởi tạo công ty (`GuestLandingPage`):
   - Bố cục được mở rộng sang chuẩn `max-w-5xl mx-auto` (thay thế giới hạn hẹp `max-w-2xl` cũ), giúp thông tin hiển thị thoáng đãng và trực quan.
   - Các trường thông tin doanh nghiệp (Tên công ty, Địa chỉ, Email, Số điện thoại) được phân bổ dạng 2 cột song song cân đối.
2. **Chọn loại hình kinh doanh**:
   - Dàn đều dạng **Lưới 3 cột (`grid-cols-1 sm:grid-cols-3`)** hiển thị rõ ràng tiêu đề và mô tả chi tiết:
     - `warehouse_yard` (**Quản lý kho & vựa - Mặc định**): Vựa than, bãi vật liệu, trạm cân.
     - `retail_chain` (**Chuỗi cửa hàng & Đại lý**): Chuỗi bán buôn/sỉ, cửa hàng phân phối.
     - `factory_boiler` (**Nhà máy & Cung ứng Lò hơi**): Đơn vị sản xuất, nhà máy tiêu thụ nhiên liệu lớn.
3. **Smart Module Recommendations**: Hệ thống ngay lập tức tick chọn các widget modules tối ưu cho ngành đó. Danh sách module được bố trí dạng **Lưới 3 cột (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`)** kèm badge phân hệ (Kho bãi, Bán hàng, Vận tải, Tài chính). Khách hàng có thể nhấn vào từng thẻ module để bật/tắt theo ý muốn.
4. **Phê duyệt**: Khi Superadmin duyệt yêu cầu, tenant được cấp phát kèm đúng danh sách `widget_modules` đã đăng ký. Khi tài khoản ở trạng thái *Chờ duyệt (Pending)* hoặc *Đã duyệt (Approved)*, giao diện tự động căn giữa trong khung `max-w-xl` thanh lịch.

### 17.2 Tùy Biến Bật/Tắt Widget Modules Dành Cho Manager (`/settings/modules`)
- Người dùng có vai trò `manager` hoặc `superadmin` có thể vào mục **"Cài Đặt -> Widget Modules"** trong Sidebar.
- Giao diện cung cấp switch bật/tắt từng module theo 4 phân hệ:
  - *Kinh doanh & Bán hàng*: `orders_management`, `customer_crm`.
  - *Kho bãi & Vận hành*: `yard_curfew_control`, `shipment_tracking`.
  - *Hàng hóa & Cân tải*: `inventory_stock`, `weighbridge_slip`.
  - *Tài chính & Doanh thu*: `invoice_einvoice`, `revenue_analytics`.
- Nút **"Khôi phục gợi ý theo mô hình"** giúp reset về cấu hình chuẩn của Business Type hiện tại.
- Khi nhấn **"Lưu Cấu Hình Modules"**, tenant cập nhật ngay lập tức vào database, Dashboard tự động tái cấu trúc các KPI và widget tương ứng.

---

## 18. Quy Chuẩn Bố Cục Tái Sử Dụng (Shared Page Layout System) & Bản Đồ Tuyến Giao Hàng Table

Nhằm đảm bảo toàn bộ ứng dụng có giao diện nhất quán, chuyên nghiệp và dễ bảo trì, hệ thống thiết lập bộ tiêu chuẩn bố cục dùng chung (Reusable Page Layout Components) lấy spacing của trang quản lý tồn kho (`ProductsPage.tsx`) làm chuẩn mực tuyệt đối:

### 18.1 Hệ Thống Bố Cục Dùng Chung (`@/components/layout/page`)
1. **`PageContainer`**:
   - Spacing dọc chuẩn: `space-y-3.5 max-w-7xl mx-auto pb-8` kèm hiệu ứng chuyển trang `animate-in fade-in duration-200`.
   - Đảm bảo khoảng cách giữa Header, KPI, Filter bar và Table luôn đồng nhất trên mọi màn hình.
2. **`PageHeader`**:
   - Bố cục responsive `flex flex-col sm:flex-row sm:items-center justify-between gap-3`.
   - Tiêu đề trang: `text-xl sm:text-2xl font-bold tracking-tight text-foreground`.
   - Huy hiệu (Badge): `text-[11px] py-0 px-1.5 font-medium`.
   - Dòng mô tả hướng dẫn: `text-xs text-muted-foreground mt-0.5`.
   - Cụm nút thao tác (Actions): Nút kích thước `h-8 text-xs px-2.5 gap-1.5`.
3. **`PageStatsGrid` & `PageStatCard`**:
   - Lưới KPI co giãn linh hoạt (`columns = 2 | 3 | 4 | 5`) với `gap-2.5`.
   - Thẻ thống kê micro-dense: padding `p-2.5 sm:p-3`, nhãn `text-[10px] uppercase font-semibold`, số liệu `text-lg font-bold leading-tight`, hộp icon `h-8 w-8 rounded-lg`.
4. **`PageFilterBar`**:
   - Khung lọc bo tròn `p-2.5 rounded-xl border border-border/80 shadow-2xs bg-card`.
   - Ô tìm kiếm: `pl-8 h-8 text-xs bg-muted/40`.
   - Dropdown bộ lọc: `h-8 rounded-md border text-xs font-medium`.
5. **`DataTableWrapper`**:
   - Thẻ bao bọc bảng `border-border/80 shadow-2xs overflow-hidden` với thanh cuộn ngang `overflow-x-auto`.
   - Th header cell: `px-3 py-2 text-muted-foreground font-medium text-xs`.
   - Td body cell: `px-3 py-2.5 text-xs`.
   - Tích hợp sẵn trạng thái Loading Spinner và Empty State khi không có kết quả tìm kiếm.

### 18.2 Chuyển Đổi Trang Bản Đồ Tuyến Giao Hàng (`DeliveryMapPage`) Sang Dạng Bảng Đồng Bộ
Trang bản đồ tuyến đường trước đây dùng dạng thẻ chia 2 cột lớn, nay đã được chuyển đổi hoàn toàn sang **Dạng Danh Sách Table Đồng Bộ** với các trang nghiệp vụ khác:
- **Bảng dữ liệu Dense Table**:
  - Checkbox chọn từng dòng và chọn toàn bộ trang, kết nối với thanh tác vụ nổi `BulkActionsBar` (cho phép sao chép hàng loạt địa chỉ tuyến đường của nhiều khách hàng).
  - Cột mã điểm (`code` font-mono), Tên khách & mô hình kinh doanh, Địa chỉ chi tiết kèm biểu tượng MapPin, Số điện thoại hỗ trợ bấm gọi ngay `tel:...`.
  - Cột tình trạng: Badge "Đã có link Maps" / "Chưa có link", và Badge "Lưu ý cấm tải" màu hổ phách nếu có ghi chú đặc thù cho xe ben/xe tải nặng.
  - Cụm thao tác: Nút chính **"Chỉ đường"** (mở trực tiếp Google Maps nếu đã có link) hoặc **"Chi tiết"**, kèm Dropdown **"Thao tác ▾"** chứa các tính năng mở Maps, sao chép địa chỉ, gọi điện và lập nhanh đơn hàng.
- **Hộp thoại Chi Tiết Điểm Nhận Hàng (`DeliveryPointDetailModal`)**:
  - Khi click vào bất kỳ dòng nào trong bảng hoặc chọn "Xem chi tiết", hệ thống mở Modal/Dialog chi tiết kích thước lớn.
  - Hiển thị trực quan: Tên cơ sở, mô hình, địa chỉ đầy đủ, nút lớn **"Mở Google Maps Dẫn Đường"** (mở tab mới an toàn), khung cảnh báo nổi bật **"Lưu ý khung giờ cấm tải & điều kiện dỡ than bãi"** (hướng dẫn tài xế về khung giờ cấm xe tải nặng đô thị và lối vào bãi), cùng nút **"Lập Đơn Cho Điểm Này"** giúp khởi tạo đơn hàng chỉ với 1 click.

---

## 19. Quy Chuẩn Spacing Toàn Màn Hình & Nút Thao Tác Icon Kèm Tooltip Trong Bảng

Nhằm tối ưu hóa triệt để không gian làm việc cho người dùng kế toán, thủ kho và điều phối viên vận tải than, hệ thống nâng cấp quy chuẩn hiển thị với hai cải tiến đột phá:

### 19.1 Quy Chuẩn Spacing Toàn Màn Hình (`AdminTenantRequestsPage` Standard)
- **Loại bỏ giới hạn chiều rộng cứng**: Các trang danh sách và quản trị trước đây bị giới hạn bởi `max-w-7xl` hoặc `max-w-6xl`, gây tình trạng các bảng nhiều cột (như Mã đơn, Khách hàng, Trọng lượng kg/Tấn, Phương tiện, Thành tiền, Trạng thái, Thao tác) bị bó hẹp, co cụm hoặc tràn ngang không cần thiết.
- **Trải rộng toàn màn hình (`w-full`)**: Toàn bộ layout được chuẩn hóa thông qua `PageContainer` (`w-full space-y-3.5 pb-6 animate-in fade-in duration-200`), tận dụng tối đa màn hình độ phân giải cao của máy trạm và laptop.
- **Đồng bộ trang Điều phối vận chuyển (`ShipmentsPage.tsx`)**: Đã chuyển đổi hoàn toàn từ bố cục cũ sang hệ thống dùng chung `PageContainer`, `PageHeader`, `PageStatsGrid` (4 thẻ micro-KPI), `PageFilterBar` và `DataTableWrapper`.

### 19.2 Nút Thao Tác Dạng Icon Kèm Hover Tooltip (`TableActionIconButton`)
- **Vấn đề trước đây**: Cột "Thao tác" trong các bảng chứa các nút văn bản dài ("Xác nhận", "Xuất bến", "Bốc than", "Thao tác ▾"), chiếm từ 180px đến 220px chiều rộng của mỗi dòng.
- **Giải pháp chuyển đổi**:
  - Toàn bộ action buttons trong table chuyển sang component chuẩn `TableActionIconButton` (`@/components/common/TableActionIconButton`).
  - Kích thước siêu gọn: Nút `h-7 w-7 p-0 rounded-md`, icon `h-3.5 w-3.5`. Cột thao tác thu nhỏ xuống chỉ còn **60px – 80px**, giải phóng ngay **100px – 140px** diện tích quý giá cho các cột nội dung.
  - **Hover Tooltip CSS mượt mà**: Khi rê chuột vào nút, bong bóng tooltip hiển thị nhãn đầy đủ (ví dụ: *"Bốc than lên xe"*, *"Xuất bến giao hàng"*, *"Thu tiền nhanh"*, *"Xem lộ trình & ký PoD"*) với hiệu ứng fade-in zoom-in-95 và thuộc tính chuẩn `title={label}`.
  - **Màu sắc nghiệp vụ trực quan (Color Scheme)**:
    - `amber`: Các hành động bốc dỡ than bãi, quản lý kho.
    - `purple`: Vận chuyển xe tải, xuất bến, lộ trình đường đi.
    - `emerald`: Hoàn tất giao nhận, ký nhận số PoD, thu tiền mặt.
    - `blue`: Xác nhận đơn hàng, mở bản đồ Maps.
    - `rose`: Xóa bản ghi, hủy thao tác.
    - `default`: Menu dropdown tác vụ mở rộng (`MoreHorizontal`).
- **Phạm vi áp dụng đồng bộ**:
  - `OrdersPage.tsx`: Icon nút Xác nhận (Blue), Xuất bến (Purple), Hoàn tất (Emerald), Xem chi tiết và Menu tác vụ.
  - `InvoicesPage.tsx`: Icon nút Thu tiền (Emerald), In nhanh (Blue), Xem chi tiết và Menu tác vụ.
  - `ShipmentsPage.tsx`: Icon nút Bốc than (Amber), Xuất bến (Purple), Đến nơi (Blue), Ký PoD (Emerald), Xem lộ trình và In phiếu.
  - `CustomersPage.tsx`: Icon nút Lập đơn (Primary), Chỉnh sửa (Blue) và Menu tác vụ.
  - `ProductsPage.tsx`: Icon nút Chỉnh nhanh tồn kho (+/-) và Menu tác vụ.
  - `DeliveryMapPage.tsx`: Icon nút Mở Maps dẫn đường (Blue), Xem chi tiết modal và Menu tác vụ.
  - `CategoriesPage.tsx`: Icon nút Chỉnh sửa (Primary) và Xóa danh mục (Rose).

### 19.3 Nâng Cấp Toàn Diện UI/UX Trang "Quy Trình Tác Nghiệp" & "Widget Modules"
1. **Quy Trình Tác Nghiệp Chuẩn (`WorkflowGuidePage.tsx`)**:
   - Sử dụng chuẩn `PageContainer` và `PageHeader`.
   - Banner tổng quan thu gọn dạng Micro-Banner sắc nét, kết hợp các nút 1-chạm điều hướng nhanh.
   - 5 bước vận hành SOP (End-to-End Pipeline) được thiết kế dạng thẻ tương tác với biểu tượng nghiệp vụ, badge bước `BƯỚC 01` - `BƯỚC 05`, checklist 2 cột và nút chuyển tiếp trực tiếp đến trang thao tác tương ứng.
   - 2 Thẻ tra cứu nhanh: "Bảng quy đổi trọng lượng than" (Bao 10kg, 25kg, Thùng 12kg, Tấn 1.000kg) và "Lưu ý cấm tải & an toàn bãi than" (Khung giờ cấm tải nội đô TP.HCM/Hà Nội, quy chuẩn xe và quy trình PoD điện tử).
2. **Cài Đặt Mô Hình & Widget Modules (`TenantModulesSettingsPage.tsx`)**:
   - Sử dụng chuẩn `PageContainer` và `PageHeader` với huy hiệu đếm số lượng modules đang bật.
   - Thẻ chọn Mô Hình Kinh Doanh (Business Type) thiết kế dạng 3 cột sang trọng, tích hợp badge "Vựa Than Mặc Định" và radio indicator mượt mà.
   - Danh mục Widget Modules nhóm theo 4 phân hệ (Kho bãi, Bán hàng, Vận chuyển, Tài chính) với switch toggle hiện đại, badge "Khuyên dùng" theo mô hình đã chọn, thanh công cụ "Bật tất cả / Tắt tất cả" và nút "Gợi ý mặc định" 1-chạm.
3. **Bảng Điều Khiển Trung Tâm (`Dashboard.tsx`)**:
   - Chuyển đổi toàn diện sang `PageContainer` toàn màn hình `w-full` và `PageHeader` chuẩn với badge "Kho Sẵn Sàng" và badge mô hình kinh doanh có tương tác click chuyển đến trang cài đặt modules.
   - Các nút thao tác nhanh `h-8`: *Bản Đồ Giao Hàng*, *Quy Trình Tác Nghiệp*, và *Lập Đơn Bán Hàng*.
   - Khối 4 KPI lõi: Ứng dụng `PageStatsGrid` và `PageStatCard` dense siêu gọn (*Tổng Trữ Bãi Than* - amber, *Mặt Hàng Phân Phối* - primary, *Quán BBQ & Đại Lý* - blue, *Đơn Bán Xuất Kho* - purple).
   - Khối Onboarding Pipeline 5 bước SOP: Thu nhỏ thẻ compact `p-2.5`, font chữ chuẩn, hiệu ứng hover mượt mà và nhấp chuyển tiếp trực tiếp đến trang thao tác.
   - Khối tiện ích vận hành (Bản đồ giao than & giờ cấm tải, Cảnh báo tồn kho bãi than): Bố cục 2 cột gọn gàng với `gap-3`, cảnh báo trực quan và phím tắt 1-chạm.

---

## 20. Bảo Mật Cách Ly Dữ Liệu Multi-Tenant, Tra Cứu Live Tracking Ẩn Danh & Tối Ưu UX Onboarding

### 20.1 Cơ Chế Cô Lập Dữ Liệu Tuyệt Đối Giữa Các Tenant (Multi-Tenant Data Isolation)
- **Rà soát & vá lỗ hổng RLS**:
  - Triệt tiêu hoàn toàn chính sách SELECT `public_tracking_token IS NOT NULL` trên bảng `shipments` và các chính sách liên quan trên `orders`, `customers`, `shipment_events`.
  - Phục hồi chính sách RLS chuẩn: Người dùng thuộc tenant nào chỉ có thể truy vấn và tương tác với các bản ghi có `tenant_id` trùng khớp với `get_user_tenant_id()` của mình.
  - Cập nhật toàn bộ API layer (`api/shipments.ts`, `api/products.ts`, `api/customers.ts`, `api/invoices.ts`, `api/productCategories.ts`) để luôn xác thực user hiện tại, tự động gán `tenant_id` từ hồ sơ cá nhân và hỗ trợ lọc rõ ràng theo `tenantId`.
  - Dashboard KPI đếm bản ghi (`products`, `customers`, `orders`) được áp dụng bộ lọc `.eq('tenant_id', tenantId)` nghiêm ngặt cho người dùng không phải Quản trị viên hệ thống.

### 20.2 Quy Trình Tra Cứu Live Tracking Ẩn Danh An Toàn (`get_public_tracking_shipment`)
- Khách hàng nhận hàng và tài xế có thể mở đường dẫn tra cứu lộ trình `/tracking/:token` mà **không cần đăng nhập tài khoản**.
- Frontend gọi Stored Procedure `supabase.rpc('get_public_tracking_shipment', { p_token: trackingToken })` chạy với đặc quyền `SECURITY DEFINER`.
- Stored Procedure kiểm tra token hợp lệ và chỉ trả về đúng dữ liệu của chuyến giao hàng đó (kèm thông tin khách hàng, đơn hàng và các sự kiện mốc thời gian), hoàn toàn không để lộ quyền SELECT trên các bảng dữ liệu gốc.

### 20.3 Quy Trình Lưu & Cập Nhật Phân Hệ Doanh Nghiệp (`update_tenant_settings`)
- Thay vì dựa vào quyền UPDATE trực tiếp trên bảng `tenants` (vốn bị khóa đối với nhân viên), hệ thống cung cấp Stored Procedure `update_tenant_settings(p_business_type, p_widget_modules)`.
- Hàm xác định `tenant_id` của user đang gọi từ bảng `profiles` và cập nhật an toàn cấu hình phân hệ, khắc phục triệt để lỗi `PGRST116: The result contains 0 rows`.

### 20.4 Trải Nghiệm Onboarding & Xét Duyệt Doanh Nghiệp (UI/UX Refinements)
- **Trang Quản trị Yêu cầu Doanh nghiệp (`AdminTenantRequestsPage.tsx`)**:
  - Tự động chuyển đổi các mã mô hình kinh doanh gốc (`warehouse_yard`, `wholesale_distributor`, v.v.) sang tiêu đề tiếng Việt đầy đủ kèm biểu tượng nghiệp vụ (VD: *Quản lý kho & vựa (Than đá, vật liệu, nông sản)*).
  - Bổ sung huy hiệu mô hình kinh doanh cho từng doanh nghiệp trong danh sách quản lý.
- **Trang Chờ Duyệt & Kích Hoạt Doanh Nghiệp (`GuestLandingPage.tsx`)**:
  - Loại bỏ hoàn toàn đoạn văn bản lặp lại khi yêu cầu đã được chấp thuận.
  - Hiển thị khối tóm tắt thông tin doanh nghiệp (Tên công ty, mô hình kinh doanh, email liên hệ) với phong cách trực quan, hiện đại.







