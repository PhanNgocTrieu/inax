# 010. Kiểm tra đủ trước khi tạo bản ghi

- **Trạng thái:** Đã áp dụng
- **Ngày:** 12/2026

## Bối cảnh
Khi chạy production thiếu khóa cổng thanh toán, checkout vẫn tạo đơn rồi mới trả lỗi 503 – để lại đơn rác, khách bấm lại tạo thêm đơn.

## Quyết định
`POST /api/shop/checkout` thực hiện **mọi kiểm tra trước** `createOrder()`:
1. Rate-limit.
2. Kiểm tra form (họ tên, SĐT `0xxxxxxxxx`, địa chỉ nếu giao hàng, MST nếu xuất VAT) ⇒ 422 kèm `fieldErrors`.
3. `priceCart()`: sản phẩm còn bán, số lượng hợp lệ, coupon hợp lệ, COD trong hạn mức, phương thức thanh toán bật **và** khả dụng ⇒ 422.
4. Chỉ khi qua hết mới tạo đơn và gọi cổng.

## Hệ quả
- Lỗi mạng khi gọi cổng *sau* khi tạo đơn vẫn có thể xảy ra: trả 502 kèm `redirect` về trang đơn để khách chọn cách thanh toán khác; đơn treo được cron hủy sau thời hạn.
