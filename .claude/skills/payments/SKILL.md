---
name: payments
description: Tích hợp thanh toán Việt Nam cho GreenHabitat – VNPAY (ATM/QR/thẻ quốc tế), MoMo, ZaloPay, chuyển khoản VietQR + webhook SePay, đặt cọc, COD và cổng mô phỏng. Dùng khi sửa lib/payments/*, các route IPN/return/callback, recordPayment, hoặc chuẩn bị chạy cổng thật.
---

# Payments – GreenHabitat

## Bản đồ
| Phương thức | Tạo giao dịch | Xác nhận (nguồn sự thật) | Trở về trình duyệt |
|---|---|---|---|
| `vnpay`, `card` | `vnpayUrl()` – HMAC-SHA512, `vnp_Amount = VND×100`, hết hạn 15', `card` ⇒ `vnp_BankCode=INTCARD` | `GET /api/shop/vnpay/ipn` (kiểm chữ ký + số tiền, trả `RspCode`) | `GET /api/shop/vnpay/return` |
| `momo` | `momoCreate()` – captureWallet, HMAC-SHA256, `extraData` base64 chứa mã đơn | `POST /api/shop/momo/ipn` → 204 | `GET /api/shop/momo/return` |
| `zalopay` | `zalopayCreate()` – mac key1, `app_trans_id = yymmdd_<code>` | `POST /api/shop/zalopay/callback` – mac key2, trả `return_code` | `redirecturl` trong `embed_data` → trang đơn |
| `bank` (VietQR) | `vietqrImage()` → ảnh `img.vietqr.io` với số tiền + nội dung = mã đơn | `POST /api/shop/bank-webhook` (SePay, header `Authorization: Apikey <SEPAY_API_KEY>`, tìm `GH\d{10}` trong nội dung) | Trang đơn tự refresh 8s |
| `deposit` | Như `bank` với `amountDue = total × %cọc` | như `bank` | như `bank` |
| `cod` | Không | Sales xác nhận (`pending_confirm`) | — |
| mô phỏng | `/thanh-toan/mo-phong` khi thiếu khóa và `mockAllowed()` (dev, hoặc `PAYMENT_MOCK=1`) | `POST /api/shop/mock-pay` (cần `accessToken`) | — |

Tất cả đều đi qua `recordPayment()` trong `lib/shop.ts` (idempotent theo `provider + transactionId`).

## Biến môi trường
`VNPAY_TMN_CODE, VNPAY_HASH_SECRET, VNPAY_URL` · `MOMO_PARTNER_CODE, MOMO_ACCESS_KEY, MOMO_SECRET_KEY, MOMO_ENDPOINT` · `ZALOPAY_APP_ID, ZALOPAY_KEY1, ZALOPAY_KEY2, ZALOPAY_ENDPOINT` · `SEPAY_API_KEY` · `PAYMENT_MOCK` · `NEXT_PUBLIC_SITE_URL` (dựng return/IPN URL – **phải đúng domain công khai**, có lúc build).
Tài khoản nhận tiền VietQR nhập ở **/admin → Cài đặt website → Tài khoản nhận tiền**.

## Phải sửa trước khi chạy tiền thật
1. **Chống ghi trùng nguyên tử** (xem `sales-oms` S1): bảng `payments` unique `(provider, transaction_id)`.
2. **Return URL không được là nguồn xác nhận**: chỉ đọc trạng thái đơn để hiển thị; nếu vẫn ghi nhận thì phải so số tiền như IPN.
3. **So số tiền** ở MoMo IPN và ZaloPay callback với `amountDue` (ZaloPay/MoMo hiện tạo giao dịch với `order.total` – đúng vì không áp cho cọc, nhưng cần kiểm tra lại khi cho phép cọc qua ví).
4. So chữ ký bằng `crypto.timingSafeEqual` (đang dùng `===`).
5. ZaloPay callback: bọc `JSON.parse` (đã có try/catch), trả `return_code: 2` khi trùng.
6. MoMo IPN: trả 204 trong ≤ 15s; ghi log khi `resultCode ≠ 0`.
7. Webhook SePay: lưu `id` giao dịch làm `transactionId` (đã có), chấp nhận nội dung có khoảng trắng/chữ thường (đã upper-case); xử lý **chuyển thiếu/thừa** → trạng thái riêng để sales xử lý.
8. Đối soát hằng ngày: gọi API truy vấn giao dịch (VNPAY `querydr`, MoMo `query`, ZaloPay `getstatus`) cho đơn `pending_payment` > 15 phút.
9. Hoàn tiền: VNPAY `refund`, MoMo `refund` – chỉ admin, ghi payment âm.

## Checklist go-live
- [ ] Hồ sơ merchant (1–3 tuần): giấy phép KD, website có đủ chính sách, đã thông báo Bộ Công Thương.
- [ ] Sandbox pass toàn bộ kịch bản test của từng cổng (VNPAY có bộ test case bắt buộc).
- [ ] Đăng ký IPN URL: `https://<domain>/api/shop/vnpay/ipn`, MoMo `ipnUrl`, ZaloPay `callback_url`, SePay webhook.
- [ ] Đổi endpoint production (`VNPAY_URL=https://pay.vnpay.vn/vpcpay.html`, MoMo `payment.momo.vn`, ZaloPay `openapi.zalopay.vn`).
- [ ] `PAYMENT_MOCK` trống; xác nhận `/thanh-toan/mo-phong` trả 404 trên production.
- [ ] HTTPS, đồng hồ server đúng (VNPAY kiểm `vnp_CreateDate`).

## Test
```bash
cd web && NODE_OPTIONS=--no-deprecation ./node_modules/.bin/vitest run --config ./vitest.config.mts tests/int/payments.int.spec.ts
```
Hiện có 3 test (ký/xác thực VNPAY, MoMo, ZaloPay – pass). Cần thêm: `recordPayment` idempotent, gọi đồng thời, số tiền lệch, cọc → đủ tiền, webhook sai key → 401.
Thử luồng không cần khóa: đặt đơn VNPAY ở dev → cổng mô phỏng → "Thanh toán thành công" → trang đơn hiển thị "Đã thanh toán".
