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
