import { supabase } from './supabaseClient'

export interface ReportMetrics {
  revenue: number
  tonnage: number
  shipments: number
  activeCustomers: number
}

export interface CoalCategoryBreakdownItem {
  name: string
  share: number
  tonnage: string
  color: string
}

export interface TopCustomerReportItem {
  name: string
  type: string
  volume: string
  revenue: string
}

export interface DashboardReportData {
  metrics: ReportMetrics
  coalCategoriesBreakdown: CoalCategoryBreakdownItem[]
  topCustomers: TopCustomerReportItem[]
}

const CATEGORY_COLORS = [
  'bg-amber-500',
  'bg-blue-500',
  'bg-emerald-500',
  'bg-purple-500',
  'bg-rose-500',
  'bg-cyan-500',
  'bg-slate-500',
]

/**
 * Lấy báo cáo phân tích tổng hợp dữ liệu thực tế từ Supabase
 */
export async function getDashboardReportData(
  timeRange: 'week' | 'month' | 'quarter' = 'month',
  forcedTenantId?: string
): Promise<DashboardReportData> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single()

  const tenantId = forcedTenantId || profile?.tenant_id
  if (!tenantId) throw new Error('No tenant found')

  // Xác định khoảng thời gian lọc
  const now = new Date()
  const startDate = new Date()
  if (timeRange === 'week') {
    startDate.setDate(now.getDate() - 7)
  } else if (timeRange === 'quarter') {
    startDate.setMonth(now.getMonth() - 3)
  } else {
    // month
    startDate.setDate(now.getDate() - 30)
  }
  const startDateIso = startDate.toISOString()

  // 1. Query orders trong kỳ
  let ordersQuery = supabase
    .from('orders')
    .select(`
      id,
      total_amount,
      total_weight_kg,
      status,
      customer_id,
      order_date,
      customer:customers(id, name, business_type)
    `)
    .eq('tenant_id', tenantId)
    .gte('order_date', startDateIso)

  // 2. Query shipments hoàn tất trong kỳ
  let shipmentsQuery = supabase
    .from('shipments')
    .select('id, status, shipped_at, delivered_at')
    .eq('tenant_id', tenantId)
    .gte('created_at', startDateIso)

  // 3. Query order_items kèm category để tính cơ cấu chủng loại than
  let itemsQuery = supabase
    .from('order_items')
    .select(`
      id,
      quantity,
      weight_kg,
      line_total,
      order:orders!inner(tenant_id, order_date, status),
      product:products(
        id,
        name,
        category:product_categories(id, name)
      )
    `)
    .eq('order.tenant_id', tenantId)
    .gte('order.order_date', startDateIso)

  const [ordersRes, shipmentsRes, itemsRes] = await Promise.all([
    ordersQuery,
    shipmentsQuery,
    itemsQuery,
  ])

  const orders = ordersRes.data || []
  const shipments = shipmentsRes.data || []
  const items = itemsRes.data || []

  // Tính các chỉ số chính
  const validOrders = orders.filter((o) => o.status !== 'canceled')
  const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0)
  const totalWeightKg = validOrders.reduce((sum, o) => sum + Number(o.total_weight_kg || 0), 0)
  const totalTonnage = Number((totalWeightKg / 1000).toFixed(1))

  const completedShipments = shipments.filter((s) => s.status === 'delivered' || s.status === 'in_transit').length
  const uniqueCustomerIds = new Set(validOrders.map((o) => o.customer_id).filter(Boolean))
  const activeCustomersCount = uniqueCustomerIds.size

  // Phân tích cơ cấu chủng loại than theo Category
  const categoryTonnageMap: Record<string, number> = {}
  let totalCategoryTonnage = 0

  items.forEach((item: any) => {
    if (item.order?.status === 'canceled') return
    const catName = item.product?.category?.name || 'Than hỗn hợp & Khác'
    const itemWeightKg = Number(item.weight_kg || item.quantity * 10 || 0)
    categoryTonnageMap[catName] = (categoryTonnageMap[catName] || 0) + itemWeightKg
    totalCategoryTonnage += itemWeightKg
  })

  let coalCategoriesBreakdown: CoalCategoryBreakdownItem[] = []
  if (totalCategoryTonnage > 0) {
    const sortedCats = Object.entries(categoryTonnageMap).sort((a, b) => b[1] - a[1])
    coalCategoriesBreakdown = sortedCats.map(([catName, weightKg], idx) => {
      const share = Math.round((weightKg / totalCategoryTonnage) * 100)
      const tons = Number((weightKg / 1000).toFixed(1))
      return {
        name: catName,
        share,
        tonnage: `${tons} Tấn`,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }
    })
  }

  // Top 5 khách hàng tiêu thụ than lớn nhất
  const customerStatsMap: Record<
    string,
    { name: string; type: string; totalAmount: number; totalWeightKg: number }
  > = {}

  validOrders.forEach((o: any) => {
    if (!o.customer) return
    const custId = o.customer.id
    if (!customerStatsMap[custId]) {
      customerStatsMap[custId] = {
        name: o.customer.name || 'Khách vãng lai',
        type: o.customer.business_type || 'Nhà hàng / Đại lý',
        totalAmount: 0,
        totalWeightKg: 0,
      }
    }
    customerStatsMap[custId].totalAmount += Number(o.total_amount || 0)
    customerStatsMap[custId].totalWeightKg += Number(o.total_weight_kg || 0)
  })

  const topCustomers: TopCustomerReportItem[] = Object.values(customerStatsMap)
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 5)
    .map((c) => ({
      name: c.name,
      type: c.type,
      volume: `${(c.totalWeightKg / 1000).toFixed(1)} Tấn`,
      revenue: `${c.totalAmount.toLocaleString('vi-VN')} đ`,
    }))

  return {
    metrics: {
      revenue: totalRevenue,
      tonnage: totalTonnage,
      shipments: completedShipments,
      activeCustomers: activeCustomersCount,
    },
    coalCategoriesBreakdown,
    topCustomers,
  }
}
