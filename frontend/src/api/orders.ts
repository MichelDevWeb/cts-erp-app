import { supabase } from './supabaseClient'
import type { Database } from '@/types/database.types'

type OrderInsert = Database['public']['Tables']['orders']['Insert']
type OrderItemInsert = Database['public']['Tables']['order_items']['Insert']

export async function getOrders() {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customers(id, name, email, phone, address, tax_id, google_maps_url, business_type),
        order_items(
          id,
          product_id,
          quantity,
          unit_price,
          line_total,
          product:products(id, sku, name, unit, weight_kg)
        )
      `)
      .order('created_at', { ascending: false })

    if (error) throw error
    return data
  } catch (err) {
    console.warn('getOrders extended select failed, falling back to basic select:', err)
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customers(id, name, phone, address, google_maps_url, business_type)
      `)
      .order('created_at', { ascending: false })

    if (error) throw error
    return data
  }
}

export async function getOrderById(id: string) {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customers(id, name, email, phone, address, google_maps_url, delivery_notes, tax_id),
        order_items(
          id,
          product_id,
          quantity,
          unit_price,
          weight_kg,
          line_total,
          notes,
          product:products(id, sku, name, unit, weight_kg)
        )
      `)
      .eq('id', id)
      .single()
    
    if (error) throw error
    return data
  } catch (err: any) {
    console.warn('getOrderById full select failed, trying base select:', err)
    const { data: baseData, error: baseError } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customers(id, name, email, phone, address, google_maps_url, delivery_notes, tax_id),
        order_items(
          id,
          product_id,
          quantity,
          unit_price,
          line_total,
          product:products(id, sku, name, unit, weight_kg)
        )
      `)
      .eq('id', id)
      .single()

    if (baseError) throw baseError
    return baseData
  }
}

export async function createOrder(
  orderData: Omit<OrderInsert, 'tenant_id'> & { tenant_id?: string },
  items: Array<{
    product_id: string
    quantity: number
    unit_price: number
    weight_kg_each?: number
    total_weight_kg?: number
    line_total?: number
    notes?: string
  }>
) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  const tenantId = orderData.tenant_id || profile?.tenant_id
  if (!tenantId) throw new Error('No tenant found')

  // Generate order number if not present: DH-YYYYMMDD-XXXX
  const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  const orderNumber = orderData.order_number || `DH-${todayStr}-${randomSuffix}`

  // 1. Insert order
  let orderResult: any = null
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      ...orderData,
      tenant_id: tenantId,
      order_number: orderNumber,
      created_by: user.id,
    })
    .select()
    .single()

  if (orderError) {
    if (orderError.message?.includes('column') && orderError.message?.includes('schema cache')) {
      console.warn('Orders insert failed schema cache, attempting fallback with base columns:', orderError)
      const { data: fallbackOrder, error: fallbackOrderError } = await supabase
        .from('orders')
        .insert({
          tenant_id: tenantId,
          customer_id: orderData.customer_id,
          order_number: orderNumber,
          status: orderData.status || 'draft',
          order_date: orderData.order_date,
          total_amount: orderData.total_amount,
          notes: orderData.notes,
          created_by: user.id,
        })
        .select()
        .single()
      if (fallbackOrderError) throw fallbackOrderError
      orderResult = fallbackOrder
    } else {
      throw orderError
    }
  } else {
    orderResult = order
  }

  // 2. Insert order items
  if (items && items.length > 0) {
    const itemsToInsert = items.map((item) => {
      const itemWeight = item.total_weight_kg ?? ((item.weight_kg_each || 0) * item.quantity)
      return {
        order_id: orderResult.id,
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        weight_kg: itemWeight,
        notes: item.notes || null,
      }
    })

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(itemsToInsert)

    if (itemsError) {
      console.warn('First insert order_items failed, attempting fallback with core columns:', itemsError)
      const fallbackItems = items.map((item) => ({
        order_id: orderResult.id,
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }))
      const { error: fallbackError } = await supabase
        .from('order_items')
        .insert(fallbackItems)

      if (fallbackError) throw fallbackError
    }
  }

  return orderResult
}

export async function updateOrderStatus(
  id: string,
  status: Database['public']['Enums']['order_status']
) {
  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteOrder(id: string) {
  const { error } = await supabase
    .from('orders')
    .delete()
    .eq('id', id)

  if (error) throw error
  return true
}

export async function deleteOrders(ids: string[]) {
  if (ids.length === 0) return true
  const { error } = await supabase
    .from('orders')
    .delete()
    .in('id', ids)

  if (error) throw error
  return true
}



