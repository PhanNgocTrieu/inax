---
name: sales-oms
description: Hệ thống quản lý bán hàng của GreenHabitat – tính giá, giỏ hàng, mã giảm giá, vận chuyển, máy trạng thái đơn hàng, tồn kho, báo giá B2B → đơn, CRM yêu cầu khách và báo cáo. Dùng khi sửa src/features/{checkout,orders,payments,quotes}, api/shop/checkout|price|request, collection Orders/Requests/Coupons, hoặc xây tính năng bán hàng/admin mới.
---

# Sales & Order Management – GreenHabitat

## Luồng hiện tại
```
Giỏ (localStorage) ──POST /api/shop/price──▶ priceCart()  (giá DB, normalizeQty theo hộp, coupon, ship, cọc, COD,
        │                                                  phương thức khả dụng)
        └─POST /api/shop/checkout─▶ rate-limit ─▶ validate (VAT cần MST) ─▶ priceCart (lỗi ⇒ 422, KHÔNG tạo đơn)
                                   ─▶ createOrder (upsertCustomer theo SĐT, statusHistory) ─▶ redirect cổng / mô phỏng / trang đơn
Cổng TT / webhook ─▶ recordPayment ─▶ payments (dedupeKey UNIQUE) ─▶ syncOrderPayments: paidAmount = Σ giao dịch,
                     statusAfterPayment ─▶ hook Orders: trừ kho + đếm coupon (1 lần) + email
Nhân viên /admin ─▶ processing → shipping → completed / cancelled (hook chặn bước sai; hủy ⇒ trả kho + hoàn lượt coupon)
Cron /api/shop/cron ─▶ hủy đơn chờ thanh toán quá hạn (cổng 60', chuyển khoản 48h) + báo giá hết hạn
Lead /api/shop/request ─▶ requests (+customer, productRefs, source) ─▶ email nhân viên
B2B: sales tạo quotes ─▶ link /bao-gia/<mã>?t= ─▶ khách chấp nhận (/api/shop/quote/accept) ─▶ đơn cọc/chuyển khoản đúng giá báo
```

## Quy tắc giá (`features/checkout/pricing.ts` + `features/{checkout/priceCart,orders/service,payments/ledger}.ts → priceCart`)
- `unitPrice = product.price` (đã VAT). Size/finish chỉ kiểm tra thuộc danh sách, **chưa đổi giá** (cần variants).
- `normalizeQty`: m² có `boxM2` ⇒ làm tròn LÊN bội số hộp; cái/bộ/thùng/hộp ⇒ số nguyên; còn lại 2 chữ số. ≤ 100000, ≤ 100 dòng.
- Coupon (`couponDiscount`): active, trong khoảng `startsAt`–`expiresAt`, còn lượt, `subtotal ≥ minSubtotal`; % có `maxDiscount`; không vượt subtotal. Mã sai ở checkout ⇒ báo lỗi (không âm thầm bỏ qua).
- Ship: `pickup` 0 · `tinh` = `provinceFee` · `dn` miễn phí khi `subtotal ≥ freeShipThreshold` (trước giảm giá).
- `total = subtotal − discount + fee`; `amountDue = depositAmount(total, %)` khi `deposit`.
- COD bị chặn khi `total > codLimit`; phương thức phải bật trong Cài đặt **và** khả dụng (`payMethodAvailable`: cổng online cần khóa API hoặc chế độ mô phỏng).

## Máy trạng thái đơn (`ORDER_TRANSITIONS` trong `features/checkout/pricing.ts`, áp bằng hook)
| Từ | Sang được |
|---|---|
| `pending_payment` | `paid`, `deposit_paid`, `failed`, `cancelled` |
| `pending_confirm` (COD) | `processing`, `paid`, `cancelled` |
| `failed` | `paid`, `deposit_paid`, `pending_payment`, `cancelled` |
| `deposit_paid` | `paid`, `processing`, `cancelled` |
| `paid` | `processing`, `cancelled` |
| `processing` | `shipping`, `cancelled` |
| `shipping` | `completed` |
"Đã chốt" (giữ kho + tính coupon): `pending_confirm, deposit_paid, paid, processing, shipping, completed`.

## Lỗi/rủi ro từ review 12/2026 – trạng thái
| # | Vấn đề | Trạng thái |
|---|---|---|
| S1 | Ghi nhận thanh toán không nguyên tử (cộng trùng) | ✅ Sổ cái + unique; đã test 5 webhook đồng thời ⇒ 1 giao dịch |
| S2 | Return URL không kiểm số tiền | ✅ IPN & return VNPAY/MoMo/ZaloPay đều so `amountDue` |
| S3 | Không trừ kho | ✅ Trừ khi chốt, trả khi hủy, bút toán `inventory-movements` (cho phép âm = đặt hàng chờ về) |
| S4 | Coupon đếm khi tạo đơn | ✅ Đếm khi chốt, hoàn khi hủy |
| S5 | Không theo bội số hộp | ✅ `normalizeQty` (server + client) |
| S6 | Đơn treo không hết hạn | ✅ `/api/shop/cron` (cần lịch gọi định kỳ) |
| S7 | Không rate-limit | ✅ (bộ nhớ, 1 instance) |
| S8 | Biến thể không có giá/tồn riêng | ⏳ |
| S9 | Lead không liên kết SP / không thành báo giá | ✅ `productRefs`, `quotes` |
| S10 | (phát hiện ở production) thiếu khóa cổng vẫn tạo đơn rồi 503 | ✅ Kiểm tra trước khi tạo |

## Còn lại
1. `product-variants` + giá theo size/bề mặt; bảng giá theo nhóm khách (hiện B2B đi qua báo giá).
2. `shipping-zones` (phí theo tỉnh/khối lượng), phiếu giao, nhiều đợt giao cho đơn công trình.
3. Zalo ZNS/SMS (cùng nội dung `features/notifications/email.ts`), hóa đơn điện tử (VNPT/Viettel/MISA), hoàn tiền qua cổng.
4. Admin: nút hành động nhanh, xuất Excel, báo cáo theo kỳ (dashboard hiện có 30/90 ngày).

## Quy tắc khi sửa code bán hàng
- Mọi phép tính tiền ở **server**, integer VND, làm tròn `Math.round` một lần ở dòng hàng.
- Hàm thuần (tính phí, giảm giá, trạng thái kế tiếp) tách khỏi I/O để unit test được.
- Thay đổi `priceCart`/`pricing.ts` ⇒ cập nhật `tests/unit/pricing.test.ts` + `sales.int.spec.ts`; `Checkout.tsx → shipFee()` phía client còn **nhân bản** logic phí ship để hiện giá trên từng lựa chọn – giữ đồng bộ.
- Tạo đơn chỉ qua `createOrder()` (gắn khách, lịch sử trạng thái). Ghi nhận tiền chỉ qua `recordPayment()`.
- Ghi log mọi giao dịch vào `payments.raw`; không log số thẻ/thông tin nhạy cảm.
- Test: `pnpm test:int` (DB tạm), kịch bản curl + e2e ở `qa-testing`.
