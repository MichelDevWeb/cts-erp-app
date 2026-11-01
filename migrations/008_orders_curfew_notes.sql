-- =============================================================================
-- Migration 008: Bổ sung cột curfew_notes cho bảng orders (nếu cần lưu trữ riêng)
-- =============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS curfew_notes text;

COMMENT ON COLUMN public.orders.curfew_notes IS 'Lưu ý khung giờ cấm tải / giao hàng cho chuyến đi';
