-- =============================================================================
-- Consolidated Migration 03: Business Types & Widget Modules
-- =============================================================================
-- Consolidated from:
--   - 009_tenant_widget_modules_and_business_types.sql
--
-- Features:
-- 1. Adds business_type and widget_modules jsonb columns to public.tenants
-- 2. Adds selected_modules jsonb column to public.tenant_requests
-- 3. Updates accept_approved_request stored procedure to propagate business_type
--    and template widget modules upon tenant approval
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. BẢNG TENANTS: THÊM CỘT BUSINESS_TYPE VÀ WIDGET_MODULES
-- -----------------------------------------------------------------------------
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS business_type text DEFAULT 'warehouse_yard' NOT NULL,
  ADD COLUMN IF NOT EXISTS widget_modules jsonb DEFAULT '["kpi_yard_tonnage", "kpi_stock_alerts", "workflow_depot_pipeline", "vehicle_dispatch_monitor", "quick_stock_adjust"]'::jsonb NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. BẢNG TENANT_REQUESTS: THÊM CỘT SELECTED_MODULES
-- -----------------------------------------------------------------------------
ALTER TABLE public.tenant_requests
  ADD COLUMN IF NOT EXISTS selected_modules jsonb DEFAULT '[]'::jsonb;

-- -----------------------------------------------------------------------------
-- 3. CẬP NHẬT HÀM ACCEPT_APPROVED_REQUEST VỚI LOGIC PHÂN HỆ TEMPLATE
-- -----------------------------------------------------------------------------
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
  -- Lấy thông tin yêu cầu đăng ký (phải ở trạng thái approved và thuộc user gọi hàm)
  SELECT * INTO v_request
  FROM public.tenant_requests
  WHERE id = p_request_id 
    AND user_id = v_user_id 
    AND status = 'approved';

  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found, not approved, or does not belong to you';
  END IF;

  v_business_type := COALESCE(NULLIF(TRIM(v_request.business_type), ''), 'warehouse_yard');

  -- Xác định danh sách widget modules mặc định theo business_type nếu user không chọn cụ thể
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
        -- Mặc định là Quản lý kho & vựa
        v_modules_to_apply := '["kpi_yard_tonnage", "kpi_stock_alerts", "workflow_depot_pipeline", "vehicle_dispatch_monitor", "quick_stock_adjust"]'::jsonb;
    END CASE;
  END IF;

  -- Tạo tenant với business_type và widget_modules
  INSERT INTO public.tenants (name, business_type, widget_modules, created_at, updated_at)
  VALUES (v_request.company_name, v_business_type, v_modules_to_apply, now(), now())
  RETURNING id INTO v_tenant_id;

  -- Cập nhật profile người dùng: gán tenant_id và đổi role thành staff
  UPDATE public.profiles
  SET 
    tenant_id = v_tenant_id,
    role = 'staff',
    updated_at = now()
  WHERE id = v_user_id;

  -- Cập nhật trạng thái yêu cầu sang accepted
  UPDATE public.tenant_requests
  SET 
    status = 'accepted',
    tenant_id = v_tenant_id,
    updated_at = now()
  WHERE id = p_request_id;

  -- Tạo thông báo chào mừng
  PERFORM public.create_notification(
    v_user_id,
    'tenant_created',
    'Chào mừng đến với doanh nghiệp của bạn!',
    'Doanh nghiệp "' || v_request.company_name || '" đã được kích hoạt thành công với phân hệ ' || v_business_type || '.',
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

-- -----------------------------------------------------------------------------
-- 4. BỔ SUNG QUYỀN CẬP NHẬT CHO THÀNH VIÊN DOANH NGHIỆP (SỬA LỖI PGRST116)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Tenant managers can update their own tenant" ON public.tenants;
CREATE POLICY "Tenant managers can update their own tenant"
  ON public.tenants FOR UPDATE
  USING (
    id = public.tenant_id() AND
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role IN ('admin', 'manager', 'staff')
    )
  )
  WITH CHECK (
    id = public.tenant_id()
  );

-- Function cập nhật cấu hình Widget Modules an toàn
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
    RAISE EXCEPTION 'Tài khoản chưa được liên kết với bất kỳ doanh nghiệp nào';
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

GRANT EXECUTE ON FUNCTION public.update_tenant_settings(text, jsonb) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

