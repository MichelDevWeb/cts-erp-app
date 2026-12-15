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
