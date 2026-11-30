---
name: sales-oms
description: Hệ thống quản lý bán hàng của GreenHabitat – tính giá, giỏ hàng, mã giảm giá, vận chuyển, máy trạng thái đơn hàng, tồn kho, báo giá B2B → đơn, CRM yêu cầu khách và báo cáo. Dùng khi sửa lib/shop.ts, api/shop/checkout|price|request, collection Orders/Requests/Coupons, hoặc xây tính năng bán hàng/admin mới.
---

# Sales & Order Management – GreenHabitat

## Luồng hiện tại
```
Giỏ (localStorage) ──POST /api/shop/price──▶ priceCart()  (giá từ DB, coupon, ship, cọc, COD limit)
        │
        └─POST /api/shop/checkout─▶ validate form ─▶ priceCart ─▶ newOrderCode ─▶ orders.create
                                   ─▶ coupon.usedCount++ ─▶ redirect: cổng TT | /thanh-toan/mo-phong | /dat-hang/[code]?t=token
Cổng TT / webhook ngân hàng ─▶ recordPayment(code, {provider, amount, success, transactionId})
                              ─▶ paidAmount += amount ─▶ status paid | deposit_paid | failed
Nhân viên /admin ─▶ đổi status: processing → shipping → completed / cancelled
Khách ─▶ /tai-khoan (mã đơn + SĐT) ─▶ /tra-cuu ─▶ /dat-hang/[code]?t=token
Lead ─▶ POST /api/shop/request ─▶ requests (quote|sample|visit|contact|newsletter)
```

## Quy tắc giá (`lib/shop.ts → priceCart`)
- `unitPrice = product.price` (đã VAT). Size/finish chỉ được kiểm tra thuộc danh sách, **không đổi giá**.
- `qty` làm tròn 2 số, 0 < qty ≤ 100000. Tối đa 100 dòng/đơn.
- Coupon: `active`, chưa hết hạn, chưa hết lượt, `subtotal ≥ minSubtotal`; `percent` có `maxDiscount`; không vượt subtotal.
- Ship (Settings): `pickup` 0 · `tinh` = `provinceFee` · `dn` = 0 nếu `subtotal ≥ freeShipThreshold` (tính **trước** giảm giá) ngược lại `innerCityFee`.
- `total = subtotal − discount + fee`; `amountDue = total × depositPercent%` nếu `deposit`.
- COD bị chặn nếu `total > codLimit`; phương thức phải nằm trong `enabledPayments`.

## Máy trạng thái đơn
| Từ | Sang được | Ai/cái gì |
|---|---|---|
| `pending_payment` | `paid`, `deposit_paid`, `failed`, `cancelled` | Cổng TT / sales |
| `pending_confirm` (COD) | `processing`, `cancelled` | Sales gọi xác nhận |
| `failed` | `paid`, `deposit_paid` (khách CK lại), `cancelled` | Webhook / sales |
| `deposit_paid` | `processing`, `paid`, `cancelled` (hoàn cọc) | Sales |
| `paid` | `processing`, `cancelled` (+ hoàn tiền) | Sales |
| `processing` | `shipping` | Kho |
| `shipping` | `completed` | Kho / giao hàng |
Hiện **chưa có hook chặn chuyển trạng thái sai** – admin đổi tự do. Cần `beforeChange` kiểm tra bảng trên + ghi `statusHistory`.

## ⚠️ Lỗi/rủi ro đã phát hiện khi review & test (12/2026)
| # | Mức | Vấn đề | Hướng sửa |
|---|---|---|---|
| S1 | Cao | `recordPayment` đọc–sửa–ghi không nguyên tử: IPN và return URL đến **cùng lúc** đều qua kiểm tra trùng ⇒ `paidAmount` bị cộng 2 lần | Collection `payments` riêng với unique `(provider, transactionId)` + tính `paidAmount` = tổng payment success; hoặc transaction DB |
| S2 | Cao | Return URL VNPAY/MoMo ghi nhận thanh toán **không kiểm tra số tiền** (chỉ IPN VNPAY kiểm tra); MoMo/ZaloPay không so với `amountDue` | Return URL chỉ hiển thị; IPN/callback là nguồn sự thật, luôn so số tiền |
| S3 | Cao | **Không kiểm tra & không trừ tồn kho** | Giữ hàng (`reserve`) khi đơn được thanh toán/xác nhận, trả lại khi hủy/hết hạn |
| S4 | TB | `coupon.usedCount++` ngay khi tạo đơn (kể cả đơn không thanh toán), không nguyên tử ⇒ vượt `usageLimit`, đốt lượt | Ghi `coupon_redemptions` khi đơn paid/confirmed; đếm từ bảng đó |
| S5 | TB | Không ép số lượng theo bội số `boxM2` (test: mua 0,01 m² → 4.850₫ hợp lệ) | Server làm tròn lên bội số hộp; min order theo SP |
| S6 | TB | Đơn `pending_payment` không bao giờ hết hạn | Job hủy sau 24h (VietQR) / 15 phút (cổng) |
| S7 | TB | Không giới hạn tần suất `request`/`checkout`/`tra-cuu` | Rate-limit theo IP + SĐT |
| S8 | Thấp | Biến thể không có giá/SKU/tồn kho riêng | Collection `product-variants` (xem `database`) |
| S9 | Thấp | `Requests.products` là text → không chuyển thành báo giá/đơn | Quan hệ tới variants + collection `quotes` |

## Tính năng cần xây (ưu tiên)
1. **Sửa S1–S5** (đúng tiền, đúng kho) – trước khi bật cổng thanh toán thật.
2. **Báo giá B2B:** `requests` → sales tạo `quotes` (dòng hàng, chiết khấu, hạn hiệu lực) → gửi link `/bao-gia/[code]?t=` → khách "Chấp nhận" → tạo `orders` (thường là `deposit`).
3. **Khách hàng & bảng giá:** `customers` theo SĐT (tự gộp từ đơn/lead), `price_tiers` retail/contractor/dealer; `priceCart` nhận `customer` → áp giá tier. Đăng nhập khách bằng OTP Zalo/SMS (giai đoạn 5).
4. **Vận chuyển:** `shipping_zones` thay cho 3 phí cố định; phí theo trọng lượng/khối cho tỉnh xa; phiếu giao in được.
5. **Thông báo:** email (Resend) + Zalo ZNS khi tạo đơn, khi thanh toán, khi giao; thông báo nội bộ cho sales khi có lead/đơn mới.
6. **Admin:** view danh sách đơn theo trạng thái, nút hành động nhanh ("Xác nhận COD", "Bắt đầu giao"), in phiếu giao, xuất Excel; hộp thư lead giao cho nhân viên.
7. **Báo cáo** (dashboard admin): doanh thu theo ngày/kênh TT, top SP, tỷ lệ lead→đơn, AOV, đơn treo chưa thanh toán, tồn kho thấp.
8. **Hóa đơn điện tử** (VNPT/Viettel/MISA) cho đơn có VAT.

## Quy tắc khi sửa code bán hàng
- Mọi phép tính tiền ở **server**, integer VND, làm tròn `Math.round` một lần ở dòng hàng.
- Hàm thuần (tính phí, giảm giá, trạng thái kế tiếp) tách khỏi I/O để unit test được.
- Thay đổi `priceCart` ⇒ cập nhật test + kiểm tra `Checkout.tsx` hiển thị khớp (`shipFee()` phía client đang **nhân bản** logic phí ship – giữ đồng bộ hoặc lấy từ API).
- Ghi log mọi giao dịch vào `payments.raw`; không log số thẻ/thông tin nhạy cảm.
- Test thủ công: xem kịch bản ở `qa-testing` (đơn bank/vnpay-mock/deposit/COD vượt hạn mức/coupon/tra cứu).
