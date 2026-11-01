-- =============================================================================
-- Consolidated Migration 01: Core Identity, Tenants & Security
-- =============================================================================
-- Consolidated from: 
--   - 001_tenant_onboarding_flow.sql
--   - 002_fix_tenant_requests_fk.sql
--   - 003_tenant_lock_unlock.sql
--   - 004_session_timeout_and_reset.sql
--   - 005_admin_delete_user.sql
--
-- Features:
-- 1. Updates user_role enum (guest, customer, admin, manager, staff)
-- 2. request_status and notification_type enums
-- 3. tenant_requests table with FK to profiles, tenant_id, and unique pending constraint
-- 4. notifications table and notification helper functions
-- 5. system_settings table for session timeouts & global security config
-- 6. profiles columns: session_valid_after, session_timeout_minutes
-- 7. tenants columns: is_locked, locked_at, locked_reason
-- 8. Stored procedures: is_admin, approve/reject/accept tenant request,
--    toggle_tenant_lock, get/update session config, reset sessions,
--    get_users_admin, delete_user_admin
-- 9. Comprehensive RLS policies and table grants
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONS & ENUMS
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Update user_role enum if values are missing
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'guest' AND enumtypid = 'user_role'::regtype) THEN
    ALTER TYPE user_role ADD VALUE 'guest';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'customer' AND enumtypid = 'user_role'::regtype) THEN
    ALTER TYPE user_role ADD VALUE 'customer';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- request_status enum
DO $$
BEGIN
  CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected', 'accepted');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- notification_type enum
DO $$
BEGIN
  CREATE TYPE notification_type AS ENUM (
    'tenant_request_submitted',
    'tenant_request_approved',
    'tenant_request_rejected',
    'tenant_created',
    'role_updated',
    'system'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- 2. HELPER FUNCTIONS: TIMESTAMP & ADMIN CHECK
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. ALTER TENANTS TABLE (LOCK / UNLOCK COLUMNS)
-- -----------------------------------------------------------------------------
ALTER TABLE public.tenants 
  ADD COLUMN IF NOT EXISTS is_locked boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS locked_at timestamptz,
  ADD COLUMN IF NOT EXISTS locked_reason text;

-- -----------------------------------------------------------------------------
-- 4. ALTER PROFILES TABLE (SESSION TIMEOUTS & SECURITY)
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS session_valid_after timestamptz DEFAULT now() NOT NULL,
  ADD COLUMN IF NOT EXISTS session_timeout_minutes integer DEFAULT NULL;

-- -----------------------------------------------------------------------------
-- 5. CREATE SYSTEM_SETTINGS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view system settings" ON public.system_settings;
DROP POLICY IF EXISTS "Anyone authenticated can view system settings" ON public.system_settings;
DROP POLICY IF EXISTS "Admins can insert or update system settings" ON public.system_settings;

CREATE POLICY "Anyone can view system settings"
  ON public.system_settings FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert or update system settings"
  ON public.system_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES (
  'session_config',
  jsonb_build_object(
    'timeout_minutes', 1440,
    'inactivity_timeout_minutes', 120,
    'enable_inactivity_timeout', false,
    'last_global_reset_at', null
  ),
  'Global session expiration and inactivity timeout settings',
  now()
)
ON CONFLICT (key) DO NOTHING;

GRANT ALL ON TABLE public.system_settings TO postgres, service_role;
GRANT ALL ON TABLE public.system_settings TO authenticated;
GRANT SELECT ON TABLE public.system_settings TO anon;

-- -----------------------------------------------------------------------------
-- 6. CREATE TENANT_REQUESTS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_requests (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  company_address text,
  company_phone text,
  company_email text,
  business_type text,
  description text,
  status request_status DEFAULT 'pending' NOT NULL,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_notes text,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tenant_requests_user_id ON public.tenant_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_tenant_requests_status ON public.tenant_requests(status);
CREATE INDEX IF NOT EXISTS idx_tenant_requests_tenant_id ON public.tenant_requests(tenant_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_requests_user_pending 
  ON public.tenant_requests (user_id) 
  WHERE status = 'pending';

ALTER TABLE public.tenant_requests ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_tenant_requests_updated_at ON public.tenant_requests;
CREATE TRIGGER update_tenant_requests_updated_at
  BEFORE UPDATE ON public.tenant_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- -----------------------------------------------------------------------------
-- 7. CREATE NOTIFICATIONS TABLE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  data jsonb DEFAULT '{}',
  is_read boolean DEFAULT false NOT NULL,
  read_at timestamptz,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 8. RLS POLICIES FOR TENANTS, PROFILES, TENANT_REQUESTS, NOTIFICATIONS
-- -----------------------------------------------------------------------------
-- Tenants admin policies
DROP POLICY IF EXISTS "Admins can view all tenants" ON public.tenants;
DROP POLICY IF EXISTS "Admins can update all tenants" ON public.tenants;

CREATE POLICY "Admins can view all tenants"
  ON public.tenants FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update all tenants"
  ON public.tenants FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Profiles policies
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Tenant Requests policies
DROP POLICY IF EXISTS "Users can view their own tenant requests" ON public.tenant_requests;
CREATE POLICY "Users can view their own tenant requests"
  ON public.tenant_requests FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Guests can create tenant requests" ON public.tenant_requests;
CREATE POLICY "Guests can create tenant requests"
  ON public.tenant_requests FOR INSERT
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their own pending requests" ON public.tenant_requests;
CREATE POLICY "Users can update their own pending requests"
  ON public.tenant_requests FOR UPDATE
  USING (user_id = auth.uid() AND status = 'pending')
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins can view all tenant requests" ON public.tenant_requests;
CREATE POLICY "Admins can view all tenant requests"
  ON public.tenant_requests FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update any tenant request" ON public.tenant_requests;
CREATE POLICY "Admins can update any tenant request"
  ON public.tenant_requests FOR UPDATE
  USING (public.is_admin());

-- Notifications policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
CREATE POLICY "System can insert notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- 9. VIEW: TENANT_REQUESTS_WITH_USER
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.tenant_requests_with_user AS
SELECT 
  tr.*,
  p.full_name as user_full_name,
  u.email as user_email
FROM public.tenant_requests tr
LEFT JOIN public.profiles p ON p.id = tr.user_id
LEFT JOIN auth.users u ON u.id = tr.user_id;

GRANT SELECT ON public.tenant_requests_with_user TO authenticated;

-- -----------------------------------------------------------------------------
-- 10. STORED FUNCTIONS & PROCEDURES
-- -----------------------------------------------------------------------------

-- Notification helpers
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id uuid,
  p_type notification_type,
  p_title text,
  p_message text,
  p_data jsonb DEFAULT '{}'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_notification_id uuid;
BEGIN
  INSERT INTO public.notifications (user_id, type, title, message, data)
  VALUES (p_user_id, p_type, p_title, p_message, p_data)
  RETURNING id INTO v_notification_id;
  
  RETURN v_notification_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_unread_notification_count()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::integer 
  FROM public.notifications 
  WHERE user_id = auth.uid() AND is_read = false;
$$;

CREATE OR REPLACE FUNCTION public.mark_notification_read(p_notification_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notifications
  SET is_read = true, read_at = now()
  WHERE id = p_notification_id AND user_id = auth.uid();
  
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.notifications
  SET is_read = true, read_at = now()
  WHERE user_id = auth.uid() AND is_read = false;
  
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- User sign-up trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, tenant_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    'guest',
    NULL
  );
  
  PERFORM public.create_notification(
    NEW.id,
    'system',
    'Chào mừng bạn đến với CTS ERP!',
    'Vui lòng gửi yêu cầu đăng ký thông tin doanh nghiệp để bắt đầu sử dụng hệ thống.',
    '{}'::jsonb
  );
  
  RETURN NEW;
END;
$$;

-- Drop and recreate handle_new_user trigger on auth.users if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created'
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
EXCEPTION
  WHEN undefined_table THEN NULL;
END $$;

-- Tenant request workflow functions
CREATE OR REPLACE FUNCTION public.approve_tenant_request(
  p_request_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request tenant_requests%ROWTYPE;
  v_admin_id uuid := auth.uid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can approve tenant requests';
  END IF;

  SELECT * INTO v_request
  FROM public.tenant_requests
  WHERE id = p_request_id AND status = 'pending';

  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found or already processed';
  END IF;

  UPDATE public.tenant_requests
  SET 
    status = 'approved',
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    review_notes = p_notes,
    updated_at = now()
  WHERE id = p_request_id;

  PERFORM public.create_notification(
    v_request.user_id,
    'tenant_request_approved',
    'Yêu cầu đăng ký doanh nghiệp đã được duyệt!',
    'Yêu cầu đăng ký "' || v_request.company_name || '" của bạn đã được phê duyệt. Vui lòng bấm để hoàn tất thiết lập.',
    jsonb_build_object('request_id', p_request_id, 'company_name', v_request.company_name)
  );

  RETURN jsonb_build_object(
    'success', true,
    'request_id', p_request_id,
    'user_id', v_request.user_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_tenant_request(
  p_request_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request tenant_requests%ROWTYPE;
  v_admin_id uuid := auth.uid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can reject tenant requests';
  END IF;

  SELECT * INTO v_request
  FROM public.tenant_requests
  WHERE id = p_request_id AND status = 'pending';

  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found or already processed';
  END IF;

  UPDATE public.tenant_requests
  SET 
    status = 'rejected',
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    review_notes = p_notes,
    updated_at = now()
  WHERE id = p_request_id;

  PERFORM public.create_notification(
    v_request.user_id,
    'tenant_request_rejected',
    'Yêu cầu đăng ký doanh nghiệp không được duyệt',
    'Rất tiếc yêu cầu đăng ký "' || v_request.company_name || '" chưa được chấp thuận. ' || COALESCE('Lý do: ' || p_notes, 'Vui lòng liên hệ bộ phận hỗ trợ.'),
    jsonb_build_object('request_id', p_request_id, 'company_name', v_request.company_name, 'reason', p_notes)
  );

  RETURN jsonb_build_object(
    'success', true,
    'request_id', p_request_id
  );
END;
$$;

-- Accept approved request (basic version; enhanced in migration 03 with modules)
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
BEGIN
  SELECT * INTO v_request
  FROM public.tenant_requests
  WHERE id = p_request_id 
    AND user_id = v_user_id 
    AND status = 'approved';

  IF v_request IS NULL THEN
    RAISE EXCEPTION 'Request not found, not approved, or does not belong to you';
  END IF;

  INSERT INTO public.tenants (name, is_locked, created_at, updated_at)
  VALUES (v_request.company_name, false, now(), now())
  RETURNING id INTO v_tenant_id;

  UPDATE public.profiles
  SET 
    tenant_id = v_tenant_id,
    role = 'staff',
    updated_at = now()
  WHERE id = v_user_id;

  UPDATE public.tenant_requests
  SET 
    status = 'accepted',
    tenant_id = v_tenant_id,
    updated_at = now()
  WHERE id = p_request_id;

  PERFORM public.create_notification(
    v_user_id,
    'tenant_created',
    'Chào mừng đến với doanh nghiệp của bạn!',
    'Doanh nghiệp "' || v_request.company_name || '" đã được kích hoạt thành công.',
    jsonb_build_object('tenant_id', v_tenant_id, 'company_name', v_request.company_name)
  );

  RETURN jsonb_build_object(
    'success', true,
    'tenant_id', v_tenant_id,
    'company_name', v_request.company_name
  );
END;
$$;

-- Tenant lock/unlock toggle
CREATE OR REPLACE FUNCTION public.toggle_tenant_lock(
  p_tenant_id uuid,
  p_is_locked boolean,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant public.tenants%ROWTYPE;
  v_member record;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can lock or unlock tenants';
  END IF;

  SELECT * INTO v_tenant
  FROM public.tenants
  WHERE id = p_tenant_id;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  UPDATE public.tenants
  SET 
    is_locked = p_is_locked,
    locked_at = CASE WHEN p_is_locked THEN now() ELSE NULL END,
    locked_reason = CASE WHEN p_is_locked THEN p_reason ELSE NULL END,
    updated_at = now()
  WHERE id = p_tenant_id;

  FOR v_member IN (SELECT id FROM public.profiles WHERE tenant_id = p_tenant_id) LOOP
    IF p_is_locked THEN
      PERFORM public.create_notification(
        v_member.id,
        'system',
        'Tài khoản doanh nghiệp đã bị tạm khoá',
        COALESCE('Doanh nghiệp "' || v_tenant.name || '" đã bị tạm khoá. Lý do: ' || p_reason, 'Doanh nghiệp "' || v_tenant.name || '" đã bị tạm khoá bởi quản trị viên.'),
        jsonb_build_object('tenant_id', p_tenant_id, 'is_locked', true, 'reason', p_reason)
      );
    ELSE
      PERFORM public.create_notification(
        v_member.id,
        'system',
        'Tài khoản doanh nghiệp đã được mở khoá',
        'Doanh nghiệp "' || v_tenant.name || '" đã được mở khoá và có thể tiếp tục sử dụng hệ thống bình thường.',
        jsonb_build_object('tenant_id', p_tenant_id, 'is_locked', false)
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'tenant_id', p_tenant_id,
    'is_locked', p_is_locked,
    'locked_reason', p_reason
  );
END;
$$;

-- Session expiration & reset functions
CREATE OR REPLACE FUNCTION public.get_session_config()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_config jsonb;
BEGIN
  SELECT value INTO v_config
  FROM public.system_settings
  WHERE key = 'session_config';

  IF v_config IS NULL THEN
    v_config := jsonb_build_object(
      'timeout_minutes', 1440,
      'inactivity_timeout_minutes', 120,
      'enable_inactivity_timeout', false,
      'last_global_reset_at', null
    );
  END IF;

  RETURN v_config;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_session_config(
  p_timeout_minutes integer,
  p_inactivity_minutes integer DEFAULT 120,
  p_enable_inactivity boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_current jsonb;
  v_new jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can update session settings';
  END IF;

  SELECT value INTO v_current
  FROM public.system_settings
  WHERE key = 'session_config';

  v_new := jsonb_build_object(
    'timeout_minutes', GREATEST(p_timeout_minutes, 5),
    'inactivity_timeout_minutes', GREATEST(p_inactivity_minutes, 5),
    'enable_inactivity_timeout', p_enable_inactivity,
    'last_global_reset_at', v_current->>'last_global_reset_at'
  );

  INSERT INTO public.system_settings (key, value, description, updated_by, updated_at)
  VALUES ('session_config', v_new, 'Global session expiration and inactivity timeout settings', v_admin_id, now())
  ON CONFLICT (key) DO UPDATE
  SET 
    value = v_new,
    updated_by = v_admin_id,
    updated_at = now();

  RETURN v_new;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_user_session(
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_target_profile public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can reset user sessions';
  END IF;

  SELECT * INTO v_target_profile
  FROM public.profiles
  WHERE id = p_user_id;

  IF v_target_profile IS NULL THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  UPDATE public.profiles
  SET 
    session_valid_after = now(),
    updated_at = now()
  WHERE id = p_user_id;

  PERFORM public.create_notification(
    p_user_id,
    'system',
    'Phiên làm việc đã được đặt lại',
    'Phiên đăng nhập của bạn đã được quản trị viên đặt lại vì lý do bảo mật. Vui lòng đăng nhập lại.',
    jsonb_build_object('action', 'session_reset', 'reset_by', v_admin_id, 'timestamp', now())
  );

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'session_valid_after', now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_all_sessions(
  p_tenant_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_count integer := 0;
  v_now timestamptz := now();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can reset all user sessions';
  END IF;

  IF p_tenant_id IS NOT NULL THEN
    UPDATE public.profiles
    SET 
      session_valid_after = v_now,
      updated_at = v_now
    WHERE tenant_id = p_tenant_id;
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
  ELSE
    UPDATE public.profiles
    SET 
      session_valid_after = v_now,
      updated_at = v_now
    WHERE id <> v_admin_id;

    GET DIAGNOSTICS v_count = ROW_COUNT;

    UPDATE public.system_settings
    SET 
      value = jsonb_set(value, '{last_global_reset_at}', to_jsonb(v_now::text)),
      updated_by = v_admin_id,
      updated_at = v_now
    WHERE key = 'session_config';
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'reset_count', v_count,
    'reset_at', v_now
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_users_admin()
RETURNS TABLE (
  id uuid,
  email text,
  full_name text,
  role text,
  tenant_id uuid,
  tenant_name text,
  session_valid_after timestamptz,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can view user list';
  END IF;

  RETURN QUERY
  SELECT 
    p.id,
    u.email::text,
    p.full_name,
    p.role::text,
    p.tenant_id,
    t.name AS tenant_name,
    p.session_valid_after,
    p.created_at,
    u.last_sign_in_at
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  LEFT JOIN public.tenants t ON t.id = p.tenant_id
  ORDER BY p.created_at DESC;
END;
$$;

-- Super admin delete user with tenant data preservation
CREATE OR REPLACE FUNCTION public.delete_user_admin(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_caller_id uuid;
  v_target_tenant_id uuid;
  v_target_role text;
  v_target_email text;
BEGIN
  v_caller_id := auth.uid();

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can delete user accounts';
  END IF;

  IF p_user_id = v_caller_id THEN
    RAISE EXCEPTION 'You cannot delete your own account';
  END IF;

  SELECT tenant_id, role::text INTO v_target_tenant_id, v_target_role
  FROM public.profiles
  WHERE id = p_user_id;

  SELECT email::text INTO v_target_email
  FROM auth.users
  WHERE id = p_user_id;

  IF v_target_role IS NULL AND v_target_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Step 1: Revoke tenant association from profile (keeps tenant intact)
  UPDATE public.profiles
  SET tenant_id = NULL
  WHERE id = p_user_id;

  -- Step 2: Clear user audit pointers safely
  BEGIN
    UPDATE public.orders SET created_by = NULL WHERE created_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  BEGIN
    UPDATE public.tenant_requests SET reviewed_by = NULL WHERE reviewed_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  BEGIN
    UPDATE public.system_settings SET updated_by = NULL WHERE updated_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  BEGIN
    DELETE FROM public.notifications WHERE user_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN NULL;
  END;

  BEGIN
    DELETE FROM public.tenant_requests WHERE user_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN NULL;
  END;

  -- Step 3: Delete profile & auth user
  DELETE FROM public.profiles WHERE id = p_user_id;
  DELETE FROM auth.users WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'revoked_tenant_id', v_target_tenant_id,
    'message', 'User successfully deleted and tenant association revoked'
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 11. GRANTS & RELOAD
-- -----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.get_session_config() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_session_config(integer, integer, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reset_user_session(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reset_all_sessions(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_users_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_user_admin(uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
