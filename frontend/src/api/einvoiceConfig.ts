import { supabase } from './supabaseClient'
import type { TenantEInvoiceConfig } from '@/types/database.types'

/**
 * Lấy cấu hình hóa đơn điện tử MISA của doanh nghiệp hiện tại.
 * Bảng này không còn chứa mật khẩu: mật khẩu nằm trong Supabase Vault,
 * `password_secret_id` khác null nghĩa là đã lưu mật khẩu.
 * RLS tự giới hạn theo doanh nghiệp của người dùng.
 */
export async function getTenantEInvoiceConfig(): Promise<TenantEInvoiceConfig | null> {
  const { data, error } = await supabase
    .from('tenant_einvoice_configs')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.warn('Error fetching einvoice config:', error)
    return null
  }
  return data
}

export type EInvoiceConfigInput = Pick<
  TenantEInvoiceConfig,
  | 'provider'
  | 'tax_code'
  | 'app_id'
  | 'username'
  | 'invoice_template_code'
  | 'invoice_series'
  | 'esign_type'
  | 'esign_serial'
  | 'is_sandbox'
  | 'legal_name'
  | 'legal_address'
>

/**
 * Lưu cấu hình hóa đơn điện tử MISA (chỉ quản lý doanh nghiệp).
 * @param password Mật khẩu meInvoice mới; bỏ trống để giữ mật khẩu đã lưu.
 */
export async function saveTenantEInvoiceConfig(
  config: EInvoiceConfigInput,
  password?: string
): Promise<TenantEInvoiceConfig> {
  const { data, error } = await supabase.rpc('save_einvoice_config', {
    p_config: config,
    p_password: password || null,
  })

  if (error) throw new Error(error.message)
  return data as TenantEInvoiceConfig
}
