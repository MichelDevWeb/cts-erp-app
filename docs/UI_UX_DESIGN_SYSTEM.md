# CTS ERP - Quy Chuẩn Thiết Kế Giao Diện UI/UX & Skeletons (Design System Guideline)

Tài liệu này đóng vai trò là **Quy Chuẩn Thiết Kế & Hướng Dẫn Phát Triển Giao Diện (Design System & Skeletons)** cho toàn bộ ứng dụng CTS ERP. Bất kỳ tính năng hoặc màn hình nghiệp vụ mới nào được xây dựng trong tương lai đều **BẮT BUỘC** phải tuân thủ nghiêm ngặt các quy chuẩn dưới đây để đảm bảo tính đồng bộ, tối ưu diện tích hiển thị và mang lại trải nghiệm người dùng đẳng cấp, nhất quán.

---

## Mục Lục

1. [Quy Chuẩn Bố Cục Toàn Màn Hình (Full-Width Layout Standards)](#1-quy-chuẩn-bố-cục-toàn-màn-hình-full-width-layout-standards)
2. [Hệ Thống Component Dùng Chung (`@/components/layout/page`)](#2-hệ-thống-component-dùng-chung-componentslayoutpage)
3. [Quy Chuẩn Bảng Dữ Liệu Dense Table](#3-quy-chuẩn-bảng-dữ-liệu-dense-table)
4. [Quy Chuẩn Nút Thao Tác Icon Kèm Hover Tooltip (`TableActionIconButton`)](#4-quy-chuẩn-nút-thao-tác-icon-kèm-hover-tooltip-tableactioniconbutton)
5. [Quy Chuẩn Thao Tác Hàng Loạt (`BulkActionsBar`)](#5-quy-chuẩn-thao-tác-hàng-loạt-bulkactionsbar)
6. [Hệ Thống Mẫu Skeleton Loading (UI Skeletons Patterns)](#6-hệ-thống-mẫu-skeleton-loading-ui-skeletons-patterns)
7. [Mã Nguồn Mẫu Hoàn Chỉnh Cho Trang Mới (Production-Ready Starter Template)](#7-mã-nguồn-mẫu-hoàn-chỉnh-cho-trang-mới-production-ready-starter-template)

---

## 1. Quy Chuẩn Bố Cục Toàn Màn Hình (Full-Width Layout Standards)

Lấy quy chuẩn từ trang Yêu Cầu Đăng Ký ([AdminTenantRequestsPage.tsx](file:///Users/michelnguyen/Desktop/Native%20App%20Projects/cts-erp-app/frontend/src/pages/AdminTenantRequestsPage.tsx)) làm thước đo chuẩn mực:

- **Loại bỏ giới hạn chiều rộng cứng**: Tuyệt đối **KHÔNG** sử dụng `max-w-7xl` hoặc `max-w-6xl` bọc quanh nội dung trang danh sách. Phải sử dụng `w-full` để bảng dữ liệu mở rộng tối đa theo độ phân giải màn hình của người dùng.
- **Spacing dọc chuẩn**: Sử dụng lớp tiện ích `space-y-3.5 pb-6 animate-in fade-in duration-200`.
- **Khoảng cách thành phần**:
  - Giữa Header và KPI Grid: `3.5` (~14px).
  - Giữa KPI Grid và Filter Bar: `3.5` (~14px).
  - Giữa Filter Bar và Data Table: `3.5` (~14px).

---

## 2. Hệ Thống Component Dùng Chung (`@/components/layout/page`)

### 2.1 `PageContainer`
Khung bao bọc ngoài cùng của tất cả các màn hình:
```tsx
import { PageContainer } from '@/components/layout/page'

export function MyFeaturePage() {
  return (
    <PageContainer>
      {/* Nội dung trang */}
    </PageContainer>
  )
}
```

### 2.2 `PageHeader`
Chuẩn hóa thanh tiêu đề trang, badge trạng thái và cụm nút hành động:
```tsx
<PageHeader
  title="Quản Lý Đơn Hàng"
  subtitle="Theo dõi đơn bán, tính toán tải trọng xe và điều phối giao than"
  badge={
    <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-xs">
      Kho Vựa Mặc Định
    </Badge>
  }
  actions={
    <div className="flex items-center gap-2">
      <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs">
        <Download className="h-3.5 w-3.5" /> Xuất Excel
      </Button>
      <Button size="sm" className="h-8 text-xs gap-1.5 font-semibold cursor-pointer shadow-xs">
        <Plus className="h-3.5 w-3.5" /> Lập Đơn Mới
      </Button>
    </div>
  }
/>
```

### 2.3 `PageStatsGrid` & `PageStatCard`
Lưới thẻ chỉ số KPI kích thước micro-dense (`p-2.5 sm:p-3`):
```tsx
<PageStatsGrid columns={4}>
  <PageStatCard
    label="Tổng Khối Lượng"
    value="125.4"
    unit="Tấn"
    subtitle="≈ 125.400 kg than lưu bãi"
    icon={Scale}
    variant="amber"
    onClick={() => navigate('/inventory')}
    className="cursor-pointer"
  />
  <PageStatCard
    label="Chuyến Đang Chở"
    value="8 Chuyến"
    subtitle="Đang di chuyển giao quán BBQ"
    icon={Truck}
    variant="purple"
  />
  <PageStatCard
    label="Giao Thành Công"
    value="42 Chuyến"
    subtitle="Đã có ảnh PoD & chữ ký"
    icon={CheckCircle2}
    variant="emerald"
  />
  <PageStatCard
    label="Đơn Chờ Xử Lý"
    value="3 Đơn"
    subtitle="Cần xác nhận xuất bến"
    icon={Clock}
    variant="blue"
  />
</PageStatsGrid>
```

**Bảng mã màu sắc (Variants) cho `PageStatCard`**:
- `amber`: Các chỉ số liên quan đến kho bãi, than, cân tải.
- `purple`: Vận chuyển xe tải, xuất bến, lộ trình đường đi.
- `emerald`: Hoàn tất giao nhận, ký nhận số PoD, thu tiền mặt.
- `blue`: Xác nhận đơn hàng, khách hàng, bản đồ Google Maps.
- `rose`: Cảnh báo hết hàng, hủy đơn, vi phạm giờ cấm tải.
- `default`: Số liệu tổng quát.

### 2.4 `PageFilterBar`
Khung thanh lọc bo tròn tinh gọn `p-2.5 rounded-xl border border-border/80 shadow-2xs bg-card`:
```tsx
<PageFilterBar>
  <div className="flex-1 min-w-[200px] relative">
    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
    <Input
      placeholder="Tìm theo mã đơn, khách hàng, số điện thoại..."
      value={searchQuery}
      onChange={(e) => setSearchQuery(e.target.value)}
      className="pl-8 h-8 text-xs bg-muted/40"
    />
  </div>
  <select
    value={selectedStatus}
    onChange={(e) => setSelectedStatus(e.target.value)}
    className="h-8 px-2.5 rounded-md border border-border bg-background text-xs font-medium"
  >
    <option value="all">Tất cả trạng thái</option>
    <option value="pending">Chờ xử lý</option>
    <option value="completed">Đã hoàn tất</option>
  </select>
</PageFilterBar>
```

---

## 3. Quy Chuẩn Bảng Dữ Liệu Dense Table

Tất cả bảng dữ liệu phải được bọc trong [DataTableWrapper](file:///Users/michelnguyen/Desktop/Native%20App%20Projects/cts-erp-app/frontend/src/components/layout/page/DataTableWrapper.tsx):

- **Header `<th>`**: `px-3 py-2 text-muted-foreground font-medium text-xs bg-muted/40 border-b`.
- **Body `<td>`**: `px-3 py-2 text-xs border-b border-border/40 hover:bg-muted/30 transition-colors`.
- **Cột Checkbox**: `w-9 text-center px-2 py-1.5`.
- **Cột Mã định danh**: font-mono `text-[11px] font-semibold text-primary`.
- **Cột Tiền tệ / Khối lượng**: `text-right font-mono font-bold text-xs`.
- **Cột Thao tác (Actions)**: `text-right whitespace-nowrap w-[70px] px-2 py-1.5`.

```tsx
<DataTableWrapper
  loading={isLoading}
  loadingMessage="Đang tải danh sách..."
  empty={items.length === 0}
  emptyTitle="Không tìm thấy bản ghi"
  emptyDescription="Thử thay đổi từ khóa hoặc điều kiện bộ lọc."
>
  <table className="w-full text-xs text-left">
    <thead className="bg-muted/40 border-b text-muted-foreground font-medium">
      <tr>
        <th className="w-9 text-center px-2 py-2">
          <input type="checkbox" ... />
        </th>
        <th className="px-3 py-2">Mã Đơn</th>
        <th className="px-3 py-2">Khách Hàng</th>
        <th className="px-3 py-2 text-right">Tổng Tiền</th>
        <th className="px-3 py-2 text-center">Trạng Thái</th>
        <th className="px-3 py-2 text-right w-[70px]">Thao Tác</th>
      </tr>
    </thead>
    <tbody className="divide-y divide-border/60">
      {/* Render dữ liệu */}
    </tbody>
  </table>
</DataTableWrapper>
```

---

## 4. Quy Chuẩn Nút Thao Tác Icon Kèm Hover Tooltip (`TableActionIconButton`)

### 4.1 Quy Tắc Bắt Buộc
- **KHÔNG ĐƯỢC** sử dụng nút văn bản chữ dài ("Xác nhận", "Xuất bến", "Bốc than", "Thao tác ▾") trực tiếp trong dòng bảng.
- **BẮT BUỘC** sử dụng [TableActionIconButton](file:///Users/michelnguyen/Desktop/Native%20App%20Projects/cts-erp-app/frontend/src/components/common/TableActionIconButton.tsx).
- Kích thước: Nút `h-7 w-7 p-0 rounded-md`, icon `h-3.5 w-3.5`.
- Tiết kiệm diện tích từ **~200px** xuống chỉ còn **~70px**, giải phóng không gian cho các cột dữ liệu khác.

### 4.2 Cú Pháp Sử Dụng
```tsx
import { TableActionIconButton } from '@/components/common/TableActionIconButton'
import { Check, Truck, MoreHorizontal, Trash2, Eye } from 'lucide-react'

<div className="flex items-center justify-end gap-1">
  {/* Nút hành động nhanh chính */}
  <TableActionIconButton
    icon={Check}
    label="Xác nhận đơn hàng"
    variant="blue"
    onClick={() => handleConfirm(item.id)}
  />

  <TableActionIconButton
    icon={Truck}
    label="Xuất bến giao than"
    variant="purple"
    onClick={() => handleDispatch(item.id)}
  />

  {/* Dropdown Menu mở rộng */}
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <TableActionIconButton
        icon={MoreHorizontal}
        label="Thao tác khác"
        variant="default"
      />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-48 text-xs">
      <DropdownMenuItem onClick={() => handleView(item.id)}>
        <Eye className="h-3.5 w-3.5 mr-2" /> Xem chi tiết
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => handleDelete(item.id)} className="text-destructive">
        <Trash2 className="h-3.5 w-3.5 mr-2" /> Xóa bản ghi
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</div>
```

---

## 5. Quy Chuẩn Thao Tác Hàng Loạt (`BulkActionsBar`)

Sử dụng hook `useTableSelection` kết hợp với thanh tác vụ nổi [BulkActionsBar](file:///Users/michelnguyen/Desktop/Native%20App%20Projects/cts-erp-app/frontend/src/components/common/BulkActionsBar.tsx):

```tsx
import { useTableSelection } from '@/hooks/useTableSelection'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'

const {
  selectedIds,
  isSelected,
  toggleSelect,
  toggleSelectAll,
  clearSelection,
  isAllSelected,
} = useTableSelection(items)

// Render trong Return:
<BulkActionsBar
  selectedCount={selectedIds.length}
  onClearSelection={clearSelection}
  actions={[
    {
      label: 'Xóa các mục đã chọn',
      icon: Trash2,
      variant: 'destructive',
      onClick: () => handleBulkDelete(selectedIds),
    },
  ]}
/>
```

---

## 6. Hệ Thống Mẫu Skeleton Loading (UI Skeletons Patterns)

Để loại bỏ hiện tượng giật layout (Layout Shift) khi đang tải dữ liệu từ Supabase API, sử dụng các Skeleton mẫu sau:

### 6.1 Skeleton Cho Thẻ Chỉ Số KPI (`PageStatsGridSkeleton`)
```tsx
export function PageStatsGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-${count} gap-2.5`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-3 rounded-xl border border-border/70 bg-card shadow-2xs flex items-center justify-between">
          <div className="space-y-2 flex-1">
            <div className="h-2.5 w-24 bg-muted/60 rounded animate-pulse" />
            <div className="h-5 w-16 bg-muted/80 rounded animate-pulse" />
            <div className="h-2 w-32 bg-muted/50 rounded animate-pulse" />
          </div>
          <div className="h-8 w-8 rounded-lg bg-muted/60 animate-pulse shrink-0" />
        </div>
      ))}
    </div>
  )
}
```

### 6.2 Skeleton Cho Bảng Dữ Liệu (`DataTableSkeleton`)
```tsx
export function DataTableSkeleton({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="rounded-xl border border-border/80 shadow-2xs overflow-hidden bg-card">
      <div className="h-9 bg-muted/40 border-b border-border/60 flex items-center px-3 gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-3 bg-muted/70 rounded animate-pulse flex-1" />
        ))}
      </div>
      <div className="divide-y divide-border/40">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="h-10 flex items-center px-3 gap-4">
            {Array.from({ length: cols }).map((_, c) => (
              <div key={c} className="h-3 bg-muted/50 rounded animate-pulse flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
```

---

## 7. Mã Nguồn Mẫu Hoàn Chỉnh Cho Trang Mới (Production-Ready Starter Template)

Dưới đây là khung mẫu chuẩn 100% để copy và triển khai nhanh một trang danh sách nghiệp vụ mới:

```tsx
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Search,
  Filter,
  Trash2,
  Edit2,
  MoreHorizontal,
  Eye,
  RefreshCw,
  Boxes,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react'
import {
  PageContainer,
  PageHeader,
  PageStatsGrid,
  PageStatCard,
  PageFilterBar,
  DataTableWrapper,
} from '@/components/layout/page'
import { TableActionIconButton } from '@/components/common/TableActionIconButton'
import { BulkActionsBar } from '@/components/common/BulkActionsBar'
import { useTableSelection } from '@/hooks/useTableSelection'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { toast } from '@/lib/toast'

interface ItemRecord {
  id: string
  code: string
  title: string
  status: 'pending' | 'active' | 'completed'
  quantity: number
  total_amount: number
}

export function StandardFeatureListPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<ItemRecord[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const {
    selectedIds,
    isSelected,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    isAllSelected,
  } = useTableSelection(items)

  const loadData = async () => {
    setLoading(true)
    try {
      // Fetch dữ liệu từ API
      setItems([])
    } catch (err) {
      toast.error('Không thể tải danh sách dữ liệu.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  return (
    <PageContainer>
      {/* 1. Header */}
      <PageHeader
        title="Tiêu Đề Tính Năng"
        subtitle="Mô tả chức năng vận hành ngắn gọn, súc tích"
        badge={
          <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-xs font-medium">
            Mặc định
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              className="h-8 text-xs gap-1.5 cursor-pointer shadow-2xs"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Làm mới
            </Button>
            <Button
              size="sm"
              onClick={() => {}}
              className="h-8 text-xs gap-1.5 font-semibold cursor-pointer shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm Mới
            </Button>
          </div>
        }
      />

      {/* 2. Micro-KPI Stats */}
      <PageStatsGrid columns={3}>
        <PageStatCard
          label="Tổng Số Lượng"
          value={items.length}
          unit="Bản ghi"
          subtitle="Cập nhật tự động"
          icon={Boxes}
          variant="primary"
        />
        <PageStatCard
          label="Đang Hoạt Động"
          value={items.filter((i) => i.status === 'active').length}
          unit="Mục"
          subtitle="Trạng thái khả dụng"
          icon={CheckCircle2}
          variant="emerald"
        />
        <PageStatCard
          label="Cần Xử Lý"
          value={items.filter((i) => i.status === 'pending').length}
          unit="Yêu cầu"
          subtitle="Chờ duyệt hoặc điều chuyển"
          icon={Clock}
          variant="amber"
        />
      </PageStatsGrid>

      {/* 3. Filter Bar */}
      <PageFilterBar>
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Tìm kiếm theo mã hoặc tiêu đề..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-xs bg-muted/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 px-2.5 rounded-md border border-border bg-background text-xs font-medium cursor-pointer"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="pending">Chờ xử lý</option>
        </select>
      </PageFilterBar>

      {/* 4. Dense Data Table */}
      <DataTableWrapper
        loading={loading}
        loadingMessage="Đang nạp dữ liệu..."
        empty={items.length === 0}
        emptyTitle="Chưa có bản ghi nào"
        emptyDescription="Thử tìm kiếm với từ khóa khác hoặc nhấn Thêm Mới để bắt đầu."
      >
        <table className="w-full text-xs text-left">
          <thead className="bg-muted/40 border-b text-muted-foreground font-medium">
            <tr>
              <th className="w-9 text-center px-2 py-2">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleSelectAll}
                  className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                />
              </th>
              <th className="px-3 py-2 w-28">Mã Bản Ghi</th>
              <th className="px-3 py-2 min-w-[200px]">Tiêu Đề</th>
              <th className="px-3 py-2 w-32 text-right">Số Lượng</th>
              <th className="px-3 py-2 w-32 text-right">Thành Tiền</th>
              <th className="px-3 py-2 w-28 text-center">Trạng Thái</th>
              <th className="px-3 py-2 w-[70px] text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                <td className="text-center px-2 py-2">
                  <input
                    type="checkbox"
                    checked={isSelected(item.id)}
                    onChange={() => toggleSelect(item.id)}
                    className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                  />
                </td>
                <td className="px-3 py-2 font-mono text-[11px] font-semibold text-primary">
                  {item.code}
                </td>
                <td className="px-3 py-2 font-medium text-foreground">
                  {item.title}
                </td>
                <td className="px-3 py-2 text-right font-mono">
                  {item.quantity.toLocaleString('vi-VN')}
                </td>
                <td className="px-3 py-2 text-right font-mono font-bold text-primary">
                  {item.total_amount.toLocaleString('vi-VN')} đ
                </td>
                <td className="px-3 py-2 text-center">
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-medium">
                    {item.status}
                  </Badge>
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <TableActionIconButton
                      icon={Edit2}
                      label="Chỉnh sửa bản ghi"
                      variant="primary"
                      onClick={() => {}}
                    />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <TableActionIconButton
                          icon={MoreHorizontal}
                          label="Thao tác khác"
                          variant="default"
                        />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44 text-xs">
                        <DropdownMenuItem onClick={() => {}} className="cursor-pointer gap-2">
                          <Eye className="h-3.5 w-3.5" /> Xem chi tiết
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => {}} className="cursor-pointer text-destructive gap-2">
                          <Trash2 className="h-3.5 w-3.5" /> Xóa bản ghi
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableWrapper>

      {/* 5. Bulk Actions Bar Nổi */}
      <BulkActionsBar
        selectedCount={selectedIds.length}
        onClearSelection={clearSelection}
        actions={[
          {
            label: 'Xóa các mục đã chọn',
            icon: Trash2,
            variant: 'destructive',
            onClick: () => {},
          },
        ]}
      />
    </PageContainer>
  )
}
```
