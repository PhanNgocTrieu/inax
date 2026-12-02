# SDD 04 – Luồng xử lý và máy trạng thái

[← Mục lục SDD](README.md)

## 1. Đặt hàng qua cổng thanh toán online (VNPAY / MoMo / ZaloPay / thẻ)

```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách
    participant UI as Checkout.tsx
    participant CO as POST /api/shop/checkout
    participant PC as priceCart()
    participant OS as createOrder()
    participant DB as Payload / DB
    participant GW as Cổng thanh toán

    KH->>UI: Điền form, chọn VNPAY, bấm "Đặt hàng"
    UI->>CO: { customer, lines, ship, pay, coupon }
    CO->>CO: rate-limit, kiểm tra form
    alt Sai thông tin
        CO-->>UI: 422 { fieldErrors }
    end
    CO->>PC: lines, ship, coupon, pay
    PC->>DB: đọc products (published), coupons, settings
    PC-->>CO: items, subtotal, discount, fee, total, amountDue, errors
    alt Có lỗi giá / coupon / phương thức
        CO-->>UI: 422 { error }
    end
    CO->>OS: dữ liệu đơn
    OS->>DB: upsertCustomer (theo SĐT)
    OS->>DB: create order (code, accessToken, status=pending_payment, statusHistory)
    Note over DB: hook afterChange: chưa "chốt" ⇒ chưa trừ kho<br/>gửi email "đã nhận đơn" (không chờ)
    OS-->>CO: order
    CO->>GW: tạo giao dịch (số tiền = amountDue)
    GW-->>CO: URL thanh toán
    CO-->>UI: 200 { code, redirect }
    UI->>GW: chuyển trang
    KH->>GW: Thanh toán
```

Sau bước 14 kết quả thanh toán về theo hai đường song song (mục 2).

## 2. Ghi nhận thanh toán (IPN + return)

```mermaid
sequenceDiagram
    autonumber
    participant GW as Cổng thanh toán
    participant IPN as /vnpay/ipn
    participant RET as /vnpay/return
    participant L as recordPayment()
    participant DB as DB
    participant H as Hook Orders
    actor KH as Trình duyệt khách

    par Server-to-server
        GW->>IPN: kết quả + chữ ký
        IPN->>IPN: vnpayVerify (HMAC-SHA512, safeEqual)
        IPN->>DB: tìm đơn theo code, so số tiền với amountDue
        IPN->>L: provider, amount, transactionId, expectedAmount
    and Trình duyệt quay về
        GW->>KH: chuyển hướng
        KH->>RET: kết quả + chữ ký
        RET->>L: (cùng tham số)
    end
    L->>DB: create payments { dedupeKey = vnpay:transactionId }
    alt Đã có dedupeKey (lần gọi thứ hai)
        DB-->>L: lỗi UNIQUE
        L-->>IPN: duplicate ⇒ RspCode 02
    else Lần đầu
        L->>DB: syncOrderPayments: paidAmount = Σ success − Σ refunded
        L->>DB: update order { paidAmount, status = statusAfterPayment(...) }
        DB->>H: beforeChange: kiểm tra chuyển trạng thái + statusHistory
        DB->>H: afterChange: applyOrderEffects (trừ kho, đếm coupon) + email
        L-->>IPN: ok ⇒ RspCode 00
    end
    RET-->>KH: 302 /dat-hang/<code>?t=<token>
```

Hai đường ghi cùng một `dedupeKey`, nên dù đến trước/sau hay đồng thời thì chỉ một giao dịch được lưu ([ADR-004](../adr/004-payment-ledger.md)).

## 3. Chuyển khoản VietQR, đặt cọc và webhook ngân hàng

```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách
    participant P as /dat-hang/[code]
    participant BANK as Ngân hàng
    participant SP as SePay
    participant WH as /api/shop/bank-webhook
    participant L as recordPayment()

    KH->>P: Mở trang đơn (sau checkout pay=bank|deposit)
    P-->>KH: Ảnh QR img.vietqr.io: số tiền = amountDue − paidAmount, nội dung = mã đơn
    Note over P: AutoRefresh tải lại trang mỗi 8 giây
    KH->>BANK: Chuyển khoản bằng app ngân hàng
    BANK->>SP: Biến động số dư
    SP->>WH: POST { transferType:"in", content, transferAmount, id }<br/>Authorization: Apikey …
    WH->>WH: so khóa (safeEqual), tìm GH\d{10} trong nội dung
    WH->>L: provider=bank, amount, transactionId=id (không expectedAmount)
    L-->>WH: ok / duplicate / not_found
    WH-->>SP: 200 { success: true }
    Note over L: paidAmount ≥ amountDue ⇒ deposit_paid<br/>paidAmount ≥ total ⇒ paid<br/>chuyển thiếu ⇒ vẫn pending_payment, cộng dồn
```

Đặt cọc: khi đủ tiền cọc đơn sang `deposit_paid` và trang đơn thôi hiện QR. Phần còn lại thu khi giao hàng, hoặc khách chuyển thêm với nội dung chứa mã đơn; khi `paidAmount ≥ total` đơn tự sang `paid`.

## 4. COD và xử lý đơn của nhân viên

```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách
    participant CO as /api/shop/checkout
    participant DB as DB + hook Orders
    actor NV as Nhân viên (/admin)

    KH->>CO: pay = cod (total ≤ codLimit)
    CO->>DB: createOrder status = pending_confirm
    Note over DB: pending_confirm là trạng thái "chốt"<br/>⇒ trừ kho + đếm coupon ngay
    NV->>DB: gọi xác nhận ⇒ processing
    NV->>DB: giao hàng ⇒ shipping
    NV->>DB: giao xong, thu tiền ⇒ completed
    alt Khách hủy
        NV->>DB: cancelled ⇒ trả kho + hoàn lượt coupon
    end
```

Nhân viên đổi trạng thái sai quy trình (ví dụ `pending_payment → shipping`) nhận lỗi *"Không thể chuyển đơn từ … sang …"* từ hook `beforeChange`.

## 5. Báo giá B2B → đơn hàng

```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách B2B
    participant RQ as POST /api/shop/request
    actor S as Sales (/admin)
    participant Q as Collection quotes
    participant PG as /bao-gia/[code]?t=
    participant QA as POST /api/shop/quote/accept
    participant OS as createOrder()

    KH->>RQ: type=quote (hoặc "gửi giỏ hàng để nhận báo giá")
    RQ-->>S: lead mới (requests) + email
    S->>Q: Tạo báo giá: sản phẩm, số lượng, giá riêng / chiết khấu, phí ship, % cọc
    Q->>Q: hook: tạo code BG…, token, hạn 14 ngày, tính lại tổng
    S->>Q: status = sent, gửi "link" cho khách (Zalo/email)
    KH->>PG: mở link, xem báo giá
    KH->>QA: { code, t, pay: deposit|bank }
    QA->>QA: kiểm token, trạng thái, hạn
    QA->>OS: đơn đúng giá báo, amountDue = cọc hoặc toàn bộ
    QA->>Q: status = converted, order = …
    QA-->>KH: redirect trang đơn ⇒ tiếp tục như mục 3
```

## 6. Máy trạng thái đơn hàng

```mermaid
stateDiagram-v2
    [*] --> pending_payment: online / bank / deposit
    [*] --> pending_confirm: COD
    pending_payment --> paid
    pending_payment --> deposit_paid
    pending_payment --> failed
    pending_payment --> cancelled
    failed --> paid
    failed --> deposit_paid
    failed --> pending_payment
    failed --> cancelled
    deposit_paid --> paid
    deposit_paid --> processing
    deposit_paid --> cancelled
    pending_confirm --> processing
    pending_confirm --> paid
    pending_confirm --> cancelled
    paid --> processing
    paid --> cancelled
    processing --> shipping
    processing --> cancelled
    shipping --> completed
    completed --> [*]
    cancelled --> [*]
```

| Trạng thái | Nhãn | "Chốt"? | Ai/cái gì đưa vào |
|---|---|---|---|
| `pending_payment` | Chờ thanh toán | | `createOrder` |
| `pending_confirm` | Chờ xác nhận | ✓ | `createOrder` (COD) |
| `failed` | Thanh toán thất bại | | Giao dịch thất bại khi chưa trả đồng nào |
| `deposit_paid` | Đã đặt cọc | ✓ | `paidAmount ≥ amountDue` |
| `paid` | Đã thanh toán | ✓ | `paidAmount ≥ total` |
| `processing` | Đang chuẩn bị hàng | ✓ | Nhân viên |
| `shipping` | Đang giao | ✓ | Nhân viên |
| `completed` | Hoàn tất | ✓ | Nhân viên |
| `cancelled` | Đã hủy | | Nhân viên hoặc cron (quá hạn) |

Quy tắc của `statusAfterPayment(order, paidAmount, lastSuccess)`:
1. Đơn đã ở `processing`, `shipping`, `completed`, `cancelled` ⇒ giữ nguyên (tiền đến muộn chỉ cập nhật `paidAmount`).
2. `paidAmount ≥ total` ⇒ `paid`.
3. `0 < paidAmount` và `paidAmount ≥ amountDue` ⇒ `deposit_paid`.
4. Giao dịch vừa rồi thất bại, chưa trả gì, đang `pending_payment` ⇒ `failed` (khách có thể thanh toán lại).
5. Còn lại giữ nguyên.

Mỗi bước chỉ áp dụng nếu `canTransition()` cho phép.

**Hiệu ứng theo trạng thái** (`applyOrderEffects`):

| Điều kiện | Kho | Coupon | Cờ |
|---|---|---|---|
| Vào trạng thái chốt, `stockCommitted = false` | −qty từng dòng, bút toán `sale` | `usedCount + 1` | `stockCommitted = true`, `couponCounted = true` |
| Sang `cancelled`/`failed`, `stockCommitted = true` | +qty, bút toán `release` | `usedCount − 1` | về `false` |
| Các trường hợp khác | – | – | – |

## 7. Trạng thái báo giá và lead

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft
    draft --> sent: sales gửi link
    sent --> accepted
    sent --> converted: khách chấp nhận (API)
    accepted --> converted
    draft --> expired: cron, quá hạn
    sent --> expired: cron, quá hạn
    converted --> [*]
    expired --> [*]
```

Lead (`requests.status`): `new → contacted → quoted → won | lost`, do sales cập nhật tay; không có ràng buộc chuyển trạng thái trong code.

## 8. Việc định kỳ

```mermaid
sequenceDiagram
    participant S as Bộ lập lịch (15 phút)
    participant C as GET /api/shop/cron
    participant DB as DB

    S->>C: Authorization: Bearer CRON_SECRET
    C->>DB: đơn pending_payment/failed, paidAmount = 0, tạo > 60 phút
    loop từng đơn
        C->>C: quá pendingTtlMinutes? (online 60', khác 48h)
        C->>DB: status = cancelled, actor "tự động hết hạn"
    end
    C->>DB: quotes draft/sent quá validUntil ⇒ expired
    C-->>S: { expiredOrders, expiredQuotes }
```

## 9. Gửi lead

`QuoteModal` / `ContactForm` / `NewsletterForm` → `POST /api/shop/request` → honeypot → rate-limit → kiểm tra → `upsertCustomer` → tạo `requests` (gắn `productRefs`, `source`) → hook gửi email nhân viên → `{ ok: true }` → toast "Đã gửi".
