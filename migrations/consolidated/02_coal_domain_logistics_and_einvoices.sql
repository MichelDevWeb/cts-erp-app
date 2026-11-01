-- =============================================================================
-- Consolidated Migration 02: Coal Domain, Logistics & E-Invoices
-- =============================================================================
-- Consolidated from:
--   - 006_coal_erp_domain_enhancements.sql
--   - 007_shipments_live_tracking_enhancements.sql
--   - 008_orders_curfew_notes.sql
--
-- Features:
-- 1. Product Categories (Loại than & phụ kiện lò hơi, BBQ, công nghiệp)
-- 2. Products Extension (Tồn kho, khối lượng quy đổi kg, xuất xứ, ảnh sản phẩm)
-- 3. Customers Extension (Mã KH, Google Maps link, GPS lat/lng, hạn mức nợ, MST)
-- 4. Orders & Items Extension (Tính tải trọng xe chở than, lưu ý giờ cấm tải curfew_notes)
-- 5. Invoices Extension (Hóa đơn điện tử MISA/Viettel/VNPT sandbox)
-- 6. Shipments Extension (Tài xế, biển số, loại xe, token theo dõi công khai, PoD ảnh/chữ ký)
-- 7. Shipment Events Table (Timeline hành trình Grab/Shopee style)
-- 8. Anonymous tracking RLS policies for public client tracking
-- 9. Storage bucket 'delivery-proofs' for digital signatures & proof photos
-- 10. Seed product categories
-- =============================================================================

-- Ensure helper function for updating updated_at exists
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 1. BẢNG PRODUCT_CATEGORIES (Loại Sản Phẩm Than & Phụ Kiện)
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

CREATE INDEX IF NOT EXISTS idx_product_categories_tenant_id ON public.product_categories(tenant_id);

ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view product categories in their tenant" ON public.product_categories;
CREATE POLICY "Users can view product categories in their tenant"
  ON public.product_categories FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can create product categories in their tenant" ON public.product_categories;
CREATE POLICY "Users can create product categories in their tenant"
  ON public.product_categories FOR INSERT
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update product categories in their tenant" ON public.product_categories;
CREATE POLICY "Users can update product categories in their tenant"
  ON public.product_categories FOR UPDATE
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete product categories in their tenant" ON public.product_categories;
CREATE POLICY "Users can delete product categories in their tenant"
  ON public.product_categories FOR DELETE
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP TRIGGER IF EXISTS update_product_categories_updated_at ON public.product_categories;
CREATE TRIGGER update_product_categories_updated_at
  BEFORE UPDATE ON public.product_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- -----------------------------------------------------------------------------
-- 2. MỞ RỘNG BẢNG PRODUCTS (Quy đổi kg, Tồn kho, Xuất xứ)
-- -----------------------------------------------------------------------------
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.product_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS stock_quantity numeric(12, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS min_stock_level numeric(12, 2) DEFAULT 10 NOT NULL,
  ADD COLUMN IF NOT EXISTS origin text,
  ADD COLUMN IF NOT EXISTS images text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS specifications jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS cost_price numeric(12, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS weight_kg numeric(10, 2) DEFAULT 1.0 NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);

-- -----------------------------------------------------------------------------
-- 3. MỞ RỘNG BẢNG CUSTOMERS (Mã KH, Bản đồ GPS, Giờ cấm tải)
-- -----------------------------------------------------------------------------
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS business_type text DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS google_maps_url text,
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS contact_person text,
  ADD COLUMN IF NOT EXISTS delivery_notes text,
  ADD COLUMN IF NOT EXISTS credit_limit numeric(12, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS tax_id text;

CREATE INDEX IF NOT EXISTS idx_customers_code ON public.customers(tenant_id, code);

-- -----------------------------------------------------------------------------
-- 4. MỞ RỘNG BẢNG ORDERS & ORDER_ITEMS (Tải Trọng Than & Cấm Tải Curfew Notes)
-- -----------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS total_weight_kg numeric(12, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS suggested_vehicle_type text,
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS delivery_maps_url text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS delivery_date timestamptz,
  ADD COLUMN IF NOT EXISTS curfew_notes text;

COMMENT ON COLUMN public.orders.curfew_notes IS 'Lưu ý khung giờ cấm tải / giao hàng cho chuyến đi';

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS weight_kg numeric(10, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS notes text;

-- -----------------------------------------------------------------------------
-- 5. MỞ RỘNG BẢNG INVOICES (HÓA ĐƠN ĐIỆN TỬ MISA/VIETTEL)
-- -----------------------------------------------------------------------------
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS einvoice_provider text DEFAULT 'mock_sandbox',
  ADD COLUMN IF NOT EXISTS einvoice_status text DEFAULT 'not_issued',
  ADD COLUMN IF NOT EXISTS einvoice_series text,
  ADD COLUMN IF NOT EXISTS einvoice_number text,
  ADD COLUMN IF NOT EXISTS einvoice_lookup_code text,
  ADD COLUMN IF NOT EXISTS einvoice_pdf_url text,
  ADD COLUMN IF NOT EXISTS einvoice_xml_url text,
  ADD COLUMN IF NOT EXISTS buyer_tax_id text,
  ADD COLUMN IF NOT EXISTS buyer_company_name text,
  ADD COLUMN IF NOT EXISTS buyer_address text,
  ADD COLUMN IF NOT EXISTS tax_rate numeric(5, 2) DEFAULT 8.0 NOT NULL,
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12, 2) DEFAULT 0 NOT NULL;

-- -----------------------------------------------------------------------------
-- 6. MỞ RỘNG BẢNG SHIPMENTS (ĐIỀU PHỐI VẬN CHUYỂN & THEO DÕI)
-- -----------------------------------------------------------------------------
ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS driver_name text,
  ADD COLUMN IF NOT EXISTS driver_phone text,
  ADD COLUMN IF NOT EXISTS vehicle_type text DEFAULT 'motorbike',
  ADD COLUMN IF NOT EXISTS license_plate text,
  ADD COLUMN IF NOT EXISTS pickup_address text,
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS delivery_maps_url text,
  ADD COLUMN IF NOT EXISTS total_weight_kg numeric(12, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS public_tracking_token text UNIQUE,
  ADD COLUMN IF NOT EXISTS proof_of_delivery_image text,
  ADD COLUMN IF NOT EXISTS signature_url text,
  ADD COLUMN IF NOT EXISTS eta_minutes integer DEFAULT 30,
  ADD COLUMN IF NOT EXISTS notes text;

-- Ensure tracking tokens exist for existing shipments
UPDATE public.shipments 
SET public_tracking_token = encode(gen_random_bytes(16), 'hex')
WHERE public_tracking_token IS NULL;

CREATE INDEX IF NOT EXISTS idx_shipments_tracking_token ON public.shipments(public_tracking_token);

-- -----------------------------------------------------------------------------
-- 7. BẢNG SHIPMENT_EVENTS (HÀNH TRÌNH VẬN CHUYỂN LIVE TRACKING)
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

CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment_id ON public.shipment_events(shipment_id);

ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view shipment events for tenant shipments" ON public.shipment_events;
CREATE POLICY "Users can view shipment events for tenant shipments"
  ON public.shipment_events FOR SELECT
  USING (
    shipment_id IN (
      SELECT s.id FROM public.shipments s
      JOIN public.profiles p ON p.tenant_id = s.tenant_id
      WHERE p.id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert shipment events for tenant shipments" ON public.shipment_events;
CREATE POLICY "Users can insert shipment events for tenant shipments"
  ON public.shipment_events FOR INSERT
  WITH CHECK (
    shipment_id IN (
      SELECT s.id FROM public.shipments s
      JOIN public.profiles p ON p.tenant_id = s.tenant_id
      WHERE p.id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 8. SECURE RPC CHO TRA CỨU ĐƠN HÀNG ẨN DANH BẰNG TOKEN (LIVE TRACKING)
-- -----------------------------------------------------------------------------
-- Loại bỏ các policies lỏng lẻo nhằm bảo vệ tính cô lập dữ liệu 100% giữa các tenants
DROP POLICY IF EXISTS "Public can view shipments by tracking token" ON public.shipments;
DROP POLICY IF EXISTS "Public can view shipment events with valid tracking token" ON public.shipment_events;
DROP POLICY IF EXISTS "Public can view orders for tracked shipments" ON public.orders;
DROP POLICY IF EXISTS "Public can view customers for tracked shipments" ON public.customers;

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
-- 9. STORAGE BUCKET CHO ẢNH GIAO HÀNG & CHỮ KÝ (DELIVERY-PROOFS)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('delivery-proofs', 'delivery-proofs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view delivery proofs" ON storage.objects;
CREATE POLICY "Public can view delivery proofs"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'delivery-proofs');

DROP POLICY IF EXISTS "Users can upload delivery proofs" ON storage.objects;
CREATE POLICY "Users can upload delivery proofs"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'delivery-proofs');

-- -----------------------------------------------------------------------------
-- 10. SEED DANH MỤC THAN MẪU
-- -----------------------------------------------------------------------------
INSERT INTO public.product_categories (tenant_id, code, name, description, icon, sort_order)
VALUES 
  ('00000000-0000-0000-0000-000000000001', 'THAN-CUI', 'Than Củi Tự Nhiên', 'Than đước Năm Căn, than cà phê Tây Nguyên, than bạch đàn, than nhãn tự nhiên', 'Flame', 1),
  ('00000000-0000-0000-0000-000000000001', 'THAN-BBQ', 'Than Nướng BBQ Không Khói', 'Than ép mùn cưa Binchotan, than gáo dừa ép thỏi, than nướng sạch nhà hàng', 'Sparkles', 2),
  ('00000000-0000-0000-0000-000000000001', 'THAN-DA', 'Than Đá Công Nghiệp', 'Than đá cục Quảng Ninh, than cám 4a, than antraxit cho lò hơi & lọc nước', 'Mountain', 3),
  ('00000000-0000-0000-0000-000000000001', 'THAN-DAN-DUNG', 'Than Sinh Hoạt Dân Dụng', 'Than tổ ong sạch, viên nén mùn cưa Wood Pellet phục vụ dân dụng', 'Boxes', 4),
  ('00000000-0000-0000-0000-000000000001', 'BEP-PHU-KIEN', 'Bếp Nướng & Phụ Kiện', 'Bếp nướng than hoa không khói, cồn thạch mồi lửa, vỉ nướng, kẹp gắp than', 'Utensils', 5)
ON CONFLICT (tenant_id, code) DO NOTHING;

NOTIFY pgrst, 'reload schema';
