# 003. Giá luôn tính lại ở server

- **Trạng thái:** Đã áp dụng
- **Ngày:** 11/2026

## Bối cảnh
Giỏ hàng nằm ở trình duyệt (localStorage). Nếu tin giá/tổng từ trình duyệt, khách có thể sửa request để mua giá 0 đồng.

## Quyết định
- Giỏ hàng client chỉ lưu `{ id, size, finish, qty }`.
- `features/checkout/priceCart.ts` lấy giá từ DB (chỉ sản phẩm `published`), chuẩn hóa số lượng theo hộp, áp coupon, phí ship, tiền cọc, kiểm tra phương thức thanh toán khả dụng.
- Cả `POST /api/shop/price` (hiển thị) và `POST /api/shop/checkout` (tạo đơn) đều gọi `priceCart`.
- Các phép tính là hàm thuần trong `features/checkout/pricing.ts`, có unit test.
- Tiền là số nguyên VND, làm tròn một lần ở dòng hàng.

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |
|---|---|---|
| **Tính lại toàn bộ ở server (chọn)** | Không thể giả giá | Mỗi lần đổi giỏ gọi API (giới hạn 120 lần/phút/IP) |
| Ký giá bằng HMAC gửi về client | Ít truy vấn DB | Giá cũ vẫn hợp lệ đến khi hết hạn chữ ký; phức tạp |

## Hệ quả
- (+) Đổi giá trong admin có hiệu lực ngay ở checkout.
- (−) `Checkout.tsx` còn một bản sao logic phí ship để hiện giá trên từng lựa chọn giao hàng – khi sửa `shippingFee()` phải sửa cả hai nơi. Server vẫn là nguồn sự thật.
