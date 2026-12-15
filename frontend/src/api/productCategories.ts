import { supabase } from './supabaseClient'
import { assertDeleted } from './deleteGuard'
import type { Database } from '@/types/database.types'

export type ProductCategory = Database['public']['Tables']['product_categories']['Row']
export type ProductCategoryInsert = Database['public']['Tables']['product_categories']['Insert']
export type ProductCategoryUpdate = Database['public']['Tables']['product_categories']['Update']

/**
 * Lấy danh sách danh mục sản phẩm (sắp xếp theo sort_order)
 */
export async function getProductCategories(forcedTenantId?: string) {
  let query = supabase
    .from('product_categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })

  if (forcedTenantId) {
    query = query.eq('tenant_id', forcedTenantId)
  }

  const { data, error } = await query

  if (error) throw error
  return data
}

/**
 * Thêm mới loại sản phẩm
 */
export async function createProductCategory(category: Omit<ProductCategoryInsert, 'tenant_id'>) {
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
    .from('product_categories')
    .insert({
      ...category,
      tenant_id: profile.tenant_id,
    })
    .select()
    .single()

  if (error) throw error
  return data
}


/**
 * Cập nhật loại sản phẩm
 */
export async function updateProductCategory(id: string, updates: ProductCategoryUpdate) {
  const { data, error } = await supabase
    .from('product_categories')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Xóa loại sản phẩm
 */
export async function deleteProductCategory(id: string) {
  const { error, count } = await supabase
    .from('product_categories')
    .delete({ count: 'exact' })
    .eq('id', id)

  if (error) throw error
  assertDeleted(count, 1)
  return true
}
