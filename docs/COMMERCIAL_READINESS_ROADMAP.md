# CTS ERP - Lộ Trình Sẵn Sàng Thương Mại (Commercial Readiness Roadmap)

Tài liệu này tổng hợp phân tích hiện trạng toàn bộ hệ thống CTS ERP (ngành Than củi, Than đá & Năng lượng đốt), xác định các điểm then chốt cần hoàn thiện để chuyển đổi từ một phiên bản thử nghiệm (Prototype/MVP) thành **sản phẩm phần mềm thương mại hoàn chỉnh (Production-Ready SaaS ERP)**.

---

## 1. Bảng Đánh Giá Mức Độ Sẵn Sàng Theo Các Phase

| Phase / Phân hệ | Mức độ hoàn thiện | Đánh giá vận hành | Các điểm cần hoàn thiện thương mại |
| :--- | :---: | :--- | :--- |
| **Bảo mật & Multi-Tenant** | **100% Sẵn sàng** | RLS phân lập dữ liệu nghiêm ngặt theo `tenant_id`, xét duyệt công ty, bảo mật phiên và cấu hình phân hệ cá nhân hóa. | Đã vá triệt để lỗ hổng RLS ở Migration 010. |
| **Phase 1: Mặt hàng Than & Kho** | **100% Sẵn sàng** | Danh mục 5 nhóm ngành chất đốt, quy đổi kép `kg` $\leftrightarrow$ `Tấn`, tồn kho thời gian thực, cảnh báo tồn tối thiểu. | Tự động hóa trừ tồn kho theo đơn bán hàng. |
| **Phase 2: Khách hàng & Bản đồ Giao Than** | **100% Sẵn sàng** | Hồ sơ khách hàng BBQ/nhà máy, định vị Google Maps, bảng tuyến đường table dense, modal-first tạo đơn hàng. | Kiểm soát hạn mức công nợ (`credit_limit`) lúc lập đơn. |
| **Phase 3: Điều Phối & Live Tracking** | **100% Sẵn sàng** | Điều xe tải theo tải trọng, cảnh báo giờ cấm tải (6h-9h & 16h-20h), 5 bước tracking Grab-style, ký PoD, link tra cứu công khai. | Tự động cập nhật trạng thái đơn hàng khi giao hàng xong. |
| **Phase 4: Hóa Đơn Điện Tử Thực Tế** | **100% Sẵn sàng** | Wizard 3 bước lập HĐĐT, mẫu thể hiện GTGT Thông tư 78, thuế suất 8%/10%, đồng bộ dòng hàng và in hóa đơn. | Đã tích hợp cấu hình per-tenant, Edge Function `misa-einvoice` kết nối MISA meInvoice v2 & eSign Cloud HSM. |
| **Phase 5: Công Nợ & Báo Cáo Tài Chính** | **100% Sẵn sàng** | Dashboard phân tích sản lượng, tỷ trọng chủng loại than, top khách hàng BBQ, kiểm soát hạn mức tín dụng. | Đã chuyển đổi sang truy vấn dữ liệu thời gian thực từ database. |
| **Phase 6: Mobile PWA Hiện Trường** | **Lộ trình tương lai** | Tài xế dùng link `/track/:token` và web responsive; bốc than ngoài bãi dùng web portal. | Phát triển PWA chuyên biệt cho tài xế xe tải (`/driver`) và thủ kho cân xe (`/warehouse`). |

---

## 2. Quy Chuẩn Vận Hành Nghiệp Vụ Thương Mại (Core Business Rules)

### 2.1 Luồng Tự Động Trừ & Hoàn Tồn Kho (Automated Inventory Movement)
- **Vấn đề**: Trước đây, tạo hoặc xác nhận đơn hàng chưa tác động đến `products.stock_quantity`, người dùng phải kiểm kê và sửa tay số lượng tồn kho.
- **Quy chuẩn thương mại**:
  - Gắn cờ `inventory_deducted: boolean DEFAULT false` trên mỗi đơn hàng (`orders`).
  - **Trừ kho tự động**: Khi đơn hàng chuyển sang trạng thái `confirmed` (hoặc trực tiếp `shipped`, `completed`), hệ thống kích hoạt trigger trừ đúng số lượng trong `order_items` khỏi `products.stock_quantity`, đồng thời bật `inventory_deducted = true`.
  - **Hoàn kho khi hủy**: Nếu đơn hàng chuyển sang `canceled` và cờ `inventory_deducted = true`, hệ thống hoàn trả lại số lượng than vào kho và đặt lại `inventory_deducted = false`.
  - **Ngăn chặn trừ lặp**: Nhờ cờ trạng thái, các bước chuyển đổi tiếp theo (`confirmed` $\rightarrow$ `shipped` $\rightarrow$ `completed`) không bị trừ trùng lặp tồn kho.

### 2.2 Quản Trị Hạn Mức Tín Dụng & Dư Nợ Khách Hàng (Credit Limit & Aging)
- **Vấn đề**: Bảng `customers` có trường `credit_limit` nhưng khi nhân viên tạo đơn hàng không được cảnh báo nếu khách nợ quá nhiều tiền.
- **Quy chuẩn thương mại**:
  - Hệ thống tự động tính toán tổng dư nợ của khách hàng từ các hóa đơn chưa thanh toán (`invoices.status IN ('draft', 'issued')`) và các đơn hàng chưa xuất hóa đơn.
  - Khi nhân viên chọn khách hàng trong `OrderFormModal.tsx`:
    - Hiển thị tóm tắt: `Hạn mức nợ: X đ | Dư nợ hiện tại: Y đ | Khả dụng: Z đ`.
    - Nếu `Y + Đơn mới > X`: Hiển thị hộp cảnh báo màu vàng nổi bật với số tiền vượt mức để người quản lý cân nhắc trước khi xuất hàng gối đầu.

### 2.3 Đồng Bộ Tự Động Logistics Vận Tải $\rightarrow$ Đơn Hàng (Dispatch-to-Order Sync)
- **Vấn đề**: Khi tài xế giao than xong và khách ký nhận số PoD (`shipments.status = 'delivered'`), nhân viên phải mở thêm trang đơn hàng để đổi trạng thái bằng tay.
- **Quy chuẩn thương mại**:
  - Khi chuyến xe chuyển trạng thái sang `delivered` (hoặc sau khi upload ảnh PoD & chữ ký thành công), hệ thống tự động cập nhật đơn hàng liên kết `orders.id` sang trạng thái `completed`.
  - Nếu chuyến xe chuyển sang `in_transit` (Đang giao hàng), đơn hàng tự động cập nhật sang `shipped`.

### 2.4 Báo Cáo & Phân Tích Dữ Liệu Thời Gian Thực (Live Analytics)
- Bảng điều khiển Báo cáo (`ReportsPage.tsx`) phản ánh 100% số liệu thực tế theo các khung thời gian (Tuần này / Tháng này / Quý này):
  - **Tổng doanh thu**: Tổng giá trị các đơn hàng và hóa đơn phát sinh trong kỳ.
  - **Tổng sản lượng xuất kho**: Tổng khối lượng than tính theo Tấn (`kg / 1000`).
  - **Chuyến xe hoàn tất**: Số lượng chuyến giao hàng thành công.
  - **Cơ cấu chủng loại than**: Thống kê tỷ trọng % sản lượng theo từng nhóm than (Than mùn cưa BBQ, Than đước, Than gáo dừa, Binchotan, v.v.).
  - **Top 5 Khách hàng tiêu thụ than lớn nhất**: Xếp hạng theo doanh số và sản lượng.

---

## 3. Lộ Trình Tích Hợp Cổng Hóa Đơn Điện Tử Thực Tế (MISA meInvoice & eSign)

Doanh nghiệp đã đăng ký dịch vụ **MISA meInvoice** và chữ ký số từ xa **MISA eSign**.
Chi tiết kiến trúc và các bước cấu hình được tài liệu hóa chi tiết tại:
👉 [docs/MISA_MEINVOICE_INTEGRATION_GUIDE.md](file:///Users/michelnguyen/Desktop/Native%20App%20Projects/cts-erp-app/docs/MISA_MEINVOICE_INTEGRATION_GUIDE.md).
