import { supabase } from './supabaseClient'
import { assertDeleted } from './deleteGuard'
import type { Database } from '@/types/database.types'

type OrderInsert = Database['public']['Tables']['orders']['Insert']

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

/**
 * Tạo đơn hàng qua RPC `create_order_with_items`:
 *  - Đơn và dòng hàng được ghi trong MỘT giao dịch (không còn đơn "mồ côi").
 *  - Tổng tiền / tổng khối lượng do máy chủ tính từ dòng hàng.
 *  - Số đơn tuần tự theo doanh nghiệp (DH-YYYYMMDD-0001), không trùng.
 *  - Khách hàng & sản phẩm được kiểm tra thuộc đúng doanh nghiệp.
 * Các trường tổng tiền / số đơn / tenant gửi từ trình duyệt sẽ bị bỏ qua.
 */
export async function createOrder(
  orderData: Pick<
    OrderInsert,
    | 'customer_id'
    | 'status'
    | 'order_date'
    | 'suggested_vehicle_type'
    | 'delivery_address'
    | 'delivery_maps_url'
    | 'contact_phone'
    | 'delivery_date'
    | 'notes'
  > & { curfew_notes?: string | null; [key: string]: unknown },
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
  const { data, error } = await supabase.rpc('create_order_with_items', {
    p_order: {
      customer_id: orderData.customer_id,
      status: orderData.status === 'confirmed' ? 'confirmed' : 'draft',
      order_date: orderData.order_date ?? null,
      suggested_vehicle_type: orderData.suggested_vehicle_type ?? null,
      delivery_address: orderData.delivery_address ?? null,
      delivery_maps_url: orderData.delivery_maps_url ?? null,
      contact_phone: orderData.contact_phone ?? null,
      delivery_date: orderData.delivery_date ?? null,
      notes: orderData.notes ?? null,
      curfew_notes: orderData.curfew_notes ?? null,
    },
    p_items: items.map((item) => ({
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
      weight_kg: item.total_weight_kg ?? (item.weight_kg_each != null ? item.weight_kg_each * item.quantity : null),
      notes: item.notes || null,
    })),
  })

  if (error) throw new Error(error.message)
  return data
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
  const { error, count } = await supabase
    .from('orders')
    .delete({ count: 'exact' })
    .eq('id', id)

  if (error) throw error
  assertDeleted(count, 1)
  return true
}

export async function deleteOrders(ids: string[]) {
  if (ids.length === 0) return true
  const { error, count } = await supabase
    .from('orders')
    .delete({ count: 'exact' })
    .in('id', ids)

  if (error) throw error
  assertDeleted(count, ids.length)
  return true
}



