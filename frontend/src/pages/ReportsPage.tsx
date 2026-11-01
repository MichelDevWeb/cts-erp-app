import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  BarChart3,
  TrendingUp,
  Truck,
  Users,
  Download,
  Scale,
  DollarSign,
  PieChart,
  Loader2,
  Inbox,
} from 'lucide-react'
import {
  PageContainer,
  PageHeader,
  PageStatsGrid,
  PageStatCard,
} from '@/components/layout/page'
import {
  getDashboardReportData,
  type DashboardReportData,
} from '@/api/reports'
import { useToast } from '@/hooks/useToast'

export function ReportsPage() {
  const { toast } = useToast()
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'quarter'>('month')
  const [loading, setLoading] = useState(true)
  const [reportData, setReportData] = useState<DashboardReportData>({
    metrics: { revenue: 0, tonnage: 0, shipments: 0, activeCustomers: 0 },
    coalCategoriesBreakdown: [],
    topCustomers: [],
  })

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true)
      const res = await getDashboardReportData(timeRange)
      setReportData(res)
    } catch (err: unknown) {
      console.error('Failed to load report data:', err)
      toast.error('Không thể tải dữ liệu báo cáo thời gian thực.')
    } finally {
      setLoading(false)
    }
  }, [timeRange, toast])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const handleExportCSV = () => {
    try {
      const rows: string[] = []
      rows.push(['BÁO CÁO PHÂN TÍCH DOANH THU & SẢN LƯỢNG THAN - CTS ERP'].join(','))
      rows.push([`Kỳ báo cáo: ${timeRange === 'week' ? 'Tuần này' : timeRange === 'quarter' ? 'Quý này' : 'Tháng này'}`].join(','))
      rows.push('')
      rows.push(['CHỈ SỐ TỔNG HỢP', 'GIÁ TRỊ', 'ĐƠN VỊ'].join(','))
      rows.push(['Tổng doanh thu xuất bán', String(reportData.metrics.revenue), 'VNĐ'].join(','))
      rows.push(['Tổng sản lượng xuất kho', String(reportData.metrics.tonnage), 'Tấn'].join(','))
      rows.push(['Tổng chuyến xe hoàn tất', String(reportData.metrics.shipments), 'Chuyến'].join(','))
      rows.push(['Tổng khách hàng phát sinh đơn', String(reportData.metrics.activeCustomers), 'Đối tác'].join(','))
      rows.push('')
      rows.push(['CƠ CẤU CHỦNG LOẠI THAN', 'TỶ TRỌNG (%)', 'SẢN LƯỢNG'].join(','))
      reportData.coalCategoriesBreakdown.forEach((c) => {
        rows.push([`"${c.name}"`, `${c.share}%`, `"${c.tonnage}"`].join(','))
      })
      rows.push('')
      rows.push(['TOP KHÁCH HÀNG TIÊU THỤ LỚN', 'MÔ HÌNH', 'SẢN LƯỢNG', 'DOANH THU'].join(','))
      reportData.topCustomers.forEach((c) => {
        rows.push([`"${c.name}"`, `"${c.type}"`, `"${c.volume}"`, `"${c.revenue}"`].join(','))
      })

      const csvContent = '\uFEFF' + rows.join('\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `CTS-ERP-Bao-Cao-${timeRange}-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('Đã xuất file báo cáo CSV thành công!')
    } catch (err) {
      toast.error('Lỗi khi xuất file báo cáo.')
    }
  }

  const { metrics, coalCategoriesBreakdown, topCustomers } = reportData

  return (
    <PageContainer>
      {/* Header */}
      <PageHeader
        title="Báo Cáo & Thống Kê Sản Lượng Than"
        badge={
          <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-[11px] py-0 font-medium">
            <BarChart3 className="h-3 w-3 mr-1 text-primary" /> Phân Tích ERP
          </Badge>
        }
        description="Tổng hợp dữ liệu doanh thu, sản lượng xuất bãi trữ và mức độ tiêu thụ của các quán nướng đối tác."
        actions={
          <div className="flex items-center gap-2">
            {/* Filter buttons */}
            <div className="inline-flex rounded-lg border bg-muted p-0.5 text-xs">
              <button
                onClick={() => setTimeRange('week')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  timeRange === 'week' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Tuần này
              </button>
              <button
                onClick={() => setTimeRange('month')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  timeRange === 'month' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Tháng này
              </button>
              <button
                onClick={() => setTimeRange('quarter')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  timeRange === 'quarter' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Quý này
              </button>
            </div>

            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleExportCSV}
              className="gap-1.5 h-8 text-xs px-2.5 cursor-pointer shadow-2xs hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV/Excel</span>
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-xs">Đang truy vấn số liệu phân tích thời gian thực...</p>
        </div>
      ) : (
        <>
          {/* 4 KPI Cards (Dense Standard) */}
          <PageStatsGrid columns={4}>
            <PageStatCard
              label="Doanh Thu Xuất Bán"
              value={metrics.revenue.toLocaleString('vi-VN')}
              unit="đ"
              subtext="Phát sinh trong kỳ"
              valueClassName="text-foreground"
              icon={<DollarSign className="h-4 w-4" />}
              iconClassName="bg-emerald-500/10 text-emerald-600"
            />

            <PageStatCard
              label="Sản Lượng Than Xuất Kho"
              value={metrics.tonnage}
              unit="tấn"
              subtext={`≈ ${(metrics.tonnage * 100).toLocaleString('vi-VN')} bao chuẩn`}
              valueClassName="text-amber-600 dark:text-amber-400"
              icon={<Scale className="h-4 w-4" />}
              iconClassName="bg-amber-500/10 text-amber-600"
            />

            <PageStatCard
              label="Chuyến Xe Đã Giao"
              value={metrics.shipments}
              unit="chuyến"
              subtext="Giao than thành công"
              valueClassName="text-blue-600 dark:text-blue-400"
              icon={<Truck className="h-4 w-4" />}
              iconClassName="bg-blue-500/10 text-blue-600"
            />

            <PageStatCard
              label="Quán BBQ & Đại Lý Đang Mua"
              value={metrics.activeCustomers}
              unit="đối tác"
              subtext="Có phát sinh đơn hàng"
              valueClassName="text-purple-600 dark:text-purple-400"
              icon={<Users className="h-4 w-4" />}
              iconClassName="bg-purple-500/10 text-purple-600"
            />
          </PageStatsGrid>

          {/* Main Analysis Grid */}
          <div className="grid lg:grid-cols-2 gap-3.5">
            {/* Category Share */}
            <Card className="border-border/80 shadow-2xs">
              <CardHeader className="p-3.5 pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-primary" />
                  Cơ Cấu Sản Lượng Theo Loại Than
                </CardTitle>
                <CardDescription className="text-xs">
                  Tỷ trọng tiêu thụ giữa các dòng than nướng BBQ và than công nghiệp
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0 space-y-3">
                {coalCategoriesBreakdown.length === 0 ? (
                  <div className="py-8 flex flex-col items-center justify-center text-center text-muted-foreground gap-1.5">
                    <Inbox className="h-7 w-7 text-muted-foreground/60" />
                    <p className="text-xs">Chưa có dữ liệu sản lượng trong kỳ đã chọn.</p>
                  </div>
                ) : (
                  <>
                    {/* Visual stacked bar */}
                    <div className="h-3 w-full rounded-full overflow-hidden flex bg-muted">
                      {coalCategoriesBreakdown.map((cat, idx) => (
                        <div
                          key={idx}
                          className={`${cat.color} h-full transition-all`}
                          style={{ width: `${cat.share}%` }}
                          title={`${cat.name}: ${cat.share}%`}
                        />
                      ))}
                    </div>

                    {/* List with percentages */}
                    <div className="space-y-2 pt-1">
                      {coalCategoriesBreakdown.map((cat, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-2.5 h-2.5 rounded-full ${cat.color} shrink-0`} />
                            <span className="font-medium text-foreground truncate">{cat.name}</span>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="text-[11px] text-muted-foreground font-mono">{cat.tonnage}</span>
                            <Badge variant="outline" className="font-semibold text-[10px] min-w-[40px] text-center py-0 px-1">
                              {cat.share}%
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Top Consuming Customers */}
            <Card className="border-border/80 shadow-2xs">
              <CardHeader className="p-3.5 pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Top Quán Nướng & Đại Lý Tiêu Thụ Lớn
                </CardTitle>
                <CardDescription className="text-xs">
                  Danh sách các đối tác mua sỉ than lớn nhất trong kỳ
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3.5 pt-0">
                {topCustomers.length === 0 ? (
                  <div className="py-8 flex flex-col items-center justify-center text-center text-muted-foreground gap-1.5">
                    <Inbox className="h-7 w-7 text-muted-foreground/60" />
                    <p className="text-xs">Chưa có giao dịch khách hàng trong kỳ đã chọn.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/60 rounded-lg border border-border/80 overflow-hidden">
                    {topCustomers.map((cust, idx) => (
                      <div key={idx} className="p-2.5 bg-card flex items-center justify-between gap-3 text-xs">
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-semibold text-foreground truncate">{cust.name}</p>
                          <Badge variant="secondary" className="text-[10px] font-normal py-0 px-1.5">
                            {cust.type}
                          </Badge>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-bold text-xs text-primary">{cust.volume}</p>
                          <p className="text-[11px] text-muted-foreground">{cust.revenue}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </PageContainer>
  )
}
