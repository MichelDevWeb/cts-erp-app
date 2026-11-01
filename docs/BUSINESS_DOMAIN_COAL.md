# Phân Tích Nghiệp Vụ Ngành Than & Chất Đốt (Business Domain Specification)
**Tenant Điển Hình: Tổng Đại Lý Phân Phối Than Củi - Than Đá - Than BBQ**

---

## 1. Giới thiệu Tổng quan

Tài liệu này chuẩn hóa quy trình vận hành thực tế của một doanh nghiệp hoặc tổng đại lý kinh doanh than và chất đốt tại Việt Nam để làm chuẩn mực nghiệp vụ cho hệ thống **CTS ERP**.

Mô hình kinh doanh bao gồm 3 mảng hoạt động chính:
1. **Phân phối than sinh hoạt & nướng BBQ**: Phục vụ các chuỗi nhà hàng lẩu nướng (King BBQ, Sumo, Gogi...), quán nướng vỉa hè, quán ăn gia đình, lò bánh mì, lò quay heo/vịt.
2. **Cung ứng than đá công nghiệp**: Phục vụ các nhà máy dệt nhuộm, xưởng sấy nông sản (lúa gạo, chè, cà phê), lò hơi (boiler), cơ sở sản xuất gạch gốm sứ.
3. **Kinh doanh bếp & phụ kiện chất đốt**: Bếp nướng than hoa inox/gang, vỉ nướng, cồn thạch mồi lửa, kẹp than, quạt khò than.

---

## 2. Phân Loại Danh Mục & Quy Cách Sản Phẩm (Product Catalog)

```mermaid
graph TD
    Root[Danh mục Than & Năng lượng đốt] --> C1[1. Than củi tự nhiên]
    Root --> C2[2. Than nướng sạch BBQ]
    Root --> C3[3. Than đá công nghiệp]
    Root --> C4[4. Than sinh hoạt dân dụng]
    Root --> C5[5. Bếp nướng & Phụ kiện]

    C1 --> C1_1[Than củi đước Bến Tre / Cà Mau]
    C1 --> C1_2[Than củi cà phê Tây Nguyên]
    C1 --> C1_3[Than củi bạch đàn / nhãn]

    C2 --> C2_1[Than mùn cưa ép Binchotan công nghệ Nhật]
    C2 --> C2_2[Than ép gáo dừa không khói]

    C3 --> C3_1[Than đá cục 3, 4, 5 Quảng Ninh]
    C3 --> C3_2[Than cám 4a, 5a nồi hơi]
    C3 --> C3_3[Than antraxit lọc nước]

    C4 --> C4_1[Than tổ ong sạch ít khói]
    C4 --> C4_2[Viên nén gỗ mùn cưa Pellet]

    C5 --> C5_1[Bếp nướng than hoa không khói]
    C5 --> C5_2[Cồn thạch, cồn khô mồi lửa]
    C5 --> C5_3[Vỉ nướng inox, kẹp gắp than]
```

### 2.1 Quy chuẩn thông tin từng Sản phẩm (Product Attributes)
Mỗi mặt hàng trong kho than cần các thuộc tính bắt buộc sau:
- **Mã sản phẩm (SKU)**: Chuẩn hóa theo tiền tố danh mục (VD: `TC-DUOC-25`, `TMC-BIN-10`, `TD-CUC3-TAN`, `BEP-BBQ-01`).
- **Tên sản phẩm**: Đầy đủ quy cách và tên thương mại.
- **Loại sản phẩm (Category)**: Liên kết với bảng danh mục sản phẩm.
- **Đơn vị tính (UOM - Unit of Measure)**: 
  - `kg`: Bán lẻ theo cân ký.
  - `bao_10kg`, `bao_25kg`, `bao_30kg`: Đóng bao bì tiêu chuẩn cho nhà hàng BBQ.
  - `thung_10kg`: Than ép xuất khẩu đóng thùng carton.
  - `tan`: Đơn vị cho than đá lò hơi, tính theo tấn (1 tấn = 1,000 kg).
  - `vien`: Than tổ ong sạch, viên nén.
  - `cai`, `hop`: Dành cho bếp nướng, cồn thạch.
- **Khối lượng quy đổi tương đương & Đơn vị Trọng lượng (Weight & Conversion Unit)**:
  - Cung cấp cơ chế chọn linh hoạt giữa **kg** và **Tấn** (`1 Tấn = 1.000 kg`) trên giao diện người dùng kèm tính năng hiển thị quy đổi trực tiếp (ví dụ: `1,5 Tấn ≈ 1.500 kg` hoặc `500 kg ≈ 0,5 Tấn`).
  - Hệ thống tự động nhận diện mặt hàng bán theo Tấn để mặc định chọn đơn vị Tấn khi nhập liệu.
  - CSDL lưu trữ thống nhất theo `weight_kg` chuẩn làm cơ sở tính toán tải trọng phương tiện vận chuyển và tải trọng bốc dỡ kho bãi.
- **Quy chuẩn Định dạng Tiền tệ (Currency Standard)**:
  - Toàn bộ các trường nhập liệu số tiền (giá bán lẻ, giá bán sỉ, giá vốn) sử dụng component tiền tệ tự động định dạng dấu chấm phân cách hàng nghìn (`1.000.000 đ`) theo đúng thói quen kế toán tại Việt Nam.
- **Số lượng tồn kho (Stock Quantity)** & **Ngưỡng tồn kho tối thiểu (Min Stock Level)**: Tự động báo động khi bãi than sắp cạn hàng.
- **Nguồn gốc / Xuất xứ (Origin)**: Ghi rõ lò than hoặc mỏ than (VD: *Xã Tam Giang, Năm Căn, Cà Mau*; *Mỏ than Cọc Sáu - Cẩm Phả, Quảng Ninh*; *Khu công nghiệp Chơn Thành, Bình Phước*).
- **Đặc tính kỹ thuật (Specifications)**:
  - Nhiệt lượng (Calorific value): ví dụ `7,000 - 7,500 kcal/kg`.
  - Hàm lượng tro (Ash content): ví dụ `< 3%`.
  - Độ ẩm (Moisture): ví dụ `< 5%`.
  - Thời gian cháy: ví dụ `3.5 - 4 giờ`.
  - Đặc tính: Không khói, không nổ tia lửa, không mùi lưu huỳnh.
- **Hình ảnh sản phẩm**: Tối thiểu 1 ảnh bìa và thư viện ảnh chụp thực tế viên than, mặt cắt than, bao bì.
- **Giá bán & Giá vốn**: Giá niêm yết bán lẻ, giá sỉ theo số lượng, giá vốn nhập kho.

---

## 3. Khách Hàng Tiêu Thụ & Đặc Thù Giao Hàng (Customer Profiles)

### 3.1 Phân nhóm Khách hàng
1. **Chuỗi nhà hàng nướng BBQ & Quán nướng vỉa hè (`bbq_restaurant`, `street_food`)**:
   - Sử dụng: Than ép mùn cưa, than gáo dừa, cồn thạch.
   - Chu kỳ nhập: 2 - 3 ngày/lần, mỗi lần 5 - 20 bao hoặc 10 - 30 thùng.
   - Đặc thù: Cần giao trước 15:00 hàng ngày (trước giờ mở bán cao điểm buổi tối).
2. **Cơ sở chế biến ẩm thực / Lò quay / Lò bánh mì (`food_producer`)**:
   - Sử dụng: Than củi đước, than nhãn để tạo mùi thơm tự nhiên cho thịt quay.
   - Chu kỳ nhập: 1 tuần/lần, 20 - 50 bao.
3. **Đại lý than & cửa hàng tạp hóa cấp 2 (`wholesale_dealer`)**:
   - Nhập tổng hợp các loại than sinh hoạt, than tổ ong, than củi.
   - Thanh toán: Gối đầu theo công nợ (hạn mức tín dụng ví dụ 20 - 50 triệu đồng).
4. **Nhà máy công nghiệp / Lò sấy (`factory`)**:
   - Sử dụng: Than đá antraxit, than cám 4a, viên nén mùn cưa.
   - Khối lượng: 5 - 50 tấn/lần giao bằng xe tải ben hoặc xe đầu kéo.
   - Bắt buộc: Cần **Hóa đơn điện tử VAT** kèm chứng chỉ nguồn gốc than TKV / Đông Bắc.

### 3.2 Thông tin định vị & Nhận diện mặt bằng
- **Địa chỉ chi tiết** kèm **Link Google Maps trực tiếp**: Giúp tài xế bấm mở Google Maps dẫn đường ngay trên điện thoại.
- **Tọa độ GPS (Latitude / Longitude)**: Lưu tọa độ để hiển thị vị trí trên bản đồ lộ trình vận chuyển của ERP.
- **Hình ảnh mặt bằng / Biển hiệu quán**: Giúp tài xế xe tải dễ dàng nhận diện từ xa, tránh giao nhầm cửa hàng trên cùng tuyến phố.
- **Ghi chú giao than đặc thù (`delivery_notes`)**:
  - Hẻm xe ba gác vào được không, cấm tải xe mấy tấn.
  - Vị trí hạ than (VD: *"Hạ than vào kho sau bếp, đi lối cửa ngách, không đi qua sảnh ăn chính"*).
  - Khung giờ nhận hàng được phép.

---

## 4. Quy Trình Vận Hành Bán Hàng & Logistics (End-to-End Workflow)

```mermaid
sequenceDiagram
    autonumber
    actor Khach as Khách hàng / Quán nướng
    actor NVKD as Nhân viên Bán hàng / Admin
    actor Kho as Thủ kho / Bốc xếp
    actor TaiXe as Tài xế giao than
    actor KeToan as Kế toán

    Khach->>NVKD: Đặt hàng (gọi điện/Zalo: 20 bao than mùn cưa, 2 can cồn)
    NVKD->>NVKD: Tạo Đơn hàng (Orders) trên CTS ERP
    Note over NVKD: Hệ thống tự tính: 20 x 10kg = 200kg.<br/>Gợi ý: Phương tiện Xe ba gác.
    NVKD->>Khach: Gửi xác nhận đơn & link theo dõi vận chuyển

    par Bốc hàng & Vận chuyển
        NVKD->>Kho: Lập Phiếu Vận chuyển (Shipment)
        Kho->>Kho: Bốc than lên xe & Cân tải trọng
        Kho->>TaiXe: Giao hàng cho tài xế (Cập nhật: Đang giao hàng)
        TaiXe->>Khach: Vận chuyển theo định vị Google Maps
        TaiXe->>Khach: Hạ than, chụp ảnh nghiệm thu & ký nhận
        TaiXe->>NVKD: Cập nhật trạng thái: Đã giao hàng thành công
    and Xuất Hóa đơn
        NVKD->>KeToan: Chuyển đơn sang trạng thái Hoá đơn (Invoices)
        KeToan->>KeToan: Kiểm tra thông tin thuế VAT
        KeToan->>KeToan: Nhấn "Phát hành Hóa đơn điện tử" (MISA / Viettel / VNPT)
        Note over KeToan: CQT cấp mã tra cứu & trả về file PDF/XML hóa đơn
        KeToan->>Khach: Gửi link tra cứu HDĐT
    end
```

### 4.1 Quy chuẩn Thiết kế UI/UX Chuẩn ERP Hiện Đại (Design System & UX Standards)
1. **Kiến trúc Thao tác Modal/Dialog cho Thêm & Sửa dữ liệu**:
   - Mọi thao tác Tạo mới (`Create`) và Chỉnh sửa (`Edit`) đối với các thực thể chính (Sản phẩm, Danh mục, Khách hàng, Đơn hàng, Hóa đơn) đều được thực hiện qua **Modal/Dialog full-screen/wide** ngay trên trang danh sách, không chuyển hướng trang sang URL riêng (`/orders/create` đã được gỡ bỏ).
   - Chỉ các màn hình xem chi tiết đa chiều phức tạp (như `OrderDetailPage.tsx`) mới sử dụng điều hướng URL riêng.
2. **Bộ lọc Dropdown đồng bộ kế bên Ô tìm kiếm**:
   - Tất cả các trang danh sách (Sản phẩm, Khách hàng, Đơn hàng, Vận chuyển, Hóa đơn, Bản đồ giao hàng) sử dụng thanh tìm kiếm kết hợp Dropdown `<select>` chuẩn chiều cao `h-9` (36px) để lọc nhanh theo Danh mục hoặc Trạng thái mà không gây vỡ bố cục hay lệch dòng.
3. **Quy trình Lập Hóa Đơn Điện Tử 3 Bước (3-Step E-Invoice Wizard)**:
   - Bước 1: Xác nhận thông tin Khách hàng, Mã số thuế doanh nghiệp & Email nhận hóa đơn.
   - Bước 2: Chọn Đơn hàng liên kết, kiểm tra chi tiết các dòng hàng than và thiết lập Thuế suất VAT (8% hoặc 10%).
   - Bước 3: Xem trước bản tính toán thành tiền và lựa chọn nhà cung cấp hóa đơn điện tử (MISA / Viettel / VNPT / Sandbox) để ký số phát hành.

---

## 5. Các Tính Năng Nâng Cao Đề Xuất Cho Doanh Nghiệp Than

1. **Quản lý Cân xe & Hao hụt tỷ lệ độ ẩm (Moisture & Weight Tolerance)**:
   - Than đá và than củi có đặc tính dễ tăng/giảm trọng lượng theo thời tiết (trời mưa than ngậm nước nặng hơn, trời nắng khô thì nhẹ hơn).
   - Hệ thống hỗ trợ nhập Khối lượng lúc cân xuất kho vs Khối lượng bàn giao thực tế tại bãi của khách hàng.
2. **Cảnh báo Lịch nhập hàng định kỳ cho Quán BBQ**:
   - Dựa trên mức tiêu thụ trung bình của quán (ví dụ 10 bao/3 ngày), hệ thống tự động nhắc nhở nhân viên bán hàng gọi điện chăm sóc khách hàng trước khi quán hết than.
3. **Quản lý Vỏ bao & Thu hồi bao bì**:
   - Nhiều đại lý dùng bao đay hoặc bao dệt PP loại tốt có tiền cược vỏ bao (ví dụ cược 5,000đ/vỏ bao). Hỗ trợ theo dõi số lượng vỏ bao giao đi và thu hồi về.
4. **Link tra cứu tiến độ công khai cho Khách hàng (Public Tracking Link)**:
   - Khách hàng không cần đăng nhập ERP vẫn có thể mở link `https://erp.cts.vn/track/:code` trên điện thoại để xem xe chở than đang đi tới đâu (như theo dõi đơn Shopee/Grab).
