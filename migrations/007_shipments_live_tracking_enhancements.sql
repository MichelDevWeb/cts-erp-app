-- =============================================================================
-- Migration 007: Shipments & Live Tracking Enhancements (Phase 3)
-- Adds public tracking access, ETA minutes, and storage bucket for delivery proofs
-- =============================================================================

-- 1. Ensure columns exist on shipments
ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS eta_minutes integer DEFAULT 30,
  ADD COLUMN IF NOT EXISTS notes text;

-- 2. Ensure all existing shipments have a public tracking token
UPDATE public.shipments
SET public_tracking_token = encode(gen_random_bytes(16), 'hex')
WHERE public_tracking_token IS NULL;

-- 3. Policy: Public can view shipments by tracking token without login
DROP POLICY IF EXISTS "Public can view shipments by tracking token" ON public.shipments;
CREATE POLICY "Public can view shipments by tracking token"
  ON public.shipments FOR SELECT
  TO anon, authenticated
  USING (public_tracking_token IS NOT NULL);

-- 4. Policy: Public can view related order & customer information for valid tracking
DROP POLICY IF EXISTS "Public can view orders for tracked shipments" ON public.orders;
CREATE POLICY "Public can view orders for tracked shipments"
  ON public.orders FOR SELECT
  TO anon, authenticated
  USING (
    id IN (
      SELECT order_id FROM public.shipments 
      WHERE public_tracking_token IS NOT NULL AND order_id IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "Public can view customers for tracked shipments" ON public.customers;
CREATE POLICY "Public can view customers for tracked shipments"
  ON public.customers FOR SELECT
  TO anon, authenticated
  USING (
    id IN (
      SELECT customer_id FROM public.orders o
      JOIN public.shipments s ON s.order_id = o.id
      WHERE s.public_tracking_token IS NOT NULL AND o.customer_id IS NOT NULL
    )
  );

-- 5. Storage bucket for delivery proof images and signatures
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
