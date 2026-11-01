export type BusinessTypeId =
  | 'warehouse_yard'
  | 'wholesale_distributor'
  | 'logistics_fleet'
  | 'retail_shop'
  | 'general_trading'
  | string

export interface WidgetModule {
  id: string
  name: string
  description: string
  category: 'inventory' | 'sales' | 'logistics' | 'finance'
  categoryLabel: string
  iconName: string
  defaultBusinessTypes: string[]
}

export interface BusinessTypeConfig {
  id: string
  name: string
  title: string
  badgeLabel: string
  description: string
  iconName: string
  defaultModules: string[]
  recommendedHighlights: string[]
}

export const BUSINESS_TYPES: BusinessTypeConfig[] = [
  {
    id: 'warehouse_yard',
    name: 'Quản lý kho & vựa (Than đá, vật liệu, nông sản)',
    title: 'Quản lý kho & vựa (Than đá, vật liệu, nông sản)',
    badgeLabel: 'Kho & Vựa Bãi',
    description: 'Chuyên biệt cho các kho bãi có tải trọng lớn, cân đo tấn/kg, kiểm kê bốc dỡ và theo dõi khung giờ cấm tải đô thị.',
    iconName: 'Flame',
    defaultModules: [
      'kpi_yard_tonnage',
      'kpi_stock_alerts',
      'workflow_depot_pipeline',
      'vehicle_dispatch_monitor',
      'quick_stock_adjust',
    ],
    recommendedHighlights: [
      'Đo lường tồn kho kép theo Kg & Tấn',
      'Tự động gợi ý loại xe tải theo khối lượng đơn',
      'Cảnh báo giờ cấm tải & định vị Google Maps',
      'Kiểm kê nhanh tồn kho trong 3 giây',
    ],
  },
  {
    id: 'wholesale_distributor',
    name: 'Nhà phân phối bán sỉ (Đại lý cấp 1, buôn bán lớn)',
    title: 'Nhà phân phối bán sỉ (Đại lý cấp 1, buôn bán lớn)',
    badgeLabel: 'Phân Phối Sỉ',
    description: 'Phù hợp doanh nghiệp phân phối hàng hóa số lượng lớn cho mạng lưới đại lý, quản lý hạn mức công nợ và chiết khấu bậc thang.',
    iconName: 'Building2',
    defaultModules: [
      'kpi_revenue_debt',
      'order_bulk_processing',
      'einvoice_batch_issuance',
      'delivery_route_planner',
      'kpi_stock_alerts',
    ],
    recommendedHighlights: [
      'Theo dõi hạn mức công nợ & kỳ hạn thanh toán đại lý',
      'Lập đơn số lượng lớn & chiết khấu bậc thang',
      'Xuất hóa đơn điện tử hàng loạt chuẩn TT78',
      'Tối ưu gom đơn giao theo tuyến địa chỉ',
    ],
  },
  {
    id: 'logistics_fleet',
    name: 'Dịch vụ vận tải & Đội xe (Chành xe, giao nhận hàng)',
    title: 'Dịch vụ vận tải & Đội xe (Chành xe, giao nhận hàng)',
    badgeLabel: 'Vận Tải & Fleet',
    description: 'Tối ưu cho các đơn vị vận tải chuyên tuyến, điều phối phương tiện, giám sát lộ trình tài xế thời gian thực và ký nhận PoD điện tử.',
    iconName: 'Truck',
    defaultModules: [
      'fleet_status_board',
      'live_tracking_map',
      'pod_digital_sign',
      'driver_performance',
      'vehicle_dispatch_monitor',
    ],
    recommendedHighlights: [
      'Giám sát tiến trình Grab/Shopee live tracking',
      'Ký nhận biên bản bàn giao PoD bằng chữ ký số & chụp ảnh',
      'Theo dõi biển số, tài xế và trạng thái xe rảnh/bận',
      'Link tra cứu vận đơn công khai qua SMS/Zalo',
    ],
  },
  {
    id: 'retail_shop',
    name: 'Bán lẻ & Chuỗi cửa hàng (Showroom, quầy bán lẻ)',
    title: 'Bán lẻ & Chuỗi cửa hàng (Showroom, quầy bán lẻ)',
    badgeLabel: 'Bán Lẻ & POS',
    description: 'Dành cho các cửa hàng, showroom bán lẻ trực tiếp đến tay người tiêu dùng cuối, hỗ trợ thanh toán quầy và chăm sóc khách hàng.',
    iconName: 'ShoppingCart',
    defaultModules: [
      'daily_counter_sales',
      'fast_counter_checkout',
      'customer_loyalty',
      'shelf_replenishment',
      'kpi_stock_alerts',
    ],
    recommendedHighlights: [
      'Bán hàng tại quầy và xuất hóa đơn mini',
      'Quản lý danh sách khách quen & chính sách ưu đãi',
      'Cảnh báo hết hàng trên quầy trưng bày',
    ],
  },
  {
    id: 'general_trading',
    name: 'Thương mại & Dịch vụ tổng hợp',
    title: 'Thương mại & Dịch vụ tổng hợp',
    badgeLabel: 'Thương Mại Chung',
    description: 'Gói quản lý cơ bản linh hoạt dành cho các công ty thương mại tổng hợp kinh doanh nhiều mặt hàng.',
    iconName: 'Layers',
    defaultModules: [
      'kpi_revenue_debt',
      'workflow_depot_pipeline',
      'quick_stock_adjust',
      'einvoice_batch_issuance',
      'kpi_stock_alerts',
    ],
    recommendedHighlights: [
      'Bộ công cụ quản lý bán hàng chuẩn mực',
      'Tích hợp hóa đơn điện tử và kho bãi tiêu chuẩn',
    ],
  },
]

export const ALL_WIDGET_MODULES: WidgetModule[] = [
  // Kho bãi & Hàng hóa
  {
    id: 'kpi_yard_tonnage',
    name: 'Tổng Dung Lượng Trữ Bãi Kho',
    description: 'Đo lường tổng tải trọng hàng hóa lưu kho theo đơn vị Tấn/Kg, cảnh báo vượt dung lượng bãi.',
    category: 'inventory',
    categoryLabel: 'Kho Bãi & Sản Phẩm',
    iconName: 'Scale',
    defaultBusinessTypes: ['warehouse_yard'],
  },
  {
    id: 'kpi_stock_alerts',
    name: 'Cảnh Báo Tồn Kho Khả Dụng',
    description: 'Giám sát mức tồn kho an toàn, cảnh báo mặt hàng sắp hết hoặc hết hàng để kịp nhập thêm.',
    category: 'inventory',
    categoryLabel: 'Kho Bãi & Sản Phẩm',
    iconName: 'Flame',
    defaultBusinessTypes: ['warehouse_yard', 'wholesale_distributor', 'retail_shop', 'general_trading'],
  },
  {
    id: 'quick_stock_adjust',
    name: 'Tiện Ích Kiểm Kê & Chỉnh Kho Nhanh',
    description: 'Nút thao tác 1-click điều chỉnh tăng/giảm tồn kho thực tế, đối soát sai lệch kiểm kê.',
    category: 'inventory',
    categoryLabel: 'Kho Bãi & Sản Phẩm',
    iconName: 'Boxes',
    defaultBusinessTypes: ['warehouse_yard', 'general_trading'],
  },
  {
    id: 'shelf_replenishment',
    name: 'Luân Chuyển Kệ Hàng Bán Lẻ',
    description: 'Lệnh xuất kho bổ sung lên quầy trưng bày cửa hàng.',
    category: 'inventory',
    categoryLabel: 'Kho Bãi & Sản Phẩm',
    iconName: 'Package',
    defaultBusinessTypes: ['retail_shop'],
  },

  // Bán hàng & Đơn hàng
  {
    id: 'workflow_depot_pipeline',
    name: 'Quy Trình Tác Nghiệp 5 Bước',
    description: 'Hướng dẫn trực quan dòng chảy nghiệp vụ: Nhập kho -> Cân tải -> Xuất bán -> Hóa đơn -> Giao than.',
    category: 'sales',
    categoryLabel: 'Bán Hàng & Quy Trình',
    iconName: 'Sparkles',
    defaultBusinessTypes: ['warehouse_yard', 'general_trading'],
  },
  {
    id: 'order_bulk_processing',
    name: 'Xử Lý Đơn Hàng Sỉ Phân Bổ',
    description: 'Quản lý đơn sỉ số lượng lớn, chiết khấu đại lý và phân bổ giao hàng theo hợp đồng.',
    category: 'sales',
    categoryLabel: 'Bán Hàng & Quy Trình',
    iconName: 'ShoppingCart',
    defaultBusinessTypes: ['wholesale_distributor'],
  },
  {
    id: 'daily_counter_sales',
    name: 'Doanh Số Bán Hàng Tại Quầy',
    description: 'Báo cáo doanh thu tiền mặt, chuyển khoản và số lượng khách mua tại quầy trong ngày.',
    category: 'sales',
    categoryLabel: 'Bán Hàng & Quy Trình',
    iconName: 'FileText',
    defaultBusinessTypes: ['retail_shop'],
  },
  {
    id: 'fast_counter_checkout',
    name: 'Lập Đơn Bán Lẻ Nhanh',
    description: 'Giao diện tạo đơn 1-màn hình cho thu ngân quầy bán lẻ.',
    category: 'sales',
    categoryLabel: 'Bán Hàng & Quy Trình',
    iconName: 'PlusCircle',
    defaultBusinessTypes: ['retail_shop'],
  },

  // Vận tải & Điều xe
  {
    id: 'vehicle_dispatch_monitor',
    name: 'Giám Sát Điều Xe & Cấm Tải',
    description: 'Tự động tính tải trọng hàng, gợi ý phương tiện chở và cảnh báo khung giờ cấm tải trên tuyến.',
    category: 'logistics',
    categoryLabel: 'Vận Tải & Điều Xe',
    iconName: 'Truck',
    defaultBusinessTypes: ['warehouse_yard', 'logistics_fleet'],
  },
  {
    id: 'fleet_status_board',
    name: 'Bảng Điều Phối Đội Xe',
    description: 'Theo dõi tình trạng đội xe: Đang bốc hàng, Đang trên đường, Đã giao, Xe rảnh.',
    category: 'logistics',
    categoryLabel: 'Vận Tải & Điều Xe',
    iconName: 'Truck',
    defaultBusinessTypes: ['logistics_fleet'],
  },
  {
    id: 'live_tracking_map',
    name: 'Bản Đồ Lộ Trình & Live Tracking',
    description: 'Giám sát vị trí giao nhận theo thời gian thực và tạo link tra cứu công khai cho khách hàng.',
    category: 'logistics',
    categoryLabel: 'Vận Tải & Điều Xe',
    iconName: 'MapPin',
    defaultBusinessTypes: ['logistics_fleet'],
  },
  {
    id: 'pod_digital_sign',
    name: 'Biên Bản Giao Nhận & Ký Số PoD',
    description: 'Thu thập chữ ký điện tử của người nhận than và ảnh chụp nghiệm thu hàng thực tế.',
    category: 'logistics',
    categoryLabel: 'Vận Tải & Điều Xe',
    iconName: 'CheckCircle2',
    defaultBusinessTypes: ['logistics_fleet'],
  },
  {
    id: 'driver_performance',
    name: 'Hiệu Suất & Chuyến Xe Tài Xế',
    description: 'Thống kê số chuyến hoàn thành, khối lượng vận chuyển và chi phí phụ cấp tài xế.',
    category: 'logistics',
    categoryLabel: 'Vận Tải & Điều Xe',
    iconName: 'Users',
    defaultBusinessTypes: ['logistics_fleet'],
  },
  {
    id: 'delivery_route_planner',
    name: 'Tối Ưu Gom Tuyến Giao Hàng',
    description: 'Gợi ý ghép các đơn hàng cùng quận/huyện vào một chuyến xe để giảm chi phí vận chuyển.',
    category: 'logistics',
    categoryLabel: 'Vận Tải & Điều Xe',
    iconName: 'MapPin',
    defaultBusinessTypes: ['wholesale_distributor'],
  },

  // Tài chính & Khách hàng
  {
    id: 'kpi_revenue_debt',
    name: 'Doanh Số Bán Hàng & Công Nợ',
    description: 'Thống kê tổng thu, số tiền chưa thu và danh sách các khoản nợ đến hạn thanh toán.',
    category: 'finance',
    categoryLabel: 'Tài Chính & Hóa Đơn',
    iconName: 'BarChart3',
    defaultBusinessTypes: ['wholesale_distributor', 'general_trading'],
  },
  {
    id: 'einvoice_batch_issuance',
    name: 'Ký Số & Phát Hành HĐĐT Hàng Loạt',
    description: 'Kết nối cổng thuế điện tử MISA, Viettel, VNPT để phát hành nhiều hóa đơn cùng lúc.',
    category: 'finance',
    categoryLabel: 'Tài Chính & Hóa Đơn',
    iconName: 'FileText',
    defaultBusinessTypes: ['wholesale_distributor', 'general_trading'],
  },
  {
    id: 'customer_loyalty',
    name: 'Khách Hàng Thân Thiết & Tích Điểm',
    description: 'Quản lý lịch sử mua sắm, tích lũy điểm thưởng và chiết khấu tri ân khách quen.',
    category: 'finance',
    categoryLabel: 'Tài Chính & Hóa Đơn',
    iconName: 'Users',
    defaultBusinessTypes: ['retail_shop'],
  },
]

export const WIDGET_MODULES = ALL_WIDGET_MODULES
export const AVAILABLE_WIDGET_MODULES = ALL_WIDGET_MODULES

export function getDefaultModulesForBusinessType(businessTypeId: string): string[] {
  const config = BUSINESS_TYPES.find((bt) => bt.id === businessTypeId)
  if (config) {
    return config.defaultModules
  }
  // Mặc định trả về của Quản lý kho & vựa
  return BUSINESS_TYPES[0].defaultModules
}

export function getBusinessTypeConfig(businessTypeId: string): BusinessTypeConfig {
  const config = BUSINESS_TYPES.find((bt) => bt.id === businessTypeId)
  return config || BUSINESS_TYPES[0]
}
