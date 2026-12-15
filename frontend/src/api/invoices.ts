import { supabase } from './supabaseClient'
import { assertDeleted } from './deleteGuard'
import type { Database } from '@/types/database.types'

type InvoiceInsert = Database['public']['Tables']['invoices']['Insert']

export async function getInvoices(forcedTenantId?: string) {
  let query = supabase
    .from('invoices')
    .select(`
      *,
      order:orders(id, order_number, customer:customers(id, name))
    `)
    .order('created_at', { ascending: false })

  if (forcedTenantId) {
    query = query.eq('tenant_id', forcedTenantId)
  }
  
  const { data, error } = await query
  if (error) throw error
  return data
}


export async function getInvoiceById(id: string) {
  const { data, error } = await supabase
    .from('invoices')
    .select(`
      *,
      order:orders(
        id,
        order_number,
        order_date,
        total_amount,
        total_weight_kg,
        customer:customers(id, name, email, phone, address, tax_id),
        order_items(
          id,
          quantity,
          unit_price,
          weight_kg,
          product:products(id, name, unit, sku)
        )
      )
    `)
    .eq('id', id)
    .single()
  
  if (error) throw error
  return data
}

export async function updateInvoiceStatus(id: string, status: Database['public']['Enums']['invoice_status']) {
  const { data, error } = await supabase
    .from('invoices')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function createInvoice(invoiceData: Omit<InvoiceInsert, 'tenant_id'> & { tenant_id?: string }) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  const tenantId = invoiceData.tenant_id || profile?.tenant_id
  if (!tenantId) throw new Error('No tenant found')

  const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  const invoiceNumber = invoiceData.invoice_number || `HD-${todayStr}-${randomSuffix}`

  const { data, error } = await supabase
    .from('invoices')
    .insert({
      ...invoiceData,
      tenant_id: tenantId,
      invoice_number: invoiceNumber,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteInvoice(id: string): Promise<boolean> {
  const { error, count } = await supabase
    .from('invoices')
    .delete({ count: 'exact' })
    .eq('id', id)

  if (error) throw error
  assertDeleted(count, 1)
  return true
}

export async function deleteInvoices(ids: string[]): Promise<boolean> {
  if (ids.length === 0) return true
  const { error, count } = await supabase
    .from('invoices')
    .delete({ count: 'exact' })
    .in('id', ids)

  if (error) throw error
  assertDeleted(count, ids.length)
  return true
}



