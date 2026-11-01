// Standard predefined dropdown options for multi-tenant ERP operations

export const UNIT_OPTIONS = [
  { value: 'Bao', label: 'Bao (Quy cách đóng gói phổ thông)' },
  { value: 'Bao 10kg', label: 'Bao 10 kg' },
  { value: 'Bao 25kg', label: 'Bao 25 kg' },
  { value: 'Bao 50kg', label: 'Bao 50 kg' },
  { value: 'Kg', label: 'Kg (Kilogram)' },
  { value: 'Tấn', label: 'Tấn (1.000 kg)' },
  { value: 'Tạ', label: 'Tạ (100 kg)' },
  { value: 'Thùng', label: 'Thùng (Carton)' },
  { value: 'Hộp', label: 'Hộp' },
  { value: 'Kiện', label: 'Kiện hàng' },
  { value: 'Cái', label: 'Cái' },
  { value: 'Chiếc', label: 'Chiếc' },
  { value: 'Bộ', label: 'Bộ' },
  { value: 'Lít', label: 'Lít' },
  { value: 'Can', label: 'Can / Bình' },
  { value: 'Mét', label: 'Mét' },
  { value: 'Cuộn', label: 'Cuộn' },
]

export const BUSINESS_TYPES = [
  { value: 'Nhà hàng / Quán nướng BBQ', label: 'Nhà hàng / Quán nướng BBQ', icon: '🍖' },
  { value: 'Quán ăn / Bếp nấu', label: 'Quán ăn / Bếp nấu', icon: '🍲' },
  { value: 'Đại lý phân phối cấp 1', label: 'Đại lý cấp 1', icon: '🏢' },
  { value: 'Đại lý phân phối cấp 2', label: 'Đại lý cấp 2', icon: '🏪' },
  { value: 'Cửa hàng bán lẻ', label: 'Cửa hàng bán lẻ', icon: '🏬' },
  { value: 'Doanh nghiệp sản xuất / Nhà máy', label: 'Nhà máy sản xuất', icon: '🏭' },
  { value: 'Bếp ăn công nghiệp / Bệnh viện / Trường học', label: 'Bếp ăn công nghiệp', icon: '🏫' },
  { value: 'Công ty thương mại & dịch vụ', label: 'Công ty thương mại', icon: '💼' },
  { value: 'Hộ kinh doanh cá thể', label: 'Hộ kinh doanh cá thể', icon: '🛒' },
  { value: 'Khách hàng cá nhân', label: 'Khách hàng cá nhân', icon: '👤' },
  { value: 'Đối tác logistics', label: 'Đối tác logistics', icon: '🚚' },
]

export const BUSINESS_TYPE_OPTIONS = BUSINESS_TYPES

export const ORIGIN_OPTIONS = [
  { value: 'Trong nước (Việt Nam)', label: 'Trong nước (Việt Nam)' },
  { value: 'Miền Nam', label: 'Miền Nam' },
  { value: 'Miền Bắc', label: 'Miền Bắc' },
  { value: 'Miền Trung', label: 'Miền Trung' },
  { value: 'Nhập khẩu chính ngạch', label: 'Nhập khẩu chính ngạch' },
  { value: 'Châu Á', label: 'Châu Á' },
  { value: 'Châu Âu', label: 'Châu Âu' },
  { value: 'Mỹ / Úc', label: 'Mỹ / Úc' },
]

export const TAX_RATE_OPTIONS = [
  { value: 0, label: '0% (Không chịu thuế / Xuất khẩu)' },
  { value: 5, label: '5% (Thuế suất ưu đãi ngành hàng)' },
  { value: 8, label: '8% (Nghị quyết giảm thuế GTGT)' },
  { value: 10, label: '10% (Thuế suất GTGT chuẩn)' },
]

export const EINVOICE_PROVIDER_OPTIONS = [
  { value: 'MISA meInvoice', label: 'MISA meInvoice (Công ty Cổ phần MISA)' },
  { value: 'Viettel S-Invoice', label: 'Viettel S-Invoice (Tập đoàn Viettel)' },
  { value: 'VNPT-Invoice', label: 'VNPT-Invoice (Tập đoàn Bưu chính Viễn thông)' },
  { value: 'Bkav eHoadon', label: 'Bkav eHoadon' },
  { value: 'Fast e-Invoice', label: 'Fast e-Invoice' },
  { value: 'Hóa đơn nội bộ', label: 'Hóa đơn nội bộ (Không phát hành CQT)' },
]

export const VEHICLE_TYPE_OPTIONS = [
  { value: 'Xe máy chở hàng', label: 'Xe máy (Giao nhanh nội thành <100kg)', maxKg: 100 },
  { value: 'Xe ba gác / Xe lôi', label: 'Xe ba gác thùng bạt (100 - 500kg)', maxKg: 500 },
  { value: 'Xe bán tải (Pick-up)', label: 'Xe bán tải Pick-up (<1 tấn)', maxKg: 1000 },
  { value: 'Xe tải nhẹ 1.5 Tấn', label: 'Xe tải nhẹ 1.5 Tấn', maxKg: 1500 },
  { value: 'Xe tải nhẹ 2.5 Tấn', label: 'Xe tải nhẹ 2.5 Tấn', maxKg: 2500 },
  { value: 'Xe tải trung 3.5 Tấn', label: 'Xe tải trung 3.5 Tấn', maxKg: 3500 },
  { value: 'Xe tải nặng 5 Tấn', label: 'Xe tải nặng 5 Tấn', maxKg: 5000 },
  { value: 'Xe tải 8 Tấn', label: 'Xe tải 8 Tấn', maxKg: 8000 },
  { value: 'Xe ben bốc hàng', label: 'Xe ben bốc dỡ hàng rời (>8 tấn)', maxKg: 15000 },
  { value: 'Khách tự đến kho lấy hàng', label: 'Khách tự đến kho lấy hàng', maxKg: 999999 },
]
