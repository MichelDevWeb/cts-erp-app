import { supabase } from './supabaseClient'
import { getDefaultModulesForBusinessType } from '@/config/businessModules'

export interface TenantSettings {
  id: string
  name: string
  business_type: string
  widget_modules: string[]
}

export async function getTenantSettings(): Promise<TenantSettings> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Chưa đăng nhập')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  if (profileError || !profile?.tenant_id) {
    throw new Error('Không tìm thấy thông tin doanh nghiệp của tài khoản')
  }

  const { data: tenant, error: tenantError } = await supabase
    .from('tenants')
    .select('id, name, business_type, widget_modules')
    .eq('id', profile.tenant_id)
    .single()

  if (tenantError) throw tenantError

  const businessType = tenant.business_type || 'warehouse_yard'
  let modules = tenant.widget_modules

  // Fallback nếu chưa có widget modules trong DB
  if (!Array.isArray(modules) || modules.length === 0) {
    modules = getDefaultModulesForBusinessType(businessType)
  }

  return {
    id: tenant.id,
    name: tenant.name,
    business_type: businessType,
    widget_modules: modules,
  }
}

export async function updateTenantSettings(updates: {
  business_type?: string
  widget_modules?: string[]
}): Promise<TenantSettings> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Chưa đăng nhập')

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  if (!profile?.tenant_id) {
    throw new Error('Không tìm thấy thông tin doanh nghiệp')
  }

  // 1. Thử cập nhật qua RPC function an toàn (hỗ trợ quyền cho staff/manager)
  try {
    const { data: rpcData, error: rpcError } = await (supabase.rpc as any)('update_tenant_settings', {
      p_business_type: updates.business_type || null,
      p_widget_modules: updates.widget_modules || null,
    })

    if (!rpcError && rpcData) {
      return {
        id: rpcData.id,
        name: rpcData.name,
        business_type: rpcData.business_type || 'warehouse_yard',
        widget_modules: Array.isArray(rpcData.widget_modules) ? rpcData.widget_modules : [],
      }
    }
  } catch (rpcErr) {
    console.warn('update_tenant_settings RPC failed, attempting direct table update:', rpcErr)
  }

  // 2. Fallback sang direct table update
  const payload: any = {
    updated_at: new Date().toISOString(),
  }

  if (updates.business_type) {
    payload.business_type = updates.business_type
  }

  if (updates.widget_modules) {
    payload.widget_modules = updates.widget_modules
  }

  const { data, error } = await supabase
    .from('tenants')
    .update(payload)
    .eq('id', profile.tenant_id)
    .select('id, name, business_type, widget_modules')
    .single()

  if (error) throw error

  return {
    id: data.id,
    name: data.name,
    business_type: data.business_type || 'warehouse_yard',
    widget_modules: Array.isArray(data.widget_modules) ? data.widget_modules : [],
  }
}

