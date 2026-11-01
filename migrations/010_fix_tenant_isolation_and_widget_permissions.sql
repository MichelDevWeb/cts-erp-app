-- =============================================================================
-- Migration 010: Fix Multi-Tenant Isolation & Tenant Settings Permissions
-- =============================================================================
-- 1. CRITICAL FIX: Khắc phục rò rỉ dữ liệu giữa các tenants
--    Xóa bỏ 4 policies lỏng lẻo (TO anon, authenticated USING (public_tracking_token IS NOT NULL))
--    Khôi phục biệt lập 100%: Người dùng đã đăng nhập CHỈ xem dữ liệu thuộc tenant của mình.
-- 2. SECURE PUBLIC TRACKING RPC:
--    Tạo Stored Procedure get_public_tracking_shipment(p_token text) với SECURITY DEFINER.
--    Khách tra cứu đúng token vẫn xem được thông tin đơn mà không cần mở bảng rộng rãi.
-- 3. PERMISSIONS UPDATE: Cho phép quản lý / nhân viên tenant lưu cấu hình business_type
--    và widget_modules của doanh nghiệp mình (sửa lỗi PGRST116).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. XÓA BỎ CÁC RLS POLICIES RÒ RỈ DỮ LIỆU
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view shipments by tracking token" ON public.shipments;
DROP POLICY IF EXISTS "Public can view orders for tracked shipments" ON public.orders;
DROP POLICY IF EXISTS "Public can view customers for tracked shipments" ON public.customers;
DROP POLICY IF EXISTS "Public can view shipment events with valid tracking token" ON public.shipment_events;

-- Đảm bảo RLS được kích hoạt trên tất cả các bảng nghiệp vụ
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

-- Đảm bảo chính sách xem theo tenant_id của shipments và shipment_events luôn chặt chẽ
DROP POLICY IF EXISTS "Users can view shipments in their tenant" ON public.shipments;
CREATE POLICY "Users can view shipments in their tenant"
  ON public.shipments FOR SELECT
  USING (tenant_id = public.tenant_id());

DROP POLICY IF EXISTS "Users can view shipment events for tenant shipments" ON public.shipment_events;
CREATE POLICY "Users can view shipment events for tenant shipments"
  ON public.shipment_events FOR SELECT
  USING (
    shipment_id IN (
      SELECT id FROM public.shipments WHERE tenant_id = public.tenant_id()
    )
  );

-- -----------------------------------------------------------------------------
-- 2. SECURE RPC CHO TRA CỨU ĐƠN HÀNG ẨN DANH BẰNG TOKEN (LIVE TRACKING)
-- -----------------------------------------------------------------------------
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

GRANT EXECUTE ON FUNCTION public.get_public_tracking_shipment(text) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. CẤP QUYỀN CẬP NHẬT CẤU HÌNH CHO THÀNH VIÊN DOANH NGHIỆP (SỬA LỖI PGRST116)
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

-- Stored procedure cập nhật cấu hình Widget Modules & Business Type an toàn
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

-- Reload schema cache
NOTIFY pgrst, 'reload schema';
