-- =============================================================================
-- Migration 011: Tính Năng Thương Mại Hoàn Chỉnh & Cấu Hình Cổng HĐĐT MISA
-- 1. Cờ kiểm soát và Trigger tự động trừ / hoàn tồn kho khi xác nhận/hủy đơn
-- 2. Stored procedure tính toán dư nợ và kiểm tra hạn mức tín dụng khách hàng
-- 3. Bảng lưu trữ cấu hình MISA meInvoice v2 & MISA eSign Cloud per-tenant
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. CỜ KIỂM SOÁT TỒN KHO & TRIGGER TỰ ĐỘNG ĐỒNG BỘ XUẤT - NHẬP - TỒN
-- -----------------------------------------------------------------------------
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS inventory_deducted boolean DEFAULT false NOT NULL;

-- Trigger Function: Tự động trừ kho khi đơn hàng xác nhận và hoàn kho khi hủy đơn
CREATE OR REPLACE FUNCTION public.sync_order_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item RECORD;
BEGIN
  -- Trường hợp 1: Đơn hàng chuyển sang Xác nhận (confirmed), Xuất bến (shipped), hoặc Hoàn tất (completed)
  -- và chưa từng được trừ tồn kho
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

  -- Trường hợp 2: Đơn hàng bị Hủy (canceled) nhưng trước đó đã trừ tồn kho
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

-- -----------------------------------------------------------------------------
-- 2. HÀM TÍNH TOÁN DƯ NỢ & HẠN MỨC TÍN DỤNG KHÁCH HÀNG
-- -----------------------------------------------------------------------------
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
  -- Lấy hạn mức tín dụng khách hàng
  SELECT COALESCE(credit_limit, 0)
  INTO v_credit_limit
  FROM public.customers
  WHERE id = p_customer_id;

  -- 1. Tổng tiền các hóa đơn chưa thu tiền (draft, issued)
  SELECT COALESCE(SUM(total_amount), 0)
  INTO v_unpaid_invoices_total
  FROM public.invoices i
  JOIN public.orders o ON o.id = i.order_id
  WHERE o.customer_id = p_customer_id
    AND i.status IN ('draft', 'issued');

  -- 2. Tổng tiền các đơn hàng đã xác nhận/đang giao nhưng chưa xuất hóa đơn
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

-- -----------------------------------------------------------------------------
-- 3. BẢNG CẤU HÌNH CỔNG HÓA ĐƠN ĐIỆN TỬ MISA meInvoice & eSign (PER-TENANT)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_einvoice_configs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider text DEFAULT 'misa' NOT NULL, -- 'misa' | 'sandbox' | 'viettel' | 'vnpt'
  tax_code text NOT NULL,
  app_id text,
  username text NOT NULL,
  password_hash text NOT NULL,
  invoice_template_code text DEFAULT '1/001' NOT NULL,
  invoice_series text DEFAULT 'C24TML' NOT NULL,
  esign_type text DEFAULT 'hsm_cloud' NOT NULL, -- 'hsm_cloud' | 'usb_token'
  esign_serial text,
  is_sandbox boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(tenant_id, provider)
);

-- Tạo alias hàm get_user_tenant_id() trỏ về public.tenant_id() để tương thích ngược tuyệt đối
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT public.tenant_id();
$$;

-- Kích hoạt RLS bảo mật tuyệt đối cho thông tin hóa đơn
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
