# 005. Tồn kho theo bút toán; biến thể là collection riêng

- **Trạng thái:** Một phần (bút toán ✅, biến thể ⏳)
- **Ngày:** 12/2026

## Bối cảnh
Ban đầu đơn hàng không trừ kho. Sản phẩm vật liệu có nhiều kích thước × bề mặt, mỗi tổ hợp có thể khác giá và tồn kho.

## Quyết định
1. **Bút toán kho:** mọi thay đổi tồn kho tạo một dòng `inventory-movements` (`qty` ±, `reason`: sale, release, purchase, adjust, return). `Product.stock` là số tổng hợp. Bút toán không sửa/xóa được.
2. **Trừ kho khi đơn được chốt**, không phải khi tạo đơn: hook `afterChange` của Orders gọi `applyOrderEffects()`; trạng thái "chốt" = `pending_confirm, deposit_paid, paid, processing, shipping, completed`. Đơn bị hủy/thất bại sau khi chốt ⇒ trả kho. Cờ `stockCommitted` đảm bảo mỗi chiều chạy đúng một lần.
3. Cho phép tồn âm (= hàng đặt chờ về), vì vật liệu thường nhập theo đơn công trình.
4. **(Chưa làm)** Tách `product-variants` thành collection riêng: `sku` unique, `price`, `stock` theo từng size × finish; dòng đơn tham chiếu variant.

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |
|---|---|---|
| **Bút toán + số tổng hợp (chọn)** | Truy vết được, đối chiếu kiểm kê | Hai nơi phải nhất quán |
| Chỉ sửa `stock` | Đơn giản | Không biết vì sao lệch |
| Giữ chỗ (reserve) ngay khi tạo đơn | Chặn bán vượt | Đơn bỏ dở giữ hàng; cần job nhả – để sau |

## Hệ quả
- Kho nhập hàng tay trong admin: tạo bút toán `purchase`, hook tự cộng `stock`.
- Khi làm biến thể: cần migration chuyển `sizes/finishes` hiện có thành variant, cập nhật `priceCart`, `effects`, giỏ hàng client.
