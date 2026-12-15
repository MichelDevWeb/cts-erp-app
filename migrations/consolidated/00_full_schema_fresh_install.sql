-- =============================================================================
-- CTS ERP App - Full Consolidated Database Schema (Fresh Install)
-- =============================================================================
-- This master script sets up the entire database from scratch for a new Supabase project:
-- 1. Extensions & Enums
-- 2. Master Tables & Column Extensions (Tenancy, Identity, Coal ERP, E-Invoices, Logistics)
-- 3. Views
-- 4. Triggers & Helper Functions (RLS tenant_id, is_admin, timestamp automations)
-- 5. Stored Procedures (Onboarding, Session Timeout, Tenant Lock, Soft/Hard User Cleanup)
-- 6. Indexes & Row Level Security (RLS) Policies (including Public Live Tracking)
-- 7. Storage Bucket ('delivery-proofs')
-- 8. Default System Seed Data
-- =============================================================================

-- =============================================================================
-- 1. EXTENSIONS
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- 2. CUSTOM TYPES (ENUMS)
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'manager', 'staff', 'guest', 'customer');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE order_status AS ENUM ('draft', 'confirmed', 'shipped', 'completed', 'canceled');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invoice_status') THEN
    CREATE TYPE invoice_status AS ENUM ('draft', 'issued', 'paid', 'void');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'shipment_status') THEN
    CREATE TYPE shipment_status AS ENUM ('pending', 'in_transit', 'delivered');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'request_status') THEN
    CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected', 'accepted');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_type') THEN
    CREATE TYPE notification_type AS ENUM (
      'tenant_request_submitted',
      'tenant_request_approved',
      'tenant_request_rejected',
      'tenant_created',
      'role_updated',
      'system'
    );
  END IF;
END $$;

-- =============================================================================
-- 3. CORE HELPER FUNCTIONS
-- =============================================================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- =============================================================================
-- 4. TABLES CREATION
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 4.1. Tenants (Doanh Nghiệp / Kho Bãi)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  is_locked boolean DEFAULT false NOT NULL,
  locked_at timestamptz,
  locked_reason text,
  business_type text DEFAULT 'warehouse_yard' NOT NULL,
  widget_modules jsonb DEFAULT '["kpi_yard_tonnage", "kpi_stock_alerts", "workflow_depot_pipeline", "vehicle_dispatch_monitor", "quick_stock_adjust"]'::jsonb NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- RLS Helper: Current User's Tenant ID
CREATE OR REPLACE FUNCTION public.tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- 4.2. Profiles (Hồ Sơ Nhân Sự / Tài Khoản Liên Kết auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  full_name text,
  role user_role DEFAULT 'guest' NOT NULL,
  session_valid_after timestamptz DEFAULT now() NOT NULL,
  session_timeout_minutes integer DEFAULT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.3. System Settings (Cấu Hình Hệ Thống & Session Timeout)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.4. Notifications (Thông Báo Nội Bộ Hệ Thống)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  data jsonb DEFAULT '{}',
  is_read boolean DEFAULT false NOT NULL,
  read_at timestamptz,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.5. Tenant Requests (Yêu Cầu Đăng Ký Doanh Nghiệp Mới)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_requests (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  company_address text,
  company_phone text,
  company_email text,
  business_type text DEFAULT 'warehouse_yard',
  description text,
  selected_modules jsonb DEFAULT '[]'::jsonb,
  status request_status DEFAULT 'pending' NOT NULL,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_notes text,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.6. Product Categories (Loại Sản Phẩm Than & Phụ Kiện)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_categories (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  icon text DEFAULT 'Flame',
  sort_order int DEFAULT 0,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT uq_product_categories_tenant_code UNIQUE (tenant_id, code)
);

-- -----------------------------------------------------------------------------
-- 4.7. Products (Danh Mục Sản Phẩm Than)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.product_categories(id) ON DELETE SET NULL,
  sku text NOT NULL,
  name text NOT NULL,
  description text,
  unit text DEFAULT 'kg',
  price numeric(12, 2) DEFAULT 0 NOT NULL,
  cost_price numeric(12, 2) DEFAULT 0 NOT NULL,
  stock_quantity numeric(12, 2) DEFAULT 0 NOT NULL,
  min_stock_level numeric(12, 2) DEFAULT 10 NOT NULL,
  weight_kg numeric(10, 2) DEFAULT 1.0 NOT NULL,
  origin text,
  images text[] DEFAULT ARRAY[]::text[],
  specifications jsonb DEFAULT '{}'::jsonb,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE (tenant_id, sku)
);

-- -----------------------------------------------------------------------------
-- 4.8. Customers (Khách Hàng / Lò Hơi / Nhà Hàng Nướng / Đại Lý)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text,
  name text NOT NULL,
  business_type text DEFAULT 'other',
  email text,
  phone text,
  address text,
  google_maps_url text,
  latitude double precision,
  longitude double precision,
  avatar_url text,
  contact_person text,
  delivery_notes text,
  credit_limit numeric(12, 2) DEFAULT 0 NOT NULL,
  tax_id text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.9. Orders (Đơn Hàng Xuất Than)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  order_number text,
  status order_status DEFAULT 'draft' NOT NULL,
  order_date timestamptz DEFAULT now() NOT NULL,
  total_amount numeric(12, 2) DEFAULT 0 NOT NULL,
  total_weight_kg numeric(12, 2) DEFAULT 0 NOT NULL,
  suggested_vehicle_type text,
  delivery_address text,
  delivery_maps_url text,
  contact_phone text,
  delivery_date timestamptz,
  notes text,
  curfew_notes text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.10. Order Items (Chi Tiết Mặt Hàng)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity numeric(10, 2) DEFAULT 1 NOT NULL,
  unit_price numeric(12, 2) NOT NULL,
  weight_kg numeric(10, 2) DEFAULT 0 NOT NULL,
  notes text,
  line_total numeric(12, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.11. Invoices (Hóa Đơn Bán Hàng & Hóa Đơn Điện Tử E-Invoice)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  invoice_number text,
  status invoice_status DEFAULT 'draft' NOT NULL,
  invoice_date timestamptz DEFAULT now() NOT NULL,
  due_date timestamptz,
  subtotal numeric(12, 2) DEFAULT 0 NOT NULL,
  tax_rate numeric(5, 2) DEFAULT 8.0 NOT NULL,
  tax_amount numeric(12, 2) DEFAULT 0 NOT NULL,
  total_amount numeric(12, 2) DEFAULT 0 NOT NULL,
  notes text,
  einvoice_provider text DEFAULT 'mock_sandbox',
  einvoice_status text DEFAULT 'not_issued',
  einvoice_series text,
  einvoice_number text,
  einvoice_lookup_code text,
  einvoice_pdf_url text,
  einvoice_xml_url text,
  buyer_tax_id text,
  buyer_company_name text,
  buyer_address text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.12. Shipments (Điều Phối Vận Chuyển & Giao Than)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  tracking_number text,
  status shipment_status DEFAULT 'pending' NOT NULL,
  carrier text,
  driver_name text,
  driver_phone text,
  vehicle_type text DEFAULT 'motorbike',
  license_plate text,
  pickup_address text,
  delivery_address text,
  delivery_maps_url text,
  total_weight_kg numeric(12, 2) DEFAULT 0 NOT NULL,
  public_tracking_token text UNIQUE,
  proof_of_delivery_image text,
  signature_url text,
  eta_minutes integer DEFAULT 30,
  estimated_delivery timestamptz,
  actual_delivery timestamptz,
  notes text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- -----------------------------------------------------------------------------
-- 4.13. Shipment Events (Tiến Trình Giao Hàng Live Tracking Timeline)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipment_events (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  status text NOT NULL,
  title text NOT NULL,
  description text,
  location_name text,
  latitude double precision,
  longitude double precision,
  event_time timestamptz DEFAULT now() NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

-- =============================================================================
-- 5. INDEXES
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_tenant_id ON public.profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_customers_tenant_id ON public.customers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_customers_code ON public.customers(tenant_id, code);
CREATE INDEX IF NOT EXISTS idx_product_categories_tenant_id ON public.product_categories(tenant_id);
CREATE INDEX IF NOT EXISTS idx_products_tenant_id ON public.products(tenant_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_tenant_id ON public.orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant_id ON public.invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_invoices_order_id ON public.invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_shipments_tenant_id ON public.shipments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_shipments_order_id ON public.shipments(order_id);
CREATE INDEX IF NOT EXISTS idx_shipments_tracking_token ON public.shipments(public_tracking_token);
CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment_id ON public.shipment_events(shipment_id);
CREATE INDEX IF NOT EXISTS idx_tenant_requests_user_id ON public.tenant_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_tenant_requests_status ON public.tenant_requests(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(is_read);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_requests_user_pending 
  ON public.tenant_requests (user_id) 
  WHERE status = 'pending';

-- =============================================================================
-- 6. VIEWS
-- =============================================================================
CREATE OR REPLACE VIEW public.tenant_requests_with_user AS
SELECT 
  tr.*,
  p.full_name as user_full_name,
  u.email as user_email
FROM public.tenant_requests tr
LEFT JOIN public.profiles p ON p.id = tr.user_id
LEFT JOIN auth.users u ON u.id = tr.user_id;

GRANT SELECT ON public.tenant_requests_with_user TO authenticated;

-- =============================================================================
-- 7. TRIGGERS FOR UPDATED_AT
-- =============================================================================
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON public.tenants FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_system_settings_updated_at BEFORE UPDATE ON public.system_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_tenant_requests_updated_at BEFORE UPDATE ON public.tenant_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_product_categories_updated_at BEFORE UPDATE ON public.product_categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_order_items_updated_at BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_shipments_updated_at BEFORE UPDATE ON public.shipments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- =============================================================================
-- 8. STORED PROCEDURES & BUSINESS WORKFLOWS
-- =============================================================================

-- 8.1. Auth user registration hook
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, tenant_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    'guest',
    NULL
  );
  
  PERFORM public.create_notification(
    NEW.id,
    'system',
    'Chào mừng bạn đến với CTS ERP!',
    'Vui lòng gửi yêu cầu đăng ký thông tin doanh nghiệp để bắt đầu sử dụng hệ thống.',
    '{}'::jsonb
  );
  
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created') THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
EXCEPTION
  WHEN undefined_table THEN NULL;
END $$;

-- 8.2. Notification functions
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id uuid,
  p_type notification_type,
  p_title text,
  p_message text,
  p_data jsonb DEFAULT '{}'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_notification_id uuid;
BEGIN
  INSERT INTO public.notifications (user_id, type, title, message, data)
  VALUES (p_user_id, p_type, p_title, p_message, p_data)
  RETURNING id INTO v_notification_id;
  RETURN v_notification_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_unread_notification_count()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::integer FROM public.notifications WHERE user_id = auth.uid() AND is_read = false;
$$;

CREATE OR REPLACE FUNCTION public.mark_notification_read(p_notification_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notifications SET is_read = true, read_at = now()
  WHERE id = p_notification_id AND user_id = auth.uid();
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.notifications SET is_read = true, read_at = now()
  WHERE user_id = auth.uid() AND is_read = false;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- 8.3. Tenant Onboarding Approval Functions
CREATE OR REPLACE FUNCTION public.approve_tenant_request(
  p_request_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request tenant_requests%ROWTYPE;
  v_admin_id uuid := auth.uid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can approve tenant requests';
  END IF;

  SELECT * INTO v_request FROM public.tenant_requests WHERE id = p_request_id AND status = 'pending';
  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found or already processed';
  END IF;

  UPDATE public.tenant_requests
  SET 
    status = 'approved',
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    review_notes = p_notes,
    updated_at = now()
  WHERE id = p_request_id;

  PERFORM public.create_notification(
    v_request.user_id,
    'tenant_request_approved',
    'Yêu cầu đăng ký doanh nghiệp đã được duyệt!',
    'Yêu cầu đăng ký "' || v_request.company_name || '" của bạn đã được phê duyệt. Vui lòng bấm để hoàn tất thiết lập.',
    jsonb_build_object('request_id', p_request_id, 'company_name', v_request.company_name)
  );

  RETURN jsonb_build_object('success', true, 'request_id', p_request_id, 'user_id', v_request.user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_tenant_request(
  p_request_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request tenant_requests%ROWTYPE;
  v_admin_id uuid := auth.uid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can reject tenant requests';
  END IF;

  SELECT * INTO v_request FROM public.tenant_requests WHERE id = p_request_id AND status = 'pending';
  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found or already processed';
  END IF;

  UPDATE public.tenant_requests
  SET 
    status = 'rejected',
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    review_notes = p_notes,
    updated_at = now()
  WHERE id = p_request_id;

  PERFORM public.create_notification(
    v_request.user_id,
    'tenant_request_rejected',
    'Yêu cầu đăng ký doanh nghiệp không được duyệt',
    'Rất tiếc yêu cầu đăng ký "' || v_request.company_name || '" chưa được chấp thuận. ' || COALESCE('Lý do: ' || p_notes, 'Vui lòng liên hệ bộ phận hỗ trợ.'),
    jsonb_build_object('request_id', p_request_id, 'company_name', v_request.company_name, 'reason', p_notes)
  );

  RETURN jsonb_build_object('success', true, 'request_id', p_request_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_approved_request(
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request tenant_requests%ROWTYPE;
  v_tenant_id uuid;
  v_user_id uuid := auth.uid();
  v_modules_to_apply jsonb;
  v_business_type text;
BEGIN
  SELECT * INTO v_request
  FROM public.tenant_requests
  WHERE id = p_request_id AND user_id = v_user_id AND status = 'approved';

  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found, not approved, or does not belong to you';
  END IF;

  v_business_type := COALESCE(NULLIF(TRIM(v_request.business_type), ''), 'warehouse_yard');

  IF v_request.selected_modules IS NOT NULL AND jsonb_array_length(v_request.selected_modules) > 0 THEN
    v_modules_to_apply := v_request.selected_modules;
  ELSE
    CASE v_business_type
      WHEN 'wholesale_distributor' THEN
        v_modules_to_apply := '["kpi_revenue_debt", "order_bulk_processing", "einvoice_batch_issuance", "delivery_route_planner"]'::jsonb;
      WHEN 'logistics_fleet' THEN
        v_modules_to_apply := '["fleet_status_board", "live_tracking_map", "pod_digital_sign", "driver_performance"]'::jsonb;
      WHEN 'retail_shop' THEN
        v_modules_to_apply := '["daily_counter_sales", "fast_counter_checkout", "customer_loyalty", "shelf_replenishment"]'::jsonb;
      WHEN 'general_trading' THEN
        v_modules_to_apply := '["kpi_revenue_debt", "workflow_depot_pipeline", "quick_stock_adjust", "einvoice_batch_issuance"]'::jsonb;
      ELSE
        v_modules_to_apply := '["kpi_yard_tonnage", "kpi_stock_alerts", "workflow_depot_pipeline", "vehicle_dispatch_monitor", "quick_stock_adjust"]'::jsonb;
    END CASE;
  END IF;

  INSERT INTO public.tenants (name, business_type, widget_modules, created_at, updated_at)
  VALUES (v_request.company_name, v_business_type, v_modules_to_apply, now(), now())
  RETURNING id INTO v_tenant_id;

  UPDATE public.profiles
  SET tenant_id = v_tenant_id, role = 'staff', updated_at = now()
  WHERE id = v_user_id;

  UPDATE public.tenant_requests
  SET status = 'accepted', tenant_id = v_tenant_id, updated_at = now()
  WHERE id = p_request_id;

  PERFORM public.create_notification(
    v_user_id,
    'tenant_created',
    'Chào mừng đến với doanh nghiệp của bạn!',
    'Doanh nghiệp "' || v_request.company_name || '" đã được kích hoạt thành công.',
    jsonb_build_object('tenant_id', v_tenant_id, 'company_name', v_request.company_name, 'business_type', v_business_type)
  );

  RETURN jsonb_build_object(
    'success', true,
    'tenant_id', v_tenant_id,
    'company_name', v_request.company_name,
    'business_type', v_business_type,
    'widget_modules', v_modules_to_apply
  );
END;
$$;

-- 8.4. Tenant Lock / Unlock Procedure
CREATE OR REPLACE FUNCTION public.toggle_tenant_lock(
  p_tenant_id uuid,
  p_is_locked boolean,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant public.tenants%ROWTYPE;
  v_member record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can lock or unlock tenants';
  END IF;

  SELECT * INTO v_tenant FROM public.tenants WHERE id = p_tenant_id;
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  UPDATE public.tenants
  SET 
    is_locked = p_is_locked,
    locked_at = CASE WHEN p_is_locked THEN now() ELSE NULL END,
    locked_reason = CASE WHEN p_is_locked THEN p_reason ELSE NULL END,
    updated_at = now()
  WHERE id = p_tenant_id;

  FOR v_member IN (SELECT id FROM public.profiles WHERE tenant_id = p_tenant_id) LOOP
    IF p_is_locked THEN
      PERFORM public.create_notification(
        v_member.id,
        'system',
        'Tài khoản doanh nghiệp đã bị tạm khoá',
        COALESCE('Doanh nghiệp "' || v_tenant.name || '" đã bị tạm khoá. Lý do: ' || p_reason, 'Doanh nghiệp "' || v_tenant.name || '" đã bị tạm khoá bởi quản trị viên.'),
        jsonb_build_object('tenant_id', p_tenant_id, 'is_locked', true, 'reason', p_reason)
      );
    ELSE
      PERFORM public.create_notification(
        v_member.id,
        'system',
        'Tài khoản doanh nghiệp đã được mở khoá',
        'Doanh nghiệp "' || v_tenant.name || '" đã được mở khoá và có thể tiếp tục sử dụng hệ thống bình thường.',
        jsonb_build_object('tenant_id', p_tenant_id, 'is_locked', false)
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'tenant_id', p_tenant_id,
    'is_locked', p_is_locked,
    'locked_reason', p_reason
  );
END;
$$;

-- 8.5. Session Expiration & Admin Reset Stored Procedures
CREATE OR REPLACE FUNCTION public.get_session_config()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_config jsonb;
BEGIN
  SELECT value INTO v_config FROM public.system_settings WHERE key = 'session_config';
  IF v_config IS NULL THEN
    v_config := jsonb_build_object(
      'timeout_minutes', 1440,
      'inactivity_timeout_minutes', 120,
      'enable_inactivity_timeout', false,
      'last_global_reset_at', null
    );
  END IF;
  RETURN v_config;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_session_config(
  p_timeout_minutes integer,
  p_inactivity_minutes integer DEFAULT 120,
  p_enable_inactivity boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_current jsonb;
  v_new jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can update session settings';
  END IF;

  SELECT value INTO v_current FROM public.system_settings WHERE key = 'session_config';

  v_new := jsonb_build_object(
    'timeout_minutes', GREATEST(p_timeout_minutes, 5),
    'inactivity_timeout_minutes', GREATEST(p_inactivity_minutes, 5),
    'enable_inactivity_timeout', p_enable_inactivity,
    'last_global_reset_at', v_current->>'last_global_reset_at'
  );

  INSERT INTO public.system_settings (key, value, description, updated_by, updated_at)
  VALUES ('session_config', v_new, 'Global session expiration and inactivity timeout settings', v_admin_id, now())
  ON CONFLICT (key) DO UPDATE
  SET value = v_new, updated_by = v_admin_id, updated_at = now();

  RETURN v_new;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_user_session(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_target_profile public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can reset user sessions';
  END IF;

  SELECT * INTO v_target_profile FROM public.profiles WHERE id = p_user_id;
  IF v_target_profile IS NULL THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  UPDATE public.profiles SET session_valid_after = now(), updated_at = now() WHERE id = p_user_id;

  PERFORM public.create_notification(
    p_user_id,
    'system',
    'Phiên làm việc đã được đặt lại',
    'Phiên đăng nhập của bạn đã được quản trị viên đặt lại vì lý do bảo mật. Vui lòng đăng nhập lại.',
    jsonb_build_object('action', 'session_reset', 'reset_by', v_admin_id, 'timestamp', now())
  );

  RETURN jsonb_build_object('success', true, 'user_id', p_user_id, 'session_valid_after', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_all_sessions(p_tenant_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_count integer := 0;
  v_now timestamptz := now();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can reset all user sessions';
  END IF;

  IF p_tenant_id IS NOT NULL THEN
    UPDATE public.profiles SET session_valid_after = v_now, updated_at = v_now WHERE tenant_id = p_tenant_id;
    GET DIAGNOSTICS v_count = ROW_COUNT;
  ELSE
    UPDATE public.profiles SET session_valid_after = v_now, updated_at = v_now WHERE id <> v_admin_id;
    GET DIAGNOSTICS v_count = ROW_COUNT;

    UPDATE public.system_settings
    SET value = jsonb_set(value, '{last_global_reset_at}', to_jsonb(v_now::text)), updated_by = v_admin_id, updated_at = v_now
    WHERE key = 'session_config';
  END IF;

  RETURN jsonb_build_object('success', true, 'reset_count', v_count, 'reset_at', v_now);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_users_admin()
RETURNS TABLE (
  id uuid,
  email text,
  full_name text,
  role text,
  tenant_id uuid,
  tenant_name text,
  session_valid_after timestamptz,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can view user list';
  END IF;

  RETURN QUERY
  SELECT 
    p.id,
    u.email::text,
    p.full_name,
    p.role::text,
    p.tenant_id,
    t.name AS tenant_name,
    p.session_valid_after,
    p.created_at,
    u.last_sign_in_at
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  LEFT JOIN public.tenants t ON t.id = p.tenant_id
  ORDER BY p.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_user_admin(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_caller_id uuid;
  v_target_tenant_id uuid;
  v_target_role text;
  v_target_email text;
BEGIN
  v_caller_id := auth.uid();

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can delete user accounts';
  END IF;

  IF p_user_id = v_caller_id THEN
    RAISE EXCEPTION 'You cannot delete your own account';
  END IF;

  SELECT tenant_id, role::text INTO v_target_tenant_id, v_target_role FROM public.profiles WHERE id = p_user_id;
  SELECT email::text INTO v_target_email FROM auth.users WHERE id = p_user_id;

  IF v_target_role IS NULL AND v_target_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  UPDATE public.profiles SET tenant_id = NULL WHERE id = p_user_id;

  BEGIN
    UPDATE public.orders SET created_by = NULL WHERE created_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  BEGIN
    UPDATE public.tenant_requests SET reviewed_by = NULL WHERE reviewed_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  BEGIN
    UPDATE public.system_settings SET updated_by = NULL WHERE updated_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  BEGIN
    DELETE FROM public.notifications WHERE user_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN NULL;
  END;

  BEGIN
    DELETE FROM public.tenant_requests WHERE user_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN NULL;
  END;

  DELETE FROM public.profiles WHERE id = p_user_id;
  DELETE FROM auth.users WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'revoked_tenant_id', v_target_tenant_id,
    'message', 'User successfully deleted and tenant association revoked'
  );
END;
$$;

-- =============================================================================
-- 9. ROW LEVEL SECURITY (RLS) & POLICIES
-- =============================================================================
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

-- 9.1. Tenants policies
CREATE POLICY "Users can view their own tenant" ON public.tenants FOR SELECT USING (id = public.tenant_id());
CREATE POLICY "Admins can view all tenants" ON public.tenants FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can update all tenants" ON public.tenants FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Tenant managers can update their own tenant" ON public.tenants FOR UPDATE USING (
  id = public.tenant_id() AND
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role IN ('admin', 'manager', 'staff')
  )
) WITH CHECK (id = public.tenant_id());


-- 9.2. Profiles policies
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Users can view profiles in their tenant" ON public.profiles FOR SELECT USING (tenant_id IS NOT NULL AND tenant_id = public.tenant_id());
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- 9.3. System Settings policies
CREATE POLICY "Anyone can view system settings" ON public.system_settings FOR SELECT USING (true);
CREATE POLICY "Admins can insert or update system settings" ON public.system_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9.4. Notifications policies
CREATE POLICY "Users can view their own notifications" ON public.notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users can update their own notifications" ON public.notifications FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "System can insert notifications" ON public.notifications FOR INSERT WITH CHECK (true);

-- 9.5. Tenant Requests policies
CREATE POLICY "Users can view their own tenant requests" ON public.tenant_requests FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Guests can create tenant requests" ON public.tenant_requests FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can update their own pending requests" ON public.tenant_requests FOR UPDATE USING (user_id = auth.uid() AND status = 'pending') WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admins can view all tenant requests" ON public.tenant_requests FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can update any tenant request" ON public.tenant_requests FOR UPDATE USING (public.is_admin());

-- 9.6. Product Categories policies
CREATE POLICY "Users can view product categories in their tenant" ON public.product_categories FOR SELECT USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can create product categories in their tenant" ON public.product_categories FOR INSERT WITH CHECK (tenant_id = public.tenant_id());
CREATE POLICY "Users can update product categories in their tenant" ON public.product_categories FOR UPDATE USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can delete product categories in their tenant" ON public.product_categories FOR DELETE USING (tenant_id = public.tenant_id());

-- 9.7. Products policies
CREATE POLICY "Users can view products in their tenant" ON public.products FOR SELECT USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can create products in their tenant" ON public.products FOR INSERT WITH CHECK (tenant_id = public.tenant_id());
CREATE POLICY "Users can update products in their tenant" ON public.products FOR UPDATE USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can delete products in their tenant" ON public.products FOR DELETE USING (tenant_id = public.tenant_id());

-- 9.8. Customers policies
CREATE POLICY "Users can view customers in their tenant" ON public.customers FOR SELECT USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can create customers in their tenant" ON public.customers FOR INSERT WITH CHECK (tenant_id = public.tenant_id());
CREATE POLICY "Users can update customers in their tenant" ON public.customers FOR UPDATE USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can delete customers in their tenant" ON public.customers FOR DELETE USING (tenant_id = public.tenant_id());

-- 9.9. Orders policies
CREATE POLICY "Users can view orders in their tenant" ON public.orders FOR SELECT USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can create orders in their tenant" ON public.orders FOR INSERT WITH CHECK (tenant_id = public.tenant_id());
CREATE POLICY "Users can update orders in their tenant" ON public.orders FOR UPDATE USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can delete orders in their tenant" ON public.orders FOR DELETE USING (tenant_id = public.tenant_id());

-- 9.10. Order Items policies
CREATE POLICY "Users can view order items in their tenant" ON public.order_items FOR SELECT USING (
  order_id IN (SELECT id FROM public.orders WHERE tenant_id = public.tenant_id())
);
CREATE POLICY "Users can create order items in their tenant" ON public.order_items FOR INSERT WITH CHECK (
  order_id IN (SELECT id FROM public.orders WHERE tenant_id = public.tenant_id())
);
CREATE POLICY "Users can update order items in their tenant" ON public.order_items FOR UPDATE USING (
  order_id IN (SELECT id FROM public.orders WHERE tenant_id = public.tenant_id())
);
CREATE POLICY "Users can delete order items in their tenant" ON public.order_items FOR DELETE USING (
  order_id IN (SELECT id FROM public.orders WHERE tenant_id = public.tenant_id())
);

-- 9.11. Invoices policies
CREATE POLICY "Users can view invoices in their tenant" ON public.invoices FOR SELECT USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can create invoices in their tenant" ON public.invoices FOR INSERT WITH CHECK (tenant_id = public.tenant_id());
CREATE POLICY "Users can update invoices in their tenant" ON public.invoices FOR UPDATE USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can delete invoices in their tenant" ON public.invoices FOR DELETE USING (tenant_id = public.tenant_id());

-- 9.12. Shipments policies
CREATE POLICY "Users can view shipments in their tenant" ON public.shipments FOR SELECT USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can create shipments in their tenant" ON public.shipments FOR INSERT WITH CHECK (tenant_id = public.tenant_id());
CREATE POLICY "Users can update shipments in their tenant" ON public.shipments FOR UPDATE USING (tenant_id = public.tenant_id());
CREATE POLICY "Users can delete shipments in their tenant" ON public.shipments FOR DELETE USING (tenant_id = public.tenant_id());

-- 9.13. Shipment Events policies
CREATE POLICY "Users can view shipment events for tenant shipments" ON public.shipment_events FOR SELECT USING (
  shipment_id IN (SELECT id FROM public.shipments WHERE tenant_id = public.tenant_id())
);
CREATE POLICY "Users can insert shipment events for tenant shipments" ON public.shipment_events FOR INSERT WITH CHECK (
  shipment_id IN (SELECT id FROM public.shipments WHERE tenant_id = public.tenant_id())
);

-- 9.14. Secure Public Tracking RPC & Tenant Settings Stored Procedures
CREATE OR REPLACE FUNCTION public.get_public_tracking_shipment(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF p_token IS NULL OR TRIM(p_token) = '' THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'shipment', to_jsonb(s.*),
    'order', jsonb_build_object(
      'id', o.id,
      'order_number', o.order_number,
      'total_amount', o.total_amount,
      'total_weight_kg', o.total_weight_kg,
      'customer', jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'phone', c.phone,
        'address', c.address,
        'google_maps_url', c.google_maps_url
      )
    ),
    'events', COALESCE(
      (
        SELECT jsonb_agg(to_jsonb(e.*) ORDER BY e.event_time ASC)
        FROM public.shipment_events e
        WHERE e.shipment_id = s.id
      ),
      '[]'::jsonb
    )
  ) INTO v_result
  FROM public.shipments s
  LEFT JOIN public.orders o ON o.id = s.order_id
  LEFT JOIN public.customers c ON c.id = o.customer_id
  WHERE s.public_tracking_token = p_token;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_tenant_settings(
  p_business_type text,
  p_widget_modules jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid := public.tenant_id();
BEGIN
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'User has no associated tenant';
  END IF;

  UPDATE public.tenants
  SET 
    business_type = COALESCE(NULLIF(TRIM(p_business_type), ''), business_type),
    widget_modules = COALESCE(p_widget_modules, widget_modules),
    updated_at = now()
  WHERE id = v_tenant_id;

  RETURN (
    SELECT jsonb_build_object(
      'id', id,
      'name', name,
      'business_type', business_type,
      'widget_modules', widget_modules
    )
    FROM public.tenants
    WHERE id = v_tenant_id
  );
END;
$$;

-- =============================================================================
-- 10. STORAGE BUCKET CONFIGURATION
-- =============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('delivery-proofs', 'delivery-proofs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view delivery proofs" ON storage.objects;
CREATE POLICY "Public can view delivery proofs" ON storage.objects FOR SELECT USING (bucket_id = 'delivery-proofs');

DROP POLICY IF EXISTS "Users can upload delivery proofs" ON storage.objects;
CREATE POLICY "Users can upload delivery proofs" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'delivery-proofs');

-- =============================================================================
-- 11. GRANTS & SCHEMA CACHE RELOAD
-- =============================================================================
GRANT ALL ON TABLE public.system_settings TO postgres, service_role, authenticated;
GRANT SELECT ON TABLE public.system_settings TO anon;

GRANT EXECUTE ON FUNCTION public.get_session_config() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_session_config(integer, integer, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reset_user_session(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reset_all_sessions(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_users_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_user_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_shipment(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_tenant_settings(text, jsonb) TO authenticated, service_role;


-- =============================================================================
-- 12. INITIAL SEED DATA
-- =============================================================================

-- Default Super Admin Tenant
INSERT INTO public.tenants (id, name, business_type, widget_modules, created_at, updated_at)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'CTS ERP Super Admin Tenant',
  'warehouse_yard',
  '["kpi_yard_tonnage", "kpi_stock_alerts", "workflow_depot_pipeline", "vehicle_dispatch_monitor", "quick_stock_adjust"]'::jsonb,
  now(),
  now()
)
ON CONFLICT (id) DO NOTHING;

-- Default Session Settings
INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES (
  'session_config',
  jsonb_build_object(
    'timeout_minutes', 1440,
    'inactivity_timeout_minutes', 120,
    'enable_inactivity_timeout', false,
    'last_global_reset_at', null
  ),
  'Global session expiration and inactivity timeout settings',
  now()
)
ON CONFLICT (key) DO NOTHING;

-- Default Product Categories
INSERT INTO public.product_categories (tenant_id, code, name, description, icon, sort_order)
VALUES 
  ('00000000-0000-0000-0000-000000000001', 'THAN-CUI', 'Than Củi Tự Nhiên', 'Than đước Năm Căn, than cà phê Tây Nguyên, than bạch đàn, than nhãn tự nhiên', 'Flame', 1),
  ('00000000-0000-0000-0000-000000000001', 'THAN-BBQ', 'Than Nướng BBQ Không Khói', 'Than ép mùn cưa Binchotan, than gáo dừa ép thỏi, than nướng sạch nhà hàng', 'Sparkles', 2),
  ('00000000-0000-0000-0000-000000000001', 'THAN-DA', 'Than Đá Công Nghiệp', 'Than đá cục Quảng Ninh, than cám 4a, than antraxit cho lò hơi & lọc nước', 'Mountain', 3),
  ('00000000-0000-0000-0000-000000000001', 'THAN-DAN-DUNG', 'Than Sinh Hoạt Dân Dụng', 'Than tổ ong sạch, viên nén mùn cưa Wood Pellet phục vụ dân dụng', 'Boxes', 4),
  ('00000000-0000-0000-0000-000000000001', 'BEP-PHU-KIEN', 'Bếp Nướng & Phụ Kiện', 'Bếp nướng than hoa không khói, cồn thạch mồi lửa, vỉ nướng, kẹp gắp than', 'Utensils', 5)
ON CONFLICT (tenant_id, code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 11. TỰ ĐỘNG ĐỒNG BỘ TỒN KHO, TÍNH DƯ NỢ & CẤU HÌNH MISA MEINVOICE (MIGRATION 011)
-- -----------------------------------------------------------------------------
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS inventory_deducted boolean DEFAULT false NOT NULL;

CREATE OR REPLACE FUNCTION public.sync_order_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item RECORD;
BEGIN
  IF (NEW.status IN ('confirmed', 'shipped', 'completed')) AND (OLD.inventory_deducted = false) THEN
    FOR v_item IN 
      SELECT product_id, quantity 
      FROM public.order_items 
      WHERE order_id = NEW.id
    LOOP
      UPDATE public.products
      SET 
        stock_quantity = GREATEST(0, stock_quantity - v_item.quantity),
        updated_at = now()
      WHERE id = v_item.product_id;
    END LOOP;
    NEW.inventory_deducted := true;

  ELSIF (NEW.status = 'canceled') AND (OLD.inventory_deducted = true) THEN
    FOR v_item IN 
      SELECT product_id, quantity 
      FROM public.order_items 
      WHERE order_id = NEW.id
    LOOP
      UPDATE public.products
      SET 
        stock_quantity = stock_quantity + v_item.quantity,
        updated_at = now()
      WHERE id = v_item.product_id;
    END LOOP;
    NEW.inventory_deducted := false;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_inventory_sync ON public.orders;
CREATE TRIGGER trg_order_inventory_sync
  BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_order_inventory();

CREATE OR REPLACE FUNCTION public.get_customer_debt_summary(p_customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_credit_limit numeric(12, 2) := 0;
  v_unpaid_invoices_total numeric(12, 2) := 0;
  v_unpaid_orders_total numeric(12, 2) := 0;
  v_total_debt numeric(12, 2) := 0;
  v_remaining_credit numeric(12, 2) := 0;
  v_is_exceeded boolean := false;
BEGIN
  SELECT COALESCE(credit_limit, 0)
  INTO v_credit_limit
  FROM public.customers
  WHERE id = p_customer_id;

  SELECT COALESCE(SUM(total_amount), 0)
  INTO v_unpaid_invoices_total
  FROM public.invoices i
  JOIN public.orders o ON o.id = i.order_id
  WHERE o.customer_id = p_customer_id
    AND i.status IN ('draft', 'issued');

  SELECT COALESCE(SUM(o.total_amount), 0)
  INTO v_unpaid_orders_total
  FROM public.orders o
  WHERE o.customer_id = p_customer_id
    AND o.status IN ('confirmed', 'shipped')
    AND NOT EXISTS (
      SELECT 1 FROM public.invoices inv WHERE inv.order_id = o.id
    );

  v_total_debt := v_unpaid_invoices_total + v_unpaid_orders_total;

  IF v_credit_limit > 0 THEN
    v_remaining_credit := v_credit_limit - v_total_debt;
    v_is_exceeded := (v_total_debt > v_credit_limit);
  ELSE
    v_remaining_credit := 0;
    v_is_exceeded := false;
  END IF;

  RETURN jsonb_build_object(
    'customer_id', p_customer_id,
    'credit_limit', v_credit_limit,
    'total_debt', v_total_debt,
    'unpaid_invoices_debt', v_unpaid_invoices_total,
    'unbilled_orders_debt', v_unpaid_orders_total,
    'remaining_credit', v_remaining_credit,
    'is_exceeded', v_is_exceeded
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_customer_debt_summary(uuid) TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.tenant_einvoice_configs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider text DEFAULT 'misa' NOT NULL,
  tax_code text NOT NULL,
  app_id text,
  username text NOT NULL,
  password_hash text NOT NULL,
  invoice_template_code text DEFAULT '1/001' NOT NULL,
  invoice_series text DEFAULT 'C24TML' NOT NULL,
  esign_type text DEFAULT 'hsm_cloud' NOT NULL,
  esign_serial text,
  is_sandbox boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(tenant_id, provider)
);

CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT public.tenant_id();
$$;

ALTER TABLE public.tenant_einvoice_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tenant users can view their own einvoice config" ON public.tenant_einvoice_configs;
CREATE POLICY "Tenant users can view their own einvoice config"
  ON public.tenant_einvoice_configs FOR SELECT
  TO authenticated
  USING (tenant_id = public.tenant_id());

DROP POLICY IF EXISTS "Tenant managers can insert their own einvoice config" ON public.tenant_einvoice_configs;
CREATE POLICY "Tenant managers can insert their own einvoice config"
  ON public.tenant_einvoice_configs FOR INSERT
  TO authenticated
  WITH CHECK (tenant_id = public.tenant_id());

DROP POLICY IF EXISTS "Tenant managers can update their own einvoice config" ON public.tenant_einvoice_configs;
CREATE POLICY "Tenant managers can update their own einvoice config"
  ON public.tenant_einvoice_configs FOR UPDATE
  TO authenticated
  USING (tenant_id = public.tenant_id());

DROP POLICY IF EXISTS "Tenant managers can delete their own einvoice config" ON public.tenant_einvoice_configs;
CREATE POLICY "Tenant managers can delete their own einvoice config"
  ON public.tenant_einvoice_configs FOR DELETE
  TO authenticated
  USING (tenant_id = public.tenant_id());

NOTIFY pgrst, 'reload schema';



-- -----------------------------------------------------------------------------
-- 12. P0 SECURITY HARDENING (MIGRATION 012) - giữ đồng bộ với migrations/012_p0_security_hardening.sql
-- -----------------------------------------------------------------------------
-- =============================================================================
-- MIGRATION 012: P0 SECURITY HARDENING
-- =============================================================================
-- Fixes for the critical (P0) issues found in the project review:
--   1. Privilege escalation: users could UPDATE their own profiles.role/tenant_id
--      (e.g. become 'admin' or join another tenant) and unlock their own tenant.
--   2. Role-based access: destructive operations now need role 'manager'
--      (or platform 'admin'); company founders become 'manager'.
--   3. MISA credentials: the password moves out of tenant_einvoice_configs into
--      Supabase Vault (encrypted). Only the service_role (Edge Function) can
--      read it, through get_einvoice_credentials().
--   4. E-invoice fields (number, lookup code, status 'issued'…) can only be
--      written by the server (Edge Function / service_role), never by the browser.
--   5. Orders are created through the create_order_with_items() RPC: one
--      transaction, totals computed on the server, per-tenant sequential
--      numbering (DH-YYYYMMDD-0001).
--   6. Public tracking: tokens are generated in the database with
--      gen_random_uuid() (cryptographically secure), the public RPC returns
--      only whitelisted fields, and links expire 7 days after delivery.
--   7. Smaller holes: anyone could insert notifications for any user; anonymous
--      users could upload to the 'delivery-proofs' bucket.
--
-- Idempotent: safe to run more than once.
-- Requirement: Supabase Vault (extension supabase_vault), which every hosted
-- Supabase project has.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS supabase_vault CASCADE;

-- =============================================================================
-- 1. ROLE HELPERS
-- =============================================================================

-- Current user's role (SECURITY DEFINER so it can be used inside RLS policies
-- without recursion on profiles).
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::text FROM public.profiles WHERE id = auth.uid();
$$;

-- Tenant manager (or platform super admin).
CREATE OR REPLACE FUNCTION public.is_tenant_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_app_role() IN ('manager', 'admin'), false);
$$;

-- Tenant member who may do day-to-day work (staff, manager, admin).
CREATE OR REPLACE FUNCTION public.is_tenant_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_app_role() IN ('staff', 'manager', 'admin'), false)
     AND public.tenant_id() IS NOT NULL;
$$;

-- TRUE when the statement comes straight from the browser through PostgREST
-- (role authenticated/anon). Inside SECURITY DEFINER functions or the
-- service_role (Edge Functions) this returns FALSE.
-- IMPORTANT: must NOT be SECURITY DEFINER, otherwise current_user is the owner.
CREATE OR REPLACE FUNCTION public.is_direct_client_call()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user IN ('authenticated', 'anon');
$$;

-- TRUE if any of p_keys differs between two row images. Works with jsonb so
-- triggers do not break on databases where a column is missing/renamed
-- (e.g. invoices.issue_date vs invoices.invoice_date).
CREATE OR REPLACE FUNCTION public.row_keys_changed(p_old jsonb, p_new jsonb, p_keys text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM unnest(p_keys) AS k
    WHERE (p_old -> k) IS DISTINCT FROM (p_new -> k)
  );
$$;

GRANT EXECUTE ON FUNCTION public.current_app_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_tenant_manager() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_tenant_member() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_direct_client_call() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.row_keys_changed(jsonb, jsonb, text[]) TO anon, authenticated, service_role;

-- =============================================================================
-- 2. PROFILES: block privilege escalation
-- =============================================================================
CREATE OR REPLACE FUNCTION public.guard_profile_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_direct_client_call() OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role IS DISTINCT FROM 'guest'::user_role OR NEW.tenant_id IS NOT NULL THEN
      RAISE EXCEPTION 'Không được tự gán vai trò hoặc doanh nghiệp khi tạo hồ sơ'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.session_valid_after IS DISTINCT FROM OLD.session_valid_after
     OR NEW.session_timeout_minutes IS DISTINCT FROM OLD.session_timeout_minutes
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Không có quyền thay đổi vai trò, doanh nghiệp hoặc cấu hình phiên của tài khoản'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_profiles_guard ON public.profiles;
CREATE TRIGGER trg_00_profiles_guard
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_changes();

-- =============================================================================
-- 3. TENANTS: only managers may edit, nobody but the admin may unlock
-- =============================================================================
CREATE OR REPLACE FUNCTION public.guard_tenant_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_direct_client_call() OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.is_locked IS DISTINCT FROM OLD.is_locked
     OR NEW.locked_at IS DISTINCT FROM OLD.locked_at
     OR NEW.locked_reason IS DISTINCT FROM OLD.locked_reason
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Chỉ quản trị viên hệ thống mới được khóa/mở khóa doanh nghiệp'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_tenants_guard ON public.tenants;
CREATE TRIGGER trg_00_tenants_guard
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.guard_tenant_changes();

DROP POLICY IF EXISTS "Tenant managers can update their own tenant" ON public.tenants;
CREATE POLICY "Tenant managers can update their own tenant"
  ON public.tenants FOR UPDATE
  USING (id = public.tenant_id() AND public.is_tenant_manager())
  WITH CHECK (id = public.tenant_id());

-- Company founder becomes 'manager' (previously 'staff', which made it
-- impossible to separate permissions inside a company).
CREATE OR REPLACE FUNCTION public.accept_approved_request(
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request tenant_requests%ROWTYPE;
  v_tenant_id uuid;
  v_user_id uuid := auth.uid();
  v_modules_to_apply jsonb;
  v_business_type text;
BEGIN
  SELECT * INTO v_request
  FROM public.tenant_requests
  WHERE id = p_request_id AND user_id = v_user_id AND status = 'approved';

  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found, not approved, or does not belong to you';
  END IF;

  v_business_type := COALESCE(NULLIF(TRIM(v_request.business_type), ''), 'warehouse_yard');

  IF v_request.selected_modules IS NOT NULL AND jsonb_array_length(v_request.selected_modules) > 0 THEN
    v_modules_to_apply := v_request.selected_modules;
  ELSE
    CASE v_business_type
      WHEN 'wholesale_distributor' THEN
        v_modules_to_apply := '["kpi_revenue_debt", "order_bulk_processing", "einvoice_batch_issuance", "delivery_route_planner"]'::jsonb;
      WHEN 'logistics_fleet' THEN
        v_modules_to_apply := '["fleet_status_board", "live_tracking_map", "pod_digital_sign", "driver_performance"]'::jsonb;
      WHEN 'retail_shop' THEN
        v_modules_to_apply := '["daily_counter_sales", "fast_counter_checkout", "customer_loyalty", "shelf_replenishment"]'::jsonb;
      WHEN 'general_trading' THEN
        v_modules_to_apply := '["kpi_revenue_debt", "workflow_depot_pipeline", "quick_stock_adjust", "einvoice_batch_issuance"]'::jsonb;
      ELSE
        v_modules_to_apply := '["kpi_yard_tonnage", "kpi_stock_alerts", "workflow_depot_pipeline", "vehicle_dispatch_monitor", "quick_stock_adjust"]'::jsonb;
    END CASE;
  END IF;

  INSERT INTO public.tenants (name, business_type, widget_modules, created_at, updated_at)
  VALUES (v_request.company_name, v_business_type, v_modules_to_apply, now(), now())
  RETURNING id INTO v_tenant_id;

  UPDATE public.profiles
  SET tenant_id = v_tenant_id, role = 'manager', updated_at = now()
  WHERE id = v_user_id;

  UPDATE public.tenant_requests
  SET status = 'accepted', tenant_id = v_tenant_id, updated_at = now()
  WHERE id = p_request_id;

  PERFORM public.create_notification(
    v_user_id,
    'tenant_created',
    'Chào mừng đến với doanh nghiệp của bạn!',
    'Doanh nghiệp "' || v_request.company_name || '" đã được kích hoạt thành công.',
    jsonb_build_object('tenant_id', v_tenant_id, 'company_name', v_request.company_name, 'business_type', v_business_type)
  );

  RETURN jsonb_build_object(
    'success', true,
    'tenant_id', v_tenant_id,
    'company_name', v_request.company_name,
    'business_type', v_business_type,
    'widget_modules', v_modules_to_apply
  );
END;
$$;

-- Promote existing founders (accepted requesters still 'staff') to 'manager'.
UPDATE public.profiles p
SET role = 'manager', updated_at = now()
FROM public.tenant_requests tr
WHERE tr.status = 'accepted'
  AND tr.user_id = p.id
  AND tr.tenant_id = p.tenant_id
  AND p.role = 'staff';

-- =============================================================================
-- 4. NOTIFICATIONS & STORAGE
-- =============================================================================
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
CREATE POLICY "System can insert notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users can upload delivery proofs" ON storage.objects;
CREATE POLICY "Users can upload delivery proofs"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'delivery-proofs' AND public.is_tenant_member());

-- =============================================================================
-- 5. DELETE PERMISSIONS: managers only
-- =============================================================================
DROP POLICY IF EXISTS "Users can delete product categories in their tenant" ON public.product_categories;
CREATE POLICY "Users can delete product categories in their tenant"
  ON public.product_categories FOR DELETE
  USING (tenant_id = public.tenant_id() AND public.is_tenant_manager());

DROP POLICY IF EXISTS "Users can delete products in their tenant" ON public.products;
CREATE POLICY "Users can delete products in their tenant"
  ON public.products FOR DELETE
  USING (tenant_id = public.tenant_id() AND public.is_tenant_manager());

DROP POLICY IF EXISTS "Users can delete customers in their tenant" ON public.customers;
CREATE POLICY "Users can delete customers in their tenant"
  ON public.customers FOR DELETE
  USING (tenant_id = public.tenant_id() AND public.is_tenant_manager());

DROP POLICY IF EXISTS "Users can delete orders in their tenant" ON public.orders;
CREATE POLICY "Users can delete orders in their tenant"
  ON public.orders FOR DELETE
  USING (tenant_id = public.tenant_id() AND public.is_tenant_manager());

DROP POLICY IF EXISTS "Users can delete shipments in their tenant" ON public.shipments;
CREATE POLICY "Users can delete shipments in their tenant"
  ON public.shipments FOR DELETE
  USING (tenant_id = public.tenant_id() AND public.is_tenant_manager());

-- Issued e-invoices are legal documents: they can only be cancelled through
-- MISA (status 'void'), never deleted.
DROP POLICY IF EXISTS "Users can delete invoices in their tenant" ON public.invoices;
CREATE POLICY "Users can delete invoices in their tenant"
  ON public.invoices FOR DELETE
  USING (
    tenant_id = public.tenant_id()
    AND public.is_tenant_manager()
    AND COALESCE(einvoice_status, 'not_issued') NOT IN ('issued', 'processing', 'cancelled')
  );

-- =============================================================================
-- 6. ORDERS: server-side creation, protected totals, numbering
-- =============================================================================

-- 6.1 Per-tenant document counters (orders, invoices, …)
CREATE TABLE IF NOT EXISTS public.tenant_document_counters (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  doc_type text NOT NULL,
  period text NOT NULL,
  last_value integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, doc_type, period)
);
ALTER TABLE public.tenant_document_counters ENABLE ROW LEVEL SECURITY;
-- No policies: only SECURITY DEFINER functions touch this table.
REVOKE ALL ON TABLE public.tenant_document_counters FROM anon, authenticated;

-- Atomic: INSERT … ON CONFLICT DO UPDATE takes a row lock, so two concurrent
-- calls can never get the same number.
CREATE OR REPLACE FUNCTION public.next_document_number(
  p_tenant_id uuid,
  p_doc_type text,
  p_prefix text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_period text := to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD');
  v_value integer;
BEGIN
  INSERT INTO public.tenant_document_counters AS c (tenant_id, doc_type, period, last_value)
  VALUES (p_tenant_id, p_doc_type, v_period, 1)
  ON CONFLICT (tenant_id, doc_type, period)
  DO UPDATE SET last_value = c.last_value + 1, updated_at = now()
  RETURNING last_value INTO v_value;

  RETURN p_prefix || '-' || v_period || '-' || lpad(v_value::text, 4, '0');
END;
$$;
REVOKE ALL ON FUNCTION public.next_document_number(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_document_number(uuid, text, text) TO service_role;

-- Unique order numbers per tenant (only when existing data allows it).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE order_number IS NOT NULL
    GROUP BY tenant_id, order_number HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_tenant_order_number
      ON public.orders(tenant_id, order_number) WHERE order_number IS NOT NULL;
  ELSE
    RAISE NOTICE 'Có số đơn hàng trùng lặp: bỏ qua tạo unique index uq_orders_tenant_order_number. Hãy xử lý dữ liệu trùng rồi chạy lại.';
  END IF;
END $$;

-- 6.2 Create an order and its lines in one transaction.
--   p_order: { customer_id, status ('draft'|'confirmed'), order_date,
--              suggested_vehicle_type, delivery_address, delivery_maps_url,
--              contact_phone, delivery_date, notes, curfew_notes }
--   p_items: [{ product_id, quantity, unit_price?, weight_kg?, notes? }]
--   unit_price omitted -> product list price. weight_kg is the line total weight;
--   omitted -> products.weight_kg * quantity.
CREATE OR REPLACE FUNCTION public.create_order_with_items(
  p_order jsonb,
  p_items jsonb
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid := public.tenant_id();
  v_customer_id uuid;
  v_status text := COALESCE(NULLIF(p_order->>'status', ''), 'draft');
  v_item jsonb;
  v_product public.products%ROWTYPE;
  v_qty numeric;
  v_price numeric;
  v_weight numeric;
  v_total numeric := 0;
  v_total_weight numeric := 0;
  v_order public.orders%ROWTYPE;
BEGIN
  IF v_tenant_id IS NULL OR NOT public.is_tenant_member() THEN
    RAISE EXCEPTION 'Bạn không có quyền lập đơn hàng' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM public.tenants WHERE id = v_tenant_id AND is_locked) THEN
    RAISE EXCEPTION 'Doanh nghiệp đang bị khóa' USING ERRCODE = '42501';
  END IF;

  IF v_status NOT IN ('draft', 'confirmed') THEN
    RAISE EXCEPTION 'Trạng thái đơn mới chỉ được là draft hoặc confirmed';
  END IF;

  v_customer_id := NULLIF(p_order->>'customer_id', '')::uuid;
  IF v_customer_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.customers WHERE id = v_customer_id AND tenant_id = v_tenant_id
  ) THEN
    RAISE EXCEPTION 'Khách hàng không hợp lệ';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Đơn hàng phải có ít nhất một mặt hàng';
  END IF;

  -- Always insert as draft: the inventory trigger fires on status change.
  INSERT INTO public.orders (
    tenant_id, customer_id, order_number, status, order_date,
    suggested_vehicle_type, delivery_address, delivery_maps_url,
    contact_phone, delivery_date, notes, curfew_notes, created_by
  )
  VALUES (
    v_tenant_id,
    v_customer_id,
    public.next_document_number(v_tenant_id, 'order', 'DH'),
    'draft',
    COALESCE(NULLIF(p_order->>'order_date', '')::timestamptz, now()),
    NULLIF(p_order->>'suggested_vehicle_type', ''),
    NULLIF(p_order->>'delivery_address', ''),
    NULLIF(p_order->>'delivery_maps_url', ''),
    NULLIF(p_order->>'contact_phone', ''),
    NULLIF(p_order->>'delivery_date', '')::timestamptz,
    NULLIF(p_order->>'notes', ''),
    NULLIF(p_order->>'curfew_notes', ''),
    auth.uid()
  )
  RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = NULLIF(v_item->>'product_id', '')::uuid AND tenant_id = v_tenant_id;

    IF v_product.id IS NULL THEN
      RAISE EXCEPTION 'Sản phẩm không hợp lệ: %', v_item->>'product_id';
    END IF;

    v_qty := NULLIF(v_item->>'quantity', '')::numeric;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Số lượng của "%" phải lớn hơn 0', v_product.name;
    END IF;

    v_price := COALESCE(NULLIF(v_item->>'unit_price', '')::numeric, v_product.price);
    IF v_price < 0 THEN
      RAISE EXCEPTION 'Đơn giá của "%" không hợp lệ', v_product.name;
    END IF;

    v_weight := COALESCE(NULLIF(v_item->>'weight_kg', '')::numeric, v_product.weight_kg * v_qty, 0);
    IF v_weight < 0 THEN
      RAISE EXCEPTION 'Khối lượng của "%" không hợp lệ', v_product.name;
    END IF;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, weight_kg, notes)
    VALUES (v_order.id, v_product.id, v_qty, v_price, v_weight, NULLIF(v_item->>'notes', ''));

    v_total := v_total + round(v_qty * v_price, 2);
    v_total_weight := v_total_weight + v_weight;
  END LOOP;

  UPDATE public.orders
  SET total_amount = v_total,
      total_weight_kg = v_total_weight,
      status = v_status::order_status
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;
REVOKE ALL ON FUNCTION public.create_order_with_items(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_with_items(jsonb, jsonb) TO authenticated, service_role;

-- 6.3 Orders and order lines can no longer be written directly by the browser.
DROP POLICY IF EXISTS "Users can create orders in their tenant" ON public.orders;
DROP POLICY IF EXISTS "Users can create order items in their tenant" ON public.order_items;
DROP POLICY IF EXISTS "Users can update order items in their tenant" ON public.order_items;
DROP POLICY IF EXISTS "Users can delete order items in their tenant" ON public.order_items;

-- 6.4 Fields the browser may not change on an existing order.
CREATE OR REPLACE FUNCTION public.guard_order_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_direct_client_call() THEN
    RETURN NEW;
  END IF;

  IF public.row_keys_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY[
       'tenant_id', 'order_number', 'customer_id', 'total_amount',
       'total_weight_kg', 'inventory_deducted', 'created_by']) THEN
    RAISE EXCEPTION 'Không được sửa trực tiếp số đơn, khách hàng, tổng tiền hoặc trạng thái kho của đơn hàng'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- Name starts with trg_00_ so it runs BEFORE trg_order_inventory_sync
-- (triggers fire in alphabetical order), which changes inventory_deducted.
DROP TRIGGER IF EXISTS trg_00_orders_guard ON public.orders;
CREATE TRIGGER trg_00_orders_guard
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_order_changes();

-- 6.5 Deleting an order whose stock was already deducted puts the stock back.
CREATE OR REPLACE FUNCTION public.restore_inventory_on_order_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.inventory_deducted THEN
    UPDATE public.products p
    SET stock_quantity = p.stock_quantity + oi.quantity,
        updated_at = now()
    FROM public.order_items oi
    WHERE oi.order_id = OLD.id AND p.id = oi.product_id;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_restore_inventory_on_delete ON public.orders;
CREATE TRIGGER trg_order_restore_inventory_on_delete
  BEFORE DELETE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.restore_inventory_on_order_delete();

-- =============================================================================
-- 7. INVOICES: e-invoice fields are written by the server only
-- =============================================================================
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS einvoice_issued_at timestamptz;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS einvoice_last_error text;

CREATE OR REPLACE FUNCTION public.guard_invoice_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_direct_client_call() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- A new invoice is never "issued": only the Edge Function can do that
    -- after MISA has really accepted it.
    NEW := jsonb_populate_record(NEW, jsonb_build_object(
      'einvoice_status', 'not_issued',
      'einvoice_number', NULL,
      'einvoice_lookup_code', NULL,
      'einvoice_pdf_url', NULL,
      'einvoice_xml_url', NULL,
      'einvoice_issued_at', NULL,
      'einvoice_last_error', NULL
    ));
    IF NEW.status = 'void' THEN
      NEW.status := 'draft';
    END IF;
    RETURN NEW;
  END IF;

  IF public.row_keys_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY[
       'einvoice_status', 'einvoice_number', 'einvoice_lookup_code',
       'einvoice_pdf_url', 'einvoice_xml_url', 'einvoice_issued_at',
       'einvoice_last_error', 'tenant_id']) THEN
    RAISE EXCEPTION 'Thông tin hóa đơn điện tử chỉ được cập nhật bởi máy chủ sau khi MISA xác nhận'
      USING ERRCODE = '42501';
  END IF;

  IF COALESCE(OLD.einvoice_status, 'not_issued') IN ('issued', 'processing', 'cancelled') THEN
    IF public.row_keys_changed(to_jsonb(OLD), to_jsonb(NEW), ARRAY[
         'subtotal', 'tax_rate', 'tax_amount', 'total_amount', 'invoice_number',
         'invoice_date', 'issue_date', 'order_id', 'buyer_tax_id',
         'buyer_company_name', 'buyer_address', 'einvoice_series',
         'einvoice_provider']) THEN
      RAISE EXCEPTION 'Hóa đơn điện tử đã phát hành: không được sửa nội dung. Hãy hủy/điều chỉnh qua MISA.'
        USING ERRCODE = '42501';
    END IF;

    -- Only issued <-> paid (payment tracking) is allowed for a live e-invoice.
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NOT (OLD.status IN ('issued', 'paid') AND NEW.status IN ('issued', 'paid')
                AND OLD.einvoice_status = 'issued') THEN
      RAISE EXCEPTION 'Không được đổi trạng thái hóa đơn điện tử đã phát hành (chỉ được đánh dấu đã thanh toán)'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_invoices_guard ON public.invoices;
CREATE TRIGGER trg_00_invoices_guard
  BEFORE INSERT OR UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.guard_invoice_changes();

-- =============================================================================
-- 8. MISA CREDENTIALS IN SUPABASE VAULT
-- =============================================================================
ALTER TABLE public.tenant_einvoice_configs
  ADD COLUMN IF NOT EXISTS password_secret_id uuid;

-- Move existing plaintext passwords into the Vault, then drop the column.
DO $$
DECLARE
  r record;
  v_secret_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tenant_einvoice_configs' AND column_name = 'password_hash'
  ) THEN
    FOR r IN
      EXECUTE 'SELECT id, password_hash FROM public.tenant_einvoice_configs
               WHERE password_secret_id IS NULL AND COALESCE(password_hash, '''') <> '''''
    LOOP
      v_secret_id := vault.create_secret(
        r.password_hash,
        'einvoice_password_' || r.id::text,
        'MISA meInvoice password for tenant_einvoice_configs ' || r.id::text
      );
      UPDATE public.tenant_einvoice_configs SET password_secret_id = v_secret_id WHERE id = r.id;
    END LOOP;

    ALTER TABLE public.tenant_einvoice_configs DROP COLUMN password_hash;
  END IF;
END $$;

-- Delete the Vault secret together with the config.
CREATE OR REPLACE FUNCTION public.cleanup_einvoice_secret()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.password_secret_id IS NOT NULL THEN
    DELETE FROM vault.secrets WHERE id = OLD.password_secret_id;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_einvoice_config_cleanup_secret ON public.tenant_einvoice_configs;
CREATE TRIGGER trg_einvoice_config_cleanup_secret
  AFTER DELETE ON public.tenant_einvoice_configs
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_einvoice_secret();

-- RLS: members can read the config (it holds no secret any more); only
-- managers can delete it; insert/update go through save_einvoice_config().
DROP POLICY IF EXISTS "Tenant users can view their own einvoice config" ON public.tenant_einvoice_configs;
CREATE POLICY "Tenant users can view their own einvoice config"
  ON public.tenant_einvoice_configs FOR SELECT
  TO authenticated
  USING (tenant_id = public.tenant_id());

DROP POLICY IF EXISTS "Tenant managers can insert their own einvoice config" ON public.tenant_einvoice_configs;
DROP POLICY IF EXISTS "Tenant managers can update their own einvoice config" ON public.tenant_einvoice_configs;

DROP POLICY IF EXISTS "Tenant managers can delete their own einvoice config" ON public.tenant_einvoice_configs;
CREATE POLICY "Tenant managers can delete their own einvoice config"
  ON public.tenant_einvoice_configs FOR DELETE
  TO authenticated
  USING (tenant_id = public.tenant_id() AND public.is_tenant_manager());

-- Save the config (managers only). p_password NULL/'' = keep the current password.
CREATE OR REPLACE FUNCTION public.save_einvoice_config(
  p_config jsonb,
  p_password text DEFAULT NULL
)
RETURNS public.tenant_einvoice_configs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid := public.tenant_id();
  v_existing public.tenant_einvoice_configs%ROWTYPE;
  v_result public.tenant_einvoice_configs%ROWTYPE;
  v_secret_id uuid;
BEGIN
  IF v_tenant_id IS NULL OR NOT public.is_tenant_manager() THEN
    RAISE EXCEPTION 'Chỉ quản lý doanh nghiệp mới được cấu hình hóa đơn điện tử' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(TRIM(p_config->>'tax_code'), '') = '' OR COALESCE(TRIM(p_config->>'username'), '') = '' THEN
    RAISE EXCEPTION 'Vui lòng nhập Mã số thuế và Tài khoản meInvoice';
  END IF;

  SELECT * INTO v_existing
  FROM public.tenant_einvoice_configs
  WHERE tenant_id = v_tenant_id
  ORDER BY updated_at DESC
  LIMIT 1;

  v_secret_id := v_existing.password_secret_id;

  IF COALESCE(p_password, '') <> '' THEN
    IF v_secret_id IS NOT NULL THEN
      PERFORM vault.update_secret(v_secret_id, p_password);
    ELSE
      v_secret_id := vault.create_secret(
        p_password,
        'einvoice_password_' || gen_random_uuid()::text,
        'MISA meInvoice password for tenant ' || v_tenant_id::text
      );
    END IF;
  ELSIF v_secret_id IS NULL THEN
    RAISE EXCEPTION 'Vui lòng nhập mật khẩu tài khoản meInvoice';
  END IF;

  IF v_existing.id IS NULL THEN
    INSERT INTO public.tenant_einvoice_configs (
      tenant_id, provider, tax_code, app_id, username, password_secret_id,
      invoice_template_code, invoice_series, esign_type, esign_serial, is_sandbox
    )
    VALUES (
      v_tenant_id,
      COALESCE(NULLIF(p_config->>'provider', ''), 'misa'),
      TRIM(p_config->>'tax_code'),
      NULLIF(TRIM(p_config->>'app_id'), ''),
      TRIM(p_config->>'username'),
      v_secret_id,
      COALESCE(NULLIF(TRIM(p_config->>'invoice_template_code'), ''), '1/001'),
      COALESCE(NULLIF(TRIM(p_config->>'invoice_series'), ''), 'C26TML'),
      COALESCE(NULLIF(p_config->>'esign_type', ''), 'hsm_cloud'),
      NULLIF(TRIM(p_config->>'esign_serial'), ''),
      COALESCE((p_config->>'is_sandbox')::boolean, true)
    )
    RETURNING * INTO v_result;
  ELSE
    UPDATE public.tenant_einvoice_configs
    SET provider = COALESCE(NULLIF(p_config->>'provider', ''), provider),
        tax_code = TRIM(p_config->>'tax_code'),
        app_id = NULLIF(TRIM(p_config->>'app_id'), ''),
        username = TRIM(p_config->>'username'),
        password_secret_id = v_secret_id,
        invoice_template_code = COALESCE(NULLIF(TRIM(p_config->>'invoice_template_code'), ''), invoice_template_code),
        invoice_series = COALESCE(NULLIF(TRIM(p_config->>'invoice_series'), ''), invoice_series),
        esign_type = COALESCE(NULLIF(p_config->>'esign_type', ''), esign_type),
        esign_serial = NULLIF(TRIM(p_config->>'esign_serial'), ''),
        is_sandbox = COALESCE((p_config->>'is_sandbox')::boolean, is_sandbox),
        updated_at = now()
    WHERE id = v_existing.id
    RETURNING * INTO v_result;
  END IF;

  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.save_einvoice_config(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_einvoice_config(jsonb, text) TO authenticated, service_role;

-- Config + decrypted password: service_role (Edge Function) ONLY.
CREATE OR REPLACE FUNCTION public.get_einvoice_credentials(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config public.tenant_einvoice_configs%ROWTYPE;
  v_password text;
BEGIN
  SELECT * INTO v_config
  FROM public.tenant_einvoice_configs
  WHERE tenant_id = p_tenant_id
  ORDER BY updated_at DESC
  LIMIT 1;

  IF v_config.id IS NULL THEN
    RETURN NULL;
  END IF;

  IF v_config.password_secret_id IS NOT NULL THEN
    SELECT decrypted_secret INTO v_password
    FROM vault.decrypted_secrets
    WHERE id = v_config.password_secret_id;
  END IF;

  RETURN to_jsonb(v_config) || jsonb_build_object('password', v_password);
END;
$$;
REVOKE ALL ON FUNCTION public.get_einvoice_credentials(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_einvoice_credentials(uuid) TO service_role;

-- =============================================================================
-- 9. PUBLIC TRACKING: secure token, minimal data, expiry
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_tracking_token()
RETURNS text
LANGUAGE sql
VOLATILE
AS $$
  -- 2 x UUIDv4 = 244 random bits from the server's CSPRNG
  SELECT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;

CREATE OR REPLACE FUNCTION public.guard_shipment_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Whatever the browser sends is ignored.
    IF public.is_direct_client_call() OR NEW.public_tracking_token IS NULL THEN
      NEW.public_tracking_token := public.generate_tracking_token();
    END IF;
    RETURN NEW;
  END IF;

  IF public.is_direct_client_call() AND (
       NEW.public_tracking_token IS DISTINCT FROM OLD.public_tracking_token
       OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id) THEN
    RAISE EXCEPTION 'Không được sửa mã tra cứu công khai của chuyến hàng' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_shipments_guard ON public.shipments;
CREATE TRIGGER trg_00_shipments_guard
  BEFORE INSERT OR UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.guard_shipment_changes();

-- Optional: rotate the old tokens created with Math.random() in the browser.
-- WARNING: links already sent to customers will stop working.
-- UPDATE public.shipments SET public_tracking_token = public.generate_tracking_token();

CREATE OR REPLACE FUNCTION public.get_public_tracking_shipment(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  -- Tokens are 64 hex chars now; old ones are >= 16 chars. Anything shorter is a guess.
  IF p_token IS NULL OR length(TRIM(p_token)) < 16 THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    -- Blacklist of internal columns (works whatever extra columns exist).
    'shipment', to_jsonb(s.*)
      - 'tenant_id' - 'order_id' - 'notes' - 'public_tracking_token'
      - 'pickup_address' - 'created_by' - 'updated_at',
    'order', CASE WHEN o.id IS NULL THEN NULL ELSE jsonb_build_object(
      'order_number', o.order_number,
      'customer', jsonb_build_object('name', c.name)
    ) END,
    'events', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', e.id,
            'status', e.status,
            'title', e.title,
            'description', e.description,
            'location_name', e.location_name,
            'latitude', e.latitude,
            'longitude', e.longitude,
            'event_time', e.event_time
          ) ORDER BY e.event_time ASC)
        FROM public.shipment_events e
        WHERE e.shipment_id = s.id
      ),
      '[]'::jsonb
    )
  ) INTO v_result
  FROM public.shipments s
  LEFT JOIN public.orders o ON o.id = s.order_id
  LEFT JOIN public.customers c ON c.id = o.customer_id
  WHERE s.public_tracking_token = TRIM(p_token)
    -- Link expires 7 days after delivery
    AND (s.status::text <> 'delivered'
         OR COALESCE(
              (to_jsonb(s.*) ->> 'actual_delivery')::timestamptz,
              (to_jsonb(s.*) ->> 'delivered_at')::timestamptz,
              s.updated_at
            ) > now() - interval '7 days');

  RETURN v_result;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_public_tracking_shipment(text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';



-- -----------------------------------------------------------------------------
-- 13. TENANT LEGAL INFO (MIGRATION 013) - giữ đồng bộ với migrations/013_tenant_legal_info.sql
-- -----------------------------------------------------------------------------
-- =============================================================================
-- MIGRATION 013: TENANT LEGAL INFO (SELLER ON VAT INVOICES)
-- =============================================================================
-- The VAT invoice preview used to hardcode one company as the seller, so every
-- tenant's invoices showed the wrong seller. The seller's legal identity now
-- lives per tenant, next to the tax code it already had:
--   tenant_einvoice_configs.tax_code       (existing)
--   tenant_einvoice_configs.legal_name     (new) registered company name
--   tenant_einvoice_configs.legal_address  (new) registered head-office address
--
-- Writes still go through save_einvoice_config() (managers only). A key missing
-- from p_config keeps the stored value, so older clients that do not send
-- legal_name/legal_address do not wipe them. get_einvoice_credentials() returns
-- to_jsonb(row), so the Edge Function sees the new columns with no change here.
--
-- No backfill: tenants.name is a display name, not the legal name. The UI shows
-- "Chưa cấu hình thông tin người bán" until a manager fills these in.
--
-- Idempotent: safe to run more than once. Requires migration 012.
-- =============================================================================

ALTER TABLE public.tenant_einvoice_configs
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS legal_address text;

COMMENT ON COLUMN public.tenant_einvoice_configs.legal_name IS
  'Tên người bán (tên pháp lý theo Giấy CN ĐKDN) in trên hóa đơn GTGT';
COMMENT ON COLUMN public.tenant_einvoice_configs.legal_address IS
  'Địa chỉ người bán (trụ sở theo Giấy CN ĐKDN) in trên hóa đơn GTGT';

-- Save the config (managers only). p_password NULL/'' = keep the current password.
-- Same as migration 012, plus legal_name / legal_address.
CREATE OR REPLACE FUNCTION public.save_einvoice_config(
  p_config jsonb,
  p_password text DEFAULT NULL
)
RETURNS public.tenant_einvoice_configs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid := public.tenant_id();
  v_existing public.tenant_einvoice_configs%ROWTYPE;
  v_result public.tenant_einvoice_configs%ROWTYPE;
  v_secret_id uuid;
BEGIN
  IF v_tenant_id IS NULL OR NOT public.is_tenant_manager() THEN
    RAISE EXCEPTION 'Chỉ quản lý doanh nghiệp mới được cấu hình hóa đơn điện tử' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(TRIM(p_config->>'tax_code'), '') = '' OR COALESCE(TRIM(p_config->>'username'), '') = '' THEN
    RAISE EXCEPTION 'Vui lòng nhập Mã số thuế và Tài khoản meInvoice';
  END IF;

  IF length(COALESCE(p_config->>'legal_name', '')) > 400
     OR length(COALESCE(p_config->>'legal_address', '')) > 400 THEN
    RAISE EXCEPTION 'Tên hoặc địa chỉ người bán quá dài (tối đa 400 ký tự)';
  END IF;

  SELECT * INTO v_existing
  FROM public.tenant_einvoice_configs
  WHERE tenant_id = v_tenant_id
  ORDER BY updated_at DESC
  LIMIT 1;

  v_secret_id := v_existing.password_secret_id;

  IF COALESCE(p_password, '') <> '' THEN
    IF v_secret_id IS NOT NULL THEN
      PERFORM vault.update_secret(v_secret_id, p_password);
    ELSE
      v_secret_id := vault.create_secret(
        p_password,
        'einvoice_password_' || gen_random_uuid()::text,
        'MISA meInvoice password for tenant ' || v_tenant_id::text
      );
    END IF;
  ELSIF v_secret_id IS NULL THEN
    RAISE EXCEPTION 'Vui lòng nhập mật khẩu tài khoản meInvoice';
  END IF;

  IF v_existing.id IS NULL THEN
    INSERT INTO public.tenant_einvoice_configs (
      tenant_id, provider, tax_code, app_id, username, password_secret_id,
      invoice_template_code, invoice_series, esign_type, esign_serial, is_sandbox,
      legal_name, legal_address
    )
    VALUES (
      v_tenant_id,
      COALESCE(NULLIF(p_config->>'provider', ''), 'misa'),
      TRIM(p_config->>'tax_code'),
      NULLIF(TRIM(p_config->>'app_id'), ''),
      TRIM(p_config->>'username'),
      v_secret_id,
      COALESCE(NULLIF(TRIM(p_config->>'invoice_template_code'), ''), '1/001'),
      COALESCE(NULLIF(TRIM(p_config->>'invoice_series'), ''), 'C26TML'),
      COALESCE(NULLIF(p_config->>'esign_type', ''), 'hsm_cloud'),
      NULLIF(TRIM(p_config->>'esign_serial'), ''),
      COALESCE((p_config->>'is_sandbox')::boolean, true),
      NULLIF(TRIM(p_config->>'legal_name'), ''),
      NULLIF(TRIM(p_config->>'legal_address'), '')
    )
    RETURNING * INTO v_result;
  ELSE
    UPDATE public.tenant_einvoice_configs
    SET provider = COALESCE(NULLIF(p_config->>'provider', ''), provider),
        tax_code = TRIM(p_config->>'tax_code'),
        app_id = NULLIF(TRIM(p_config->>'app_id'), ''),
        username = TRIM(p_config->>'username'),
        password_secret_id = v_secret_id,
        invoice_template_code = COALESCE(NULLIF(TRIM(p_config->>'invoice_template_code'), ''), invoice_template_code),
        invoice_series = COALESCE(NULLIF(TRIM(p_config->>'invoice_series'), ''), invoice_series),
        esign_type = COALESCE(NULLIF(p_config->>'esign_type', ''), esign_type),
        esign_serial = NULLIF(TRIM(p_config->>'esign_serial'), ''),
        is_sandbox = COALESCE((p_config->>'is_sandbox')::boolean, is_sandbox),
        -- Key absent = keep (older clients); key present but blank = clear.
        legal_name = CASE WHEN p_config ? 'legal_name'
                          THEN NULLIF(TRIM(p_config->>'legal_name'), '')
                          ELSE legal_name END,
        legal_address = CASE WHEN p_config ? 'legal_address'
                             THEN NULLIF(TRIM(p_config->>'legal_address'), '')
                             ELSE legal_address END,
        updated_at = now()
    WHERE id = v_existing.id
    RETURNING * INTO v_result;
  END IF;

  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.save_einvoice_config(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_einvoice_config(jsonb, text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
