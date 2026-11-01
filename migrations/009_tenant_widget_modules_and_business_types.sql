-- =============================================================================
-- Migration: 009_tenant_widget_modules_and_business_types.sql
-- Description: Thêm cấu hình Business Type và Template Widget Modules cho Tenants
-- =============================================================================

-- 1. Thêm cột business_type và widget_modules vào bảng tenants
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS business_type text DEFAULT 'warehouse_yard' NOT NULL,
  ADD COLUMN IF NOT EXISTS widget_modules jsonb DEFAULT '["kpi_yard_tonnage", "kpi_stock_alerts", "workflow_depot_pipeline", "vehicle_dispatch_monitor", "quick_stock_adjust"]'::jsonb NOT NULL;

-- 2. Thêm cột selected_modules vào bảng tenant_requests để lưu lựa chọn lúc đăng ký
ALTER TABLE public.tenant_requests
  ADD COLUMN IF NOT EXISTS selected_modules jsonb DEFAULT '[]'::jsonb;

-- 3. Cập nhật hàm accept_approved_request để chuyển business_type và selected_modules sang bảng tenants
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
  v_default_modules jsonb;
  v_modules_to_apply jsonb;
  v_business_type text;
BEGIN
  -- Get the request (must be approved and belong to current user)
  SELECT * INTO v_request
  FROM public.tenant_requests
  WHERE id = p_request_id 
    AND user_id = v_user_id 
    AND status = 'approved';

  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found, not approved, or does not belong to you';
  END IF;

  v_business_type := COALESCE(NULLIF(TRIM(v_request.business_type), ''), 'warehouse_yard');

  -- Xác định danh sách widget modules mặc định theo business_type nếu không chọn cụ thể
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

  -- Create the tenant with business_type and widget_modules
  INSERT INTO public.tenants (name, business_type, widget_modules, created_at, updated_at)
  VALUES (v_request.company_name, v_business_type, v_modules_to_apply, now(), now())
  RETURNING id INTO v_tenant_id;

  -- Update user profile: assign tenant and change role to staff
  UPDATE public.profiles
  SET 
    tenant_id = v_tenant_id,
    role = 'staff',
    updated_at = now()
  WHERE id = v_user_id;

  -- Update request status to accepted
  UPDATE public.tenant_requests
  SET 
    status = 'accepted',
    updated_at = now()
  WHERE id = p_request_id;

  -- Create notification
  PERFORM public.create_notification(
    v_user_id,
    'tenant_created',
    'Chào mừng đến với doanh nghiệp của bạn!',
    'Doanh nghiệp "' || v_request.company_name || '" đã được kích hoạt thành công với gói phân hệ ' || v_business_type || '.',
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
