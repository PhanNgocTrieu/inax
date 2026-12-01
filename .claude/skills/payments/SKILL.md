---
name: payments
description: Tích hợp thanh toán Việt Nam cho GreenHabitat – VNPAY (ATM/QR/thẻ quốc tế), MoMo, ZaloPay, chuyển khoản VietQR + webhook SePay, đặt cọc, COD và cổng mô phỏng. Dùng khi sửa features/payments/gateways/*, các route IPN/return/callback, recordPayment, hoặc chuẩn bị chạy cổng thật.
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

Tất cả đều đi qua `recordPayment()` trong `features/{checkout/priceCart,orders/service,payments/ledger}.ts` (idempotent theo `provider + transactionId`).

## Biến môi trường
`VNPAY_TMN_CODE, VNPAY_HASH_SECRET, VNPAY_URL` · `MOMO_PARTNER_CODE, MOMO_ACCESS_KEY, MOMO_SECRET_KEY, MOMO_ENDPOINT` · `ZALOPAY_APP_ID, ZALOPAY_KEY1, ZALOPAY_KEY2, ZALOPAY_ENDPOINT` · `SEPAY_API_KEY` · `PAYMENT_MOCK` · `NEXT_PUBLIC_SITE_URL` (dựng return/IPN URL – **phải đúng domain công khai**, có lúc build).
Tài khoản nhận tiền VietQR nhập ở **/admin → Cài đặt website → Tài khoản nhận tiền**.

## Đã xử lý (12/2026)
- ✅ Sổ cái `payments` (unique `provider:transactionId`), `paidAmount` tính lại từ sổ cái ⇒ an toàn khi IPN và return đến đồng thời.
- ✅ IPN và return URL của VNPAY/MoMo/ZaloPay đều truyền `expectedAmount = amountDue` vào `recordPayment` (lệch ⇒ `amount_mismatch`, không ghi nhận).
- ✅ So chữ ký bằng `safeEqual` (`features/payments/gateways/sig.ts`, timingSafeEqual); khóa rỗng ⇒ chữ ký luôn sai.
- ✅ ZaloPay: `return_code 2` khi trùng/không thấy đơn, JSON hỏng ⇒ không hợp lệ. MoMo/ZaloPay tạo giao dịch với `amountDue`.
- ✅ SePay: so API key constant-time, cộng dồn chuyển thiếu (đơn giữ "chờ thanh toán" đến khi đủ), bỏ qua giao dịch 0đ/không mã đơn.
- ✅ Cổng chưa cấu hình khóa ⇒ ẩn khỏi checkout và không tạo đơn (production); dev/demo dùng cổng mô phỏng.

## Còn phải làm trước khi chạy tiền thật
1. Đối soát hằng ngày: VNPAY `querydr`, MoMo `query`, ZaloPay `getstatus` cho đơn `pending_payment` > 15 phút (gắn vào `/api/shop/cron`).
2. Hoàn tiền (VNPAY/MoMo `refund`) – chỉ admin, ghi giao dịch `refunded` vào sổ cái (`syncOrderPayments` đã trừ khoản `refunded`).
3. Chuyển thừa/thiếu: hiện chuyển thiếu được cộng dồn; cần cảnh báo cho sales khi tiền vượt `total`.
4. Lên lịch gọi `/api/shop/cron` mỗi 15 phút (header `Authorization: Bearer $CRON_SECRET`).

## Checklist go-live
- [ ] Hồ sơ merchant (1–3 tuần): giấy phép KD, website có đủ chính sách, đã thông báo Bộ Công Thương.
- [ ] Sandbox pass toàn bộ kịch bản test của từng cổng (VNPAY có bộ test case bắt buộc).
- [ ] Đăng ký IPN URL: `https://<domain>/api/shop/vnpay/ipn`, MoMo `ipnUrl`, ZaloPay `callback_url`, SePay webhook.
- [ ] Đổi endpoint production (`VNPAY_URL=https://pay.vnpay.vn/vpcpay.html`, MoMo `payment.momo.vn`, ZaloPay `openapi.zalopay.vn`).
- [ ] `PAYMENT_MOCK` trống; xác nhận `/thanh-toan/mo-phong` trả 404 trên production.
- [ ] HTTPS, đồng hồ server đúng (VNPAY kiểm `vnp_CreateDate`).

## Test
```bash
NODE_OPTIONS=--no-deprecation ./node_modules/.bin/vitest run --config ./vitest.config.mts tests/unit/payment-gateways.test.ts
```
Đang có: `payments.int.spec.ts` (chữ ký 3 cổng) + `sales.int.spec.ts` (recordPayment idempotent khi gọi đồng thời, số tiền lệch, cọc → trả nốt, kho/coupon theo trạng thái). Kịch bản curl (webhook sai key 401, trùng id, chuyển thiếu rồi đủ) trong skill `qa-testing`.
Thử luồng không cần khóa: đặt đơn VNPAY ở dev → cổng mô phỏng → "Thanh toán thành công" → trang đơn hiển thị "Đã thanh toán".
