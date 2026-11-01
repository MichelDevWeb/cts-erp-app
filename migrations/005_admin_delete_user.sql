-- =============================================================================
-- Migration 005: Admin Delete User with Tenant Revocation
-- =============================================================================
-- Description:
-- Adds a secure stored procedure `delete_user_admin` allowing Super Administrators
-- to delete a user account from `public.profiles` and `auth.users`.
-- If the user was associated with a tenant:
--   1. Revoke the user's association (tenant_id set to NULL).
--   2. Delete ONLY the user and their user-specific records.
--   3. The tenant in `public.tenants` is completely preserved along with all its
--      shared business data (customers, products, orders, invoices, etc.).
-- =============================================================================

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

  -- 1. Must be authenticated and an administrator
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can delete user accounts';
  END IF;

  -- 2. Cannot delete oneself
  IF p_user_id = v_caller_id THEN
    RAISE EXCEPTION 'You cannot delete your own account';
  END IF;

  -- 3. Retrieve target user info
  SELECT tenant_id, role::text INTO v_target_tenant_id, v_target_role
  FROM public.profiles
  WHERE id = p_user_id;

  SELECT email::text INTO v_target_email
  FROM auth.users
  WHERE id = p_user_id;

  IF v_target_role IS NULL AND v_target_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- 4. Step 1: Revoke tenant association from the user profile
  -- This ensures the user is detached from the tenant prior to deletion,
  -- and confirms the tenant itself in public.tenants remains completely intact.
  UPDATE public.profiles
  SET tenant_id = NULL
  WHERE id = p_user_id;

  -- 5. Safe foreign key cleanup for references pointing to this user:
  -- Nullify audit / creator columns so deleting profile won't fail
  BEGIN
    UPDATE public.orders SET created_by = NULL WHERE created_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    -- Table or column might not exist in all environments; safely ignore
  END;

  BEGIN
    UPDATE public.tenant_requests SET reviewed_by = NULL WHERE reviewed_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    -- Safely ignore
  END;

  BEGIN
    UPDATE public.system_settings SET updated_by = NULL WHERE updated_by = p_user_id;
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    -- Safely ignore
  END;

  -- Delete user-specific notifications
  BEGIN
    DELETE FROM public.notifications WHERE user_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN
    -- Safely ignore
  END;

  -- Delete user-specific tenant onboarding requests
  BEGIN
    DELETE FROM public.tenant_requests WHERE user_id = p_user_id;
  EXCEPTION WHEN undefined_table THEN
    -- Safely ignore
  END;

  -- 6. Delete profile record (does NOT touch public.tenants!)
  DELETE FROM public.profiles WHERE id = p_user_id;

  -- 7. Delete auth user record
  DELETE FROM auth.users WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'revoked_tenant_id', v_target_tenant_id,
    'message', 'User successfully deleted and tenant association revoked'
  );
END;
$$;

-- Grant execution rights to authenticated users (function body guards with is_admin())
GRANT EXECUTE ON FUNCTION public.delete_user_admin(uuid) TO authenticated, service_role;

-- Reload postgrest schema cache
NOTIFY pgrst, 'reload schema';
