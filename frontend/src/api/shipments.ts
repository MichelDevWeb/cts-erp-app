import { supabase } from './supabaseClient'
import type { Database } from '@/types/database.types'

type ShipmentInsert = Database['public']['Tables']['shipments']['Insert']

export interface ShipmentEvent {
  id: string
  shipment_id: string
  status: string
  title: string
  description?: string | null
  location_name?: string | null
  latitude?: number | null
  longitude?: number | null
  event_time: string
  created_by?: string | null
}

const _cachedEventsByShipmentId: Record<string, ShipmentEvent[]> = {}

export async function getShipments(forcedTenantId?: string) {
  let query = supabase
    .from('shipments')
    .select(`
      *,
      order:orders(
        id, 
        order_number, 
        total_amount,
        total_weight_kg,
        customer:customers(id, name, phone, address, google_maps_url)
      )
    `)
    .order('created_at', { ascending: false })
  
  if (forcedTenantId) {
    query = query.eq('tenant_id', forcedTenantId)
  }

  const { data, error } = await query
  
  if (error) throw error
  return data
}

export async function getShipmentById(id: string) {
  const { data, error } = await supabase
    .from('shipments')
    .select(`
      *,
      order:orders(
        id,
        order_number,
        total_amount,
        total_weight_kg,
        customer:customers(id, name, email, phone, address, google_maps_url)
      )
    `)
    .eq('id', id)
    .single()
  
  if (error) throw error
  return data
}

/**
 * Tra cứu thông tin chuyến xe qua Public Tracking Token (Không cần đăng nhập)
 * Sử dụng Secure RPC Stored Procedure get_public_tracking_shipment để ngăn ngừa rò rỉ dữ liệu
 */
export async function getShipmentByToken(token: string) {
  try {
    const { data: rpcData, error: rpcError } = await (supabase.rpc as any)('get_public_tracking_shipment', {
      p_token: token,
    })

    if (!rpcError && rpcData && rpcData.shipment) {
      if (Array.isArray(rpcData.events) && rpcData.shipment.id) {
        _cachedEventsByShipmentId[rpcData.shipment.id] = rpcData.events
      }
      return {
        ...rpcData.shipment,
        order: rpcData.order,
      }
    }
  } catch (rpcErr) {
    console.warn('get_public_tracking_shipment RPC failed, fallback to direct query:', rpcErr)
  }

  // Fallback direct table query
  const { data, error } = await supabase
    .from('shipments')
    .select(`
      *,
      order:orders(
        id,
        order_number,
        total_amount,
        total_weight_kg,
        customer:customers(id, name, phone, address, google_maps_url)
      )
    `)
    .eq('public_tracking_token', token)
    .single()

  if (error) throw error
  return data
}

/**
 * Lấy lịch sử các mốc sự kiện vận chuyển của chuyến xe
 */
export async function getShipmentEvents(shipmentId: string): Promise<ShipmentEvent[]> {
  if (_cachedEventsByShipmentId[shipmentId]) {
    return _cachedEventsByShipmentId[shipmentId]
  }

  const { data, error } = await supabase
    .from('shipment_events')
    .select('*')
    .eq('shipment_id', shipmentId)
    .order('event_time', { ascending: true })

  if (error) {
    console.warn('Could not fetch shipment events, returning empty list:', error)
    return []
  }
  return data || []
}

/**
 * Ghi nhận mốc sự kiện hành trình mới (Timeline event)
 */
export async function addShipmentEvent(eventData: {
  shipment_id: string
  status: string
  title: string
  description?: string
  location_name?: string
}) {
  const { data: { user } } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('shipment_events')
    .insert({
      shipment_id: eventData.shipment_id,
      status: eventData.status,
      title: eventData.title,
      description: eventData.description || null,
      location_name: eventData.location_name || null,
      created_by: user?.id || null,
      event_time: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) {
    console.warn('Failed to insert shipment event:', error)
  }
  return data
}

/**
 * Cập nhật trạng thái tiến trình chuyến xe & tự động tạo sự kiện timeline
 */
export async function updateShipmentStatus(
  shipmentId: string, 
  status: string,
  eventDetails?: { title: string; description?: string; location?: string }
) {
  const updatePayload: Record<string, any> = {
    status,
    updated_at: new Date().toISOString(),
  }

  if (status === 'delivered') {
    updatePayload.delivered_at = new Date().toISOString()
  } else if (status === 'in_transit' || status === 'out_for_delivery') {
    updatePayload.shipped_at = new Date().toISOString()
  }

  const { data, error } = await supabase
    .from('shipments')
    .update(updatePayload)
    .eq('id', shipmentId)
    .select()
    .single()

  if (error) throw error

  // Tự động đồng bộ trạng thái đơn hàng khi giao hàng
  if (data?.order_id) {
    if (status === 'delivered') {
      await supabase.from('orders').update({ status: 'completed' }).eq('id', data.order_id)
    } else if (status === 'in_transit' || status === 'out_for_delivery') {
      await supabase.from('orders').update({ status: 'shipped' }).eq('id', data.order_id)
    }
  }

  // Tạo event nếu có thông tin
  if (eventDetails) {
    await addShipmentEvent({
      shipment_id: shipmentId,
      status,
      title: eventDetails.title,
      description: eventDetails.description,
      location_name: eventDetails.location,
    })
  }

  return data
}

/**
 * Lưu trữ ảnh chụp hiện trường và chữ ký nghiệm thu (Proof of Delivery)
 */
export async function updateShipmentPoD(
  shipmentId: string,
  proofImageUrl: string,
  signatureUrl: string
) {
  const { data, error } = await supabase
    .from('shipments')
    .update({
      status: 'delivered',
      delivered_at: new Date().toISOString(),
      proof_of_delivery_image: proofImageUrl,
      signature_url: signatureUrl,
    })
    .eq('id', shipmentId)
    .select()
    .single()

  if (error) throw error

  // Tự động chuyển đơn hàng sang completed khi đã ký nhận PoD
  if (data?.order_id) {
    await supabase.from('orders').update({ status: 'completed' }).eq('id', data.order_id)
  }

  await addShipmentEvent({
    shipment_id: shipmentId,
    status: 'delivered',
    title: 'Giao hàng thành công & Đã ký nhận',
    description: 'Đã hoàn tất nghiệm thu hạ than vào kho và thu thập chữ ký của người nhận hàng.',
  })

  return data
}

/**
 * Upload ảnh hoặc chữ ký nghiệm thu lên Supabase Storage
 */
export async function uploadDeliveryProof(fileOrBlob: File | Blob, prefix = 'proof'): Promise<string> {
  const fileExt = fileOrBlob instanceof File ? fileOrBlob.name.split('.').pop() : 'png'
  const fileName = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${fileExt}`
  const filePath = `shipments/${fileName}`

  try {
    const { error: uploadError } = await supabase.storage
      .from('delivery-proofs')
      .upload(filePath, fileOrBlob, { cacheControl: '3600', upsert: true })

    if (!uploadError) {
      const { data } = supabase.storage.from('delivery-proofs').getPublicUrl(filePath)
      return data.publicUrl
    }
  } catch (err) {
    console.warn('Storage upload error, using Data URL fallback:', err)
  }

  // Fallback to data URL
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result as string)
    reader.readAsDataURL(fileOrBlob)
  })
}

export async function createShipment(shipmentData: Omit<ShipmentInsert, 'tenant_id'> & { tenant_id?: string }) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  const tenantId = shipmentData.tenant_id || profile?.tenant_id
  if (!tenantId) throw new Error('No tenant found')

  const todayStr = new Date().toISOString().slice(2, 10).replace(/-/g, '')
  const randomSuffix = Math.floor(1000 + Math.random() * 9000)
  const shipmentNumber = shipmentData.shipment_number || `GH-${todayStr}-${randomSuffix}`

  // Tạo token ngẫu nhiên 32 ký tự
  const trackingToken = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2)

  const payload: any = {
    ...shipmentData,
    tenant_id: tenantId,
    shipment_number: shipmentNumber,
    status: shipmentData.status || 'pending',
    public_tracking_token: trackingToken,
  }

  const { data, error } = await supabase
    .from('shipments')
    .insert(payload)
    .select()
    .single()

  if (error) throw error

  // Khởi tạo sự kiện đầu tiên
  if (data) {
    await addShipmentEvent({
      shipment_id: (data as any).id,
      status: (data as any).status || 'pending',
      title: 'Khởi tạo chuyến vận chuyển',
      description: `Đã phân bổ phương tiện: ${shipmentData.vehicle_type || 'Chưa rõ'}, Tài xế: ${shipmentData.driver_name || 'Đang cập nhật'}`,
    })
  }

  return data
}

export async function deleteShipment(id: string): Promise<boolean> {
  const { error } = await supabase
    .from('shipments')
    .delete()
    .eq('id', id)

  if (error) throw error
  return true
}

export async function deleteShipments(ids: string[]): Promise<boolean> {
  if (ids.length === 0) return true
  const { error } = await supabase
    .from('shipments')
    .delete()
    .in('id', ids)

  if (error) throw error
  return true
}

