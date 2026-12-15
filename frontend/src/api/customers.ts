import { supabase } from './supabaseClient'
import { assertDeleted } from './deleteGuard'
import type { Database } from '@/types/database.types'

export type Customer = Database['public']['Tables']['customers']['Row']
export type CustomerInsert = Database['public']['Tables']['customers']['Insert']
export type CustomerUpdate = Database['public']['Tables']['customers']['Update']

export interface CustomerFilters {
  search?: string
  businessType?: string
}

/**
 * Lấy danh sách khách hàng tiêu thụ than kèm bộ lọc
 */
export async function getCustomers(filters?: CustomerFilters, forcedTenantId?: string): Promise<Customer[]> {
  let query = supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false })

  if (forcedTenantId) {
    query = query.eq('tenant_id', forcedTenantId)
  }

  if (filters?.businessType && filters.businessType !== 'all') {
    query = query.eq('business_type', filters.businessType)
  }

  if (filters?.search && filters.search.trim() !== '') {
    const s = filters.search.trim()
    query = query.or(`name.ilike.%${s}%,code.ilike.%${s}%,phone.ilike.%${s}%,address.ilike.%${s}%`)
  }

  const { data, error } = await query

  if (error) throw error
  return data || []
}

/**
 * Lấy chi tiết một khách hàng
 */
export async function getCustomerById(id: string): Promise<Customer> {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw error
  return data
}

/**
 * Thêm mới khách hàng / đối tác nhận than
 */
export async function createCustomer(customer: Omit<CustomerInsert, 'tenant_id'>): Promise<Customer> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Chưa đăng nhập.')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  if (profileError || !profile?.tenant_id) {
    throw new Error('Không tìm thấy thông tin doanh nghiệp.')
  }

  const { data, error } = await supabase
    .from('customers')
    .insert({
      ...customer,
      tenant_id: profile.tenant_id,
    })
    .select()
    .single()

  if (error) throw error
  return data
}


/**
 * Cập nhật thông tin khách hàng
 */
export async function updateCustomer(id: string, updates: CustomerUpdate): Promise<Customer> {
  const { data, error } = await supabase
    .from('customers')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Xóa khách hàng
 */
export async function deleteCustomer(id: string): Promise<boolean> {
  const { error, count } = await supabase
    .from('customers')
    .delete({ count: 'exact' })
    .eq('id', id)

  if (error) throw error
  assertDeleted(count, 1)
  return true
}

/**
 * Xóa hàng loạt khách hàng
 */
export async function deleteCustomers(ids: string[]): Promise<boolean> {
  if (ids.length === 0) return true
  const { error, count } = await supabase
    .from('customers')
    .delete({ count: 'exact' })
    .in('id', ids)

  if (error) throw error
  assertDeleted(count, ids.length)
  return true
}


/**
 * Tải ảnh mặt tiền quán / logo đại lý lên Supabase Storage
 */
export async function uploadCustomerAvatar(file: File): Promise<string> {
  const fileExt = file.name.split('.').pop()
  const fileName = `cust-${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`
  const filePath = `customers/${fileName}`

  const { error: uploadError } = await supabase.storage
    .from('customer-media')
    .upload(filePath, file, { cacheControl: '3600', upsert: false })

  if (uploadError) {
    // Fallback data URL nếu bucket chưa tạo
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.readAsDataURL(file)
    })
  }

  const { data } = supabase.storage.from('customer-media').getPublicUrl(filePath)
  return data.publicUrl
}

export interface CustomerDebtSummary {
  customerId: string
  creditLimit: number
  totalDebt: number
  unpaidInvoicesDebt: number
  unbilledOrdersDebt: number
  remainingCredit: number
  isExceeded: boolean
}

/**
 * Lấy tóm tắt dư nợ và kiểm tra hạn mức tín dụng khách hàng
 */
export async function getCustomerDebtSummary(customerId: string): Promise<CustomerDebtSummary> {
  try {
    const { data, error } = await supabase.rpc('get_customer_debt_summary', { p_customer_id: customerId })
    if (!error && data) {
      return {
        customerId: data.customer_id,
        creditLimit: Number(data.credit_limit || 0),
        totalDebt: Number(data.total_debt || 0),
        unpaidInvoicesDebt: Number(data.unpaid_invoices_debt || 0),
        unbilledOrdersDebt: Number(data.unbilled_orders_debt || 0),
        remainingCredit: Number(data.remaining_credit || 0),
        isExceeded: Boolean(data.is_exceeded),
      }
    }
  } catch (rpcErr) {
    console.warn('RPC get_customer_debt_summary fallback to direct query:', rpcErr)
  }

  // Fallback direct query
  const [custRes, invRes, ordersRes] = await Promise.all([
    supabase.from('customers').select('credit_limit').eq('id', customerId).single(),
    supabase.from('invoices').select('total_amount, order:orders!inner(customer_id)').eq('order.customer_id', customerId).in('status', ['draft', 'issued']),
    supabase.from('orders').select('id, total_amount').eq('customer_id', customerId).in('status', ['confirmed', 'shipped']),
  ])

  const creditLimit = Number(custRes.data?.credit_limit || 0)
  const unpaidInvoicesDebt = (invRes.data || []).reduce((acc: number, cur: any) => acc + Number(cur.total_amount || 0), 0)
  const unbilledOrdersDebt = (ordersRes.data || []).reduce((acc: number, cur: any) => acc + Number(cur.total_amount || 0), 0)
  const totalDebt = unpaidInvoicesDebt + unbilledOrdersDebt
  const remainingCredit = creditLimit > 0 ? creditLimit - totalDebt : 0
  const isExceeded = creditLimit > 0 && totalDebt > creditLimit

  return {
    customerId,
    creditLimit,
    totalDebt,
    unpaidInvoicesDebt,
    unbilledOrdersDebt,
    remainingCredit,
    isExceeded,
  }
}
