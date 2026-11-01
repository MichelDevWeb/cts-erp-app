-- =============================================================================
-- Migration 006: Coal ERP Domain Enhancements
-- Phase 1 - 5 Core Enhancements:
-- 1. Product Categories (Loại sản phẩm than & phụ kiện)
-- 2. Products Extension (Tồn kho, xuất xứ, ảnh, quy đổi khối lượng kg)
-- 3. Customers Extension (Mã KH, Google Maps link, GPS, ảnh mặt tiền, giờ cấm tải)
-- 4. Orders & Order Items (Tính tải trọng xe chở than, thông tin giao hàng)
-- 5. Invoices (Hóa đơn điện tử MISA/Viettel/VNPT)
-- 6. Shipments & Shipment Events (Theo dõi tiến độ Grab/Shopee style)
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
-- 1. BẢNG PRODUCT_CATEGORIES (Loại Sản Phẩm)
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

-- RLS for product_categories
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

CREATE INDEX IF NOT EXISTS idx_product_categories_tenant_id ON public.product_categories(tenant_id);

-- Trigger auto-update updated_at for product_categories
DROP TRIGGER IF EXISTS update_product_categories_updated_at ON public.product_categories;
CREATE TRIGGER update_product_categories_updated_at
  BEFORE UPDATE ON public.product_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- -----------------------------------------------------------------------------
-- 2. MỞ RỘNG BẢNG PRODUCTS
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
-- 3. MỞ RỘNG BẢNG CUSTOMERS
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
-- 4. MỞ RỘNG BẢNG ORDERS & ORDER_ITEMS
-- -----------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS total_weight_kg numeric(12, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS suggested_vehicle_type text,
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS delivery_maps_url text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS delivery_date timestamptz;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS weight_kg numeric(10, 2) DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS notes text;

-- -----------------------------------------------------------------------------
-- 5. MỞ RỘNG BẢNG INVOICES (HÓA ĐƠN ĐIỆN TỬ)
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
-- 6. MỞ RỘNG BẢNG SHIPMENTS & BẢNG MỚI SHIPMENT_EVENTS (GRAB/SHOPEE TRACKING)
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
  ADD COLUMN IF NOT EXISTS signature_url text;

-- Create default tracking token if null
UPDATE public.shipments 
SET public_tracking_token = encode(gen_random_bytes(16), 'hex')
WHERE public_tracking_token IS NULL;

-- Create shipment_events table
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

-- Public view policy for anonymous tracking via token
DROP POLICY IF EXISTS "Public can view shipment events with valid tracking token" ON public.shipment_events;
CREATE POLICY "Public can view shipment events with valid tracking token"
  ON public.shipment_events FOR SELECT
  TO anon
  USING (
    shipment_id IN (
      SELECT id FROM public.shipments WHERE public_tracking_token IS NOT NULL
    )
  );

CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment_id ON public.shipment_events(shipment_id);
CREATE INDEX IF NOT EXISTS idx_shipments_tracking_token ON public.shipments(public_tracking_token);

-- -----------------------------------------------------------------------------
-- 7. SEED DANH MỤC THAN MẪU CHO SUPER ADMIN TENANT
-- -----------------------------------------------------------------------------
INSERT INTO public.product_categories (tenant_id, code, name, description, icon, sort_order)
VALUES 
  ('00000000-0000-0000-0000-000000000001', 'THAN-CUI', 'Than Củi Tự Nhiên', 'Than đước Năm Căn, than cà phê Tây Nguyên, than bạch đàn, than nhãn tự nhiên', 'Flame', 1),
  ('00000000-0000-0000-0000-000000000001', 'THAN-BBQ', 'Than Nướng BBQ Không Khói', 'Than ép mùn cưa Binchotan, than gáo dừa ép thỏi, than nướng sạch nhà hàng', 'Sparkles', 2),
  ('00000000-0000-0000-0000-000000000001', 'THAN-DA', 'Than Đá Công Nghiệp', 'Than đá cục Quảng Ninh, than cám 4a, than antraxit cho lò hơi & lọc nước', 'Mountain', 3),
  ('00000000-0000-0000-0000-000000000001', 'THAN-DAN-DUNG', 'Than Sinh Hoạt Dân Dụng', 'Than tổ ong sạch, viên nén mùn cưa Wood Pellet phục vụ dân dụng', 'Boxes', 4),
  ('00000000-0000-0000-0000-000000000001', 'BEP-PHU-KIEN', 'Bếp Nướng & Phụ Kiện', 'Bếp nướng than hoa không khói, cồn thạch mồi lửa, vỉ nướng, kẹp gắp than', 'Utensils', 5)
ON CONFLICT (tenant_id, code) DO NOTHING;
