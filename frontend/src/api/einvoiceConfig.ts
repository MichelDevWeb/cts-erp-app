import { supabase } from './supabaseClient'
import type { TenantEInvoiceConfig } from '@/types/database.types'

/**
 * Lấy cấu hình hóa đơn điện tử MISA của tenant hiện tại
 */
export async function getTenantEInvoiceConfig(
  forcedTenantId?: string
): Promise<TenantEInvoiceConfig | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  const tenantId = forcedTenantId || profile?.tenant_id
  if (!tenantId) return null

  const { data, error } = await supabase
    .from('tenant_einvoice_configs')
    .select('*')
    .eq('tenant_id', tenantId)
    .maybeSingle()

  if (error) {
    console.warn('Error fetching einvoice config:', error)
    return null
  }
  return data
}

/**
 * Lưu hoặc cập nhật cấu hình hóa đơn điện tử MISA
 */
export async function saveTenantEInvoiceConfig(
  configData: Partial<TenantEInvoiceConfig>
): Promise<TenantEInvoiceConfig> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  const tenantId = configData.tenant_id || profile?.tenant_id
  if (!tenantId) throw new Error('No tenant found')

  const existing = await getTenantEInvoiceConfig(tenantId)

  if (existing) {
    const { data, error } = await supabase
      .from('tenant_einvoice_configs')
      .update({
        ...configData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single()

    if (error) throw error
    return data
  } else {
    const { data, error } = await supabase
      .from('tenant_einvoice_configs')
      .insert({
        tenant_id: tenantId,
        provider: configData.provider || 'misa',
        tax_code: configData.tax_code || '',
        app_id: configData.app_id || null,
        username: configData.username || '',
        password_hash: configData.password_hash || '',
        invoice_template_code: configData.invoice_template_code || '1/001',
        invoice_series: configData.invoice_series || 'C24TML',
        esign_type: configData.esign_type || 'hsm_cloud',
        esign_serial: configData.esign_serial || null,
        is_sandbox: configData.is_sandbox ?? true,
      })
      .select()
      .single()

    if (error) throw error
    return data
  }
}
