import { supabase } from './supabaseClient'
import { assertDeleted } from './deleteGuard'
import type { Database } from '@/types/database.types'

export type Product = Database['public']['Tables']['products']['Row']
export type ProductInsert = Database['public']['Tables']['products']['Insert']
export type ProductUpdate = Database['public']['Tables']['products']['Update']

export interface ProductWithCategory extends Product {
  category?: {
    id: string
    name: string
    code: string
    icon: string | null
  } | null
}

export interface ProductFilters {
  categoryId?: string
  search?: string
  isActive?: boolean
  lowStock?: boolean
}

/**
 * Lấy danh sách sản phẩm than kèm thông tin danh mục và hỗ trợ bộ lọc
 */
export async function getProducts(filters?: ProductFilters, forcedTenantId?: string): Promise<ProductWithCategory[]> {
  let query = supabase
    .from('products')
    .select(`
      *,
      category:product_categories(id, name, code, icon)
    `)
    .order('name', { ascending: true })

  if (forcedTenantId) {
    query = query.eq('tenant_id', forcedTenantId)
  }

  if (filters?.categoryId && filters.categoryId !== 'all') {
    query = query.eq('category_id', filters.categoryId)
  }

  if (filters?.isActive !== undefined) {
    query = query.eq('is_active', filters.isActive)
  }

  if (filters?.search && filters.search.trim() !== '') {
    const s = filters.search.trim()
    query = query.or(`name.ilike.%${s}%,sku.ilike.%${s}%,origin.ilike.%${s}%`)
  }

  const { data, error } = await query

  if (error) throw error

  // Lọc thêm điều kiện tồn kho thấp nếu có
  if (filters?.lowStock) {
    return (data as ProductWithCategory[]).filter(
      p => Number(p.stock_quantity) <= Number(p.min_stock_level)
    )
  }

  return (data as ProductWithCategory[]) || []
}

/**
 * Lấy chi tiết 1 sản phẩm
 */
export async function getProductById(id: string): Promise<ProductWithCategory> {
  const { data, error } = await supabase
    .from('products')
    .select(`
      *,
      category:product_categories(id, name, code, icon)
    `)
    .eq('id', id)
    .single()

  if (error) throw error
  return data as ProductWithCategory
}

/**
 * Tạo mới sản phẩm than
 */
export async function createProduct(product: Omit<ProductInsert, 'tenant_id'>) {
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
    .from('products')
    .insert({
      ...product,
      tenant_id: profile.tenant_id,
    })
    .select(`
      *,
      category:product_categories(id, name, code, icon)
    `)
    .single()

  if (error) throw error
  return data as ProductWithCategory
}


/**
 * Cập nhật sản phẩm than
 */
export async function updateProduct(id: string, updates: ProductUpdate) {
  const { data, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select(`
      *,
      category:product_categories(id, name, code, icon)
    `)
    .single()

  if (error) throw error
  return data as ProductWithCategory
}

/**
 * Xóa sản phẩm than
 */
export async function deleteProduct(id: string) {
  const { error, count } = await supabase
    .from('products')
    .delete({ count: 'exact' })
    .eq('id', id)

  if (error) throw error
  assertDeleted(count, 1)
  return true
}

/**
 * Xóa hàng loạt sản phẩm
 */
export async function deleteProducts(ids: string[]) {
  if (ids.length === 0) return true
  const { error, count } = await supabase
    .from('products')
    .delete({ count: 'exact' })
    .in('id', ids)

  if (error) throw error
  assertDeleted(count, ids.length)
  return true
}


/**
 * Upload ảnh sản phẩm lên Supabase Storage
 */
export async function uploadProductImage(file: File): Promise<string> {
  const fileExt = file.name.split('.').pop()
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`
  const filePath = `products/${fileName}`

  const { error: uploadError } = await supabase.storage
    .from('product-media')
    .upload(filePath, file, { cacheControl: '3600', upsert: false })

  if (uploadError) {
    // Nếu bucket chưa tồn tại hoặc lỗi, fallback về data URL để demo mượt mà
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.readAsDataURL(file)
    })
  }

  const { data } = supabase.storage.from('product-media').getPublicUrl(filePath)
  return data.publicUrl
}

/**
 * Điều chỉnh nhanh tồn kho sản phẩm (+ hoặc -)
 */
export async function quickAdjustStock(id: string, newStockQuantity: number) {
  return updateProduct(id, { stock_quantity: Math.max(0, newStockQuantity) })
}

/**
 * Bật/tắt trạng thái kinh doanh
 */
export async function toggleProductActive(id: string, isActive: boolean) {
  return updateProduct(id, { is_active: isActive })
}
