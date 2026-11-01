# Đặc Tả Giao Diện & Luồng Vận Chuyển Trực Quan (Live Shipment Tracking Spec)
**Thiết kế Giao diện Tiến độ Vận chuyển Phong cách Grab / Shopee cho Xe Chở Than**

---

## 1. Mục Tiêu Trải Nghiệm Người Dùng (UI/UX Vision)

Trong vận chuyển than (đặc biệt là giao than cho quán nướng BBQ, lò quay, nhà máy):
- Chủ quán và đầu bếp luôn cần biết: **"Xe than đang tới đâu rồi? Khi nào than tới để kịp nhóm lò trước giờ cao điểm?"**.
- Tài xế cần biết: **"Địa chỉ chính xác trên Google Maps ở đâu? Hẻm có vừa xe tải không? Vị trí hạ than ở cửa nào?"**.
- Chủ đại lý than cần biết: **"Tài xế đã hạ than chưa? Có phiếu cân và chữ ký xác nhận của quán ăn không?"**.

Giao diện vận chuyển của CTS ERP mô phỏng trải nghiệm theo dõi đơn hàng của **Grab / Shopee**, bao gồm:
1. **Thanh Tiến Trình Trực Quan (Visual Timeline Stepper)** với mốc thời gian chi tiết.
2. **Khung Thông Tin Phương Tiện & Tài Xế** (Tên, SĐT gọi ngay, biển số xe, loại xe ba gác/xe tải).
3. **Bản Đồ Lộ Trình (Interactive Map View)** với định vị kho bãi và quán ăn.
4. **Trang Tra Cứu Công Khai (Public Live Tracking Portal)** gửi link qua Zalo/SMS cho khách hàng theo dõi.
5. **Biên Bản Nghiệm Thu (Proof of Delivery)**: Ảnh chụp bãi than sau khi hạ và chữ ký người nhận.

---

## 2. Các Trạng Thái Vận Chuyển (Shipment Milestones)

```mermaid
stateDiagram-v2
    [*] --> Pending: 1. Đã lên lịch điều xe
    Pending --> Preparing: 2. Đang bốc dỡ than tại bãi kho
    Preparing --> InTransit: 3. Tài xế bắt đầu lăn bánh
    InTransit --> Arrived: 4. Xe đã tới quán ăn / nhà máy
    Arrived --> Delivered: 5. Hạ than xong, chụp ảnh & ký nhận
    InTransit --> Failed: Sự cố giao hàng (xe hỏng / quán đóng cửa)
    Failed --> Pending: Xếp lịch giao lại
    Delivered --> [*]
```

### Chi tiết 5 mốc hiển thị (Milestones Display):
1. 📝 **Đã Lên Lịch Giao Than (`order_placed`)**:
   - Ghi nhận đơn hàng, khối lượng than (VD: 25 bao = 250 kg).
   - Chỉ định phương tiện: Xe ba gác biển số `59L2-345.67`.
2. 🚜 **Đang Bốc Than Lên Xe Tại Bãi Kho (`loading_at_warehouse`)**:
   - Thủ kho cân xe và ghi nhận thời gian xe rời kho.
   - Hiển thị thông báo: *"Than đã được bốc lên xe, sẵn sàng di chuyển"*.
3. 🚚 **Đang Trên Đường Giao Hàng (`in_transit`)**:
   - Tài xế đang lái xe đến địa chỉ khách hàng.
   - Hiển thị ước tính thời gian đến (ETA): *"Dự kiến đến trong 25 phút"*.
   - Khách hàng bấm **Gọi điện tài xế** hoặc **Mở bản đồ lộ trình**.
4. 📍 **Đã Đến Điểm Giao Hàng (`arrived`)**:
   - Xe than đã đậu trước cửa quán ăn/cơ sở kinh doanh.
   - Chuẩn bị hạ than vào kho bếp.
5. ✅ **Giao Hàng Thành Công (`delivered`)**:
   - Hiển thị ảnh chụp đống than sau khi xếp gọn trong kho.
   - Chữ ký xác nhận của quản lý quán nướng.
   - Hoàn tất dòng thời gian.

---

## 3. Kiến Trúc Giao Diện Người Dùng (Component Architecture)

```
frontend/src/
  ├── components/shipments/
  │   ├── ShipmentStatusBadge.tsx       # Huy hiệu trạng thái nhiều màu
  │   ├── ShipmentTimelineStepper.tsx   # Cột mốc thời gian Grab/Shopee
  │   ├── DriverInfoCard.tsx            # Thẻ tài xế, SĐT, biển số xe
  │   ├── DeliveryMapRoute.tsx          # Bản đồ định vị Google Maps / Leaflet
  │   ├── ProofOfDeliveryViewer.tsx     # Xem ảnh chụp bãi than & chữ ký
  │   └── ShareTrackingModal.tsx        # Hộp thoại sao chép link Zalo/SMS
  └── pages/
      ├── ShipmentsPage.tsx             # Danh sách chuyến giao than
      ├── ShipmentDetailPage.tsx       # Chi tiết theo dõi nội bộ ERP
      └── PublicTrackingPage.tsx        # Trang tra cứu không cần đăng nhập (/track/:token)
```

---

## 4. Tích Hợp Google Maps & Chỉ Đường Cho Tài Xế

### 4.1 Nút bấm Điều Hướng Nhanh (Deep Linking):
Tài xế giao hàng sử dụng điện thoại thông minh:
- Nút bấm **"Mở chỉ đường trên Google Maps"**:
  ```typescript
  const googleMapsNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(customer.address)}&travelmode=driving`
  ```
- Khi tài xế chạm vào nút này, ứng dụng Google Maps trên Android / iOS sẽ tự động khởi động và dẫn đường từ vị trí xe than đến tận cửa quán nướng.

### 4.2 Nhúng Bản Đồ Trực Quan Trong Ứng Dụng:
- Sử dụng Google Maps Embed iframe (miễn phí) hoặc Leaflet / Mapbox tile view:
  - Hiển thị Marker điểm A: Bãi kho than xuất phát.
  - Hiển thị Marker điểm B: Vị trí quán ăn nhận than (dựa trên tọa độ GPS `latitude` & `longitude`).
  - Đường kẻ lộ trình kết nối giữa 2 điểm.

---

## 5. Trang Tra Cứu Công Khai Cho Khách Hàng (Public Tracking Portal)

- Đường dẫn: `https://[erp-domain]/track/:public_tracking_token`
- **Tính năng bảo mật**:
  - Người xem không cần tài khoản hay quyền đăng nhập.
  - Mỗi chuyến giao hàng sở hữu một mã chuỗi ngẫu nhiên (UUID v4 bí mật).
  - Khách hàng xem được: Tên tài xế, SĐT tài xế, Biển số xe chở than, Trạng thái đơn, Ảnh chụp bàn giao sau khi hoàn tất.
  - Giao diện tối ưu hoàn hảo cho màn hình điện thoại di động (Mobile Responsive), tải nhanh dưới 1 giây.
- **Tích hợp gửi Zalo / SMS**:
  - Tại màn hình đơn hàng, nhân viên bán hàng bấm **"Sao chép link theo dõi cho khách"** để dán vào tin nhắn Zalo gửi chủ quán.
