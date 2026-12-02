# SDD 03 – Thiết kế API

[← Mục lục SDD](README.md)

Hệ thống có ba nhóm giao diện HTTP:

| Nhóm | Đường dẫn | Ai gọi | Định nghĩa |
|---|---|---|---|
| API bán hàng | `/api/shop/*` | Website khách, cổng thanh toán, ngân hàng, bộ lập lịch | Route handler trong `src/app/api/shop/` (tài liệu này) |
| API Payload | `/api/<collection>`, `/api/globals/settings`, `/api/graphql`, `/api/users/login`… | Trang quản trị, công cụ nội bộ | Payload sinh tự động, phân quyền theo [ma trận](02-data-design.md#3-ma-trận-phân-quyền) |
| Trang công khai | `/`, `/san-pham`, `/dat-hang/[code]`… | Trình duyệt | [01 – mục 6](01-module-design.md#6-trang-và-chế-độ-render) |

## 1. Quy ước chung của `/api/shop/*`

- Request và response dùng JSON UTF-8 (trừ IPN VNPAY dạng query string, return URL trả chuyển hướng 302/303).
- Thông báo lỗi cho người dùng bằng **tiếng Việt** trong trường `error`; lỗi theo trường form trong `fieldErrors`.
- Chuỗi đầu vào được cắt khoảng trắng và giới hạn độ dài (`str(v, max)`, mặc định 200 ký tự).
- SĐT hợp lệ: `^0\d{9}$` sau khi bỏ khoảng trắng và dấu chấm.
- Endpoint dùng Local API với `overrideAccess: true` nên **tự kiểm tra** token, chữ ký hoặc khóa bí mật.

| Mã | Ý nghĩa |
|---|---|
| 200 | Thành công |
| 204 | Đã nhận (IPN MoMo) |
| 400 | Body không đọc được / sai định dạng; chữ ký sai (MoMo IPN) |
| 401 | Sai khóa bí mật (cron, webhook ngân hàng) |
| 404 | Không tìm thấy hoặc sai token; cổng mô phỏng bị tắt |
| 422 | Dữ liệu không qua kiểm tra nghiệp vụ |
| 429 | Vượt giới hạn tần suất, có header `Retry-After` (giây) |
| 502 | Không kết nối được cổng thanh toán (đơn đã tạo) |
| 503 | Cổng thanh toán chưa sẵn sàng |

### Giới hạn tần suất (theo IP, cửa sổ trượt, trong bộ nhớ)

| Khóa | Giới hạn | Áp cho |
|---|---|---|
| `price` | 120 lần / 1 phút | `POST price` |
| `checkout` | 10 lần / 10 phút | `POST checkout` |
| `request` | 6 lần / 10 phút | `POST request` |
| `quote` | 10 lần / 10 phút | `POST quote/accept` |
| `lookup` | 10 lần / 10 phút | `GET /tra-cuu` |

## 2. Danh mục endpoint

| Phương thức & đường dẫn | Mục đích | Xác thực |
|---|---|---|
| `POST /api/shop/price` | Tính giá giỏ hàng | – |
| `POST /api/shop/checkout` | Tạo đơn và lấy URL thanh toán | – |
| `POST /api/shop/request` | Gửi lead | Honeypot |
| `GET /api/shop/search?q=` | Tìm sản phẩm không dấu | – |
| `GET /api/shop/products?ids=` | Sản phẩm theo danh sách id | – |
| `POST /api/shop/quote/accept` | Khách chấp nhận báo giá | Token báo giá |
| `POST /api/shop/mock-pay` | Cổng mô phỏng | Token đơn; chỉ khi `mockAllowed()` |
| `GET /api/shop/vnpay/ipn` | IPN VNPAY | HMAC-SHA512 |
| `GET /api/shop/vnpay/return` | Khách quay về từ VNPAY | HMAC-SHA512 |
| `POST /api/shop/momo/ipn` | IPN MoMo | HMAC-SHA256 |
| `GET /api/shop/momo/return` | Khách quay về từ MoMo | HMAC-SHA256 |
| `POST /api/shop/zalopay/callback` | Callback ZaloPay | MAC key2 |
| `POST /api/shop/bank-webhook` | Biến động số dư (SePay) | `Authorization: Apikey <SEPAY_API_KEY>` |
| `GET /api/shop/cron` | Việc định kỳ | `Authorization: Bearer <CRON_SECRET>` |
| `GET /tra-cuu?code=&phone=` | Tra cứu đơn (route trang) | Mã đơn + SĐT |

## 3. Đặc tả chi tiết

### 3.1 `POST /api/shop/price`

Tính lại giỏ hàng từ DB. Dùng để hiển thị giỏ, trang thanh toán; **không** ghi gì vào DB.

Request:
```json
{
    "lines": [{ "id": 12, "size": "60x60 cm", "finish": "Mờ", "qty": 10 }],
    "ship": "dn",
    "coupon": "GREEN5",
    "pay": "deposit"
}
```
| Trường | Kiểu | Ghi chú |
|---|---|---|
| `lines` | mảng ≤ 100 | `id` sản phẩm, `size`/`finish` phải thuộc danh sách của sản phẩm (sai ⇒ lấy giá trị đầu), `qty` > 0 |
| `ship` | `dn` \| `tinh` \| `pickup` | Mặc định `dn` |
| `coupon` | string | Tùy chọn |
| `pay` | `PayMethod` | Tùy chọn; ảnh hưởng `amountDue` (cọc) và kiểm tra COD |

Response 200:
```json
{
    "items": [{ "product": 12, "name": "…", "sku": "…", "size": "60x60 cm", "finish": "Mờ",
                "unit": "m²", "unitPrice": 450000, "qty": 10.08, "lineTotal": 4536000,
                "boxes": 7, "inStock": true }],
    "subtotal": 4536000, "discount": 226800, "couponCode": "GREEN5", "couponError": null,
    "shippingFee": 150000, "total": 4459200, "amountDue": 1337760,
    "errors": []
}
```
`qty` đã được làm tròn lên bội số hộp. `errors` liệt kê vấn đề chặn đặt hàng (sản phẩm ngừng bán, số lượng sai, COD vượt hạn mức, phương thức không khả dụng). `couponError` là lỗi coupon riêng (không chặn hiển thị).

### 3.2 `POST /api/shop/checkout`

Request:
```json
{
    "customer": {
        "name": "Nguyễn Văn A", "phone": "0905123456", "email": "a@example.com",
        "province": "Đà Nẵng", "ward": "Hòa Xuân", "address": "12 Lê Văn Hiến", "note": "",
        "vat": true, "company": "Công ty B", "taxCode": "0401234567", "taxAddress": "…"
    },
    "lines": [{ "id": 12, "qty": 10 }],
    "ship": "dn", "pay": "vnpay", "coupon": "GREEN5"
}
```

Thứ tự xử lý ([ADR-010](../adr/010-validate-before-create.md)): rate-limit → kiểm tra form → `priceCart` → `createOrder` → tạo giao dịch cổng.

| Kết quả | Mã | Body |
|---|---|---|
| Body không phải JSON | 400 | `{ "error": "Dữ liệu không hợp lệ" }` |
| Sai thông tin form | 422 | `{ "error": "Vui lòng kiểm tra lại thông tin", "fieldErrors": { "phone": "…", "taxCode": "…" } }` |
| Giỏ trống / lỗi giá / coupon sai | 422 | `{ "error": "<thông báo đầu tiên>" }` |
| Cổng online có khóa | 200 | `{ "code": "GH2612021234", "redirect": "<URL cổng>" }` |
| Cổng online chưa có khóa, cho phép mô phỏng | 200 | `{ "code", "redirect": "/thanh-toan/mo-phong?code=…&t=…&provider=…" }` |
| Chuyển khoản / cọc / COD | 200 | `{ "code", "redirect": "/dat-hang/<code>?t=<token>" }` |
| Lỗi mạng khi gọi cổng | 502 | `{ "error", "code", "redirect": "<trang đơn>" }` |
| Cổng không khả dụng (hiếm – đã chặn ở `priceCart`) | 503 | `{ "error", "code" }` |

Trường bắt buộc theo điều kiện: `province`, `ward`, `address` khi `ship ≠ pickup`; `taxCode` khi `vat = true`.

### 3.3 `POST /api/shop/request`

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| `type` | ✓ | `quote`, `sample`, `visit`, `contact`, `newsletter` |
| `name`, `phone` | ✓ (trừ newsletter) | |
| `email` | ✓ với newsletter | |
| `customerType`, `projectType`, `topic`, `products`, `area`, `timeline`, `visitDate`, `address`, `note`, `source` | | `note` ≤ 3000 ký tự |
| `productIds` | | Mảng id sản phẩm, ≤ 50 |
| `website` | | **Honeypot** – có giá trị ⇒ trả `{ ok: true }` mà không lưu |

Kết quả: 200 `{ "ok": true }`; 400 sai `type`; 422 thiếu tên/SĐT/email; 429. Tác dụng phụ: `upsertCustomer` (trừ newsletter), tạo `requests`, email nhân viên.

### 3.4 `GET /api/shop/search?q=` và `GET /api/shop/products?ids=`

- `search`: `q` ≤ 80 ký tự, không phân biệt dấu ("gach" khớp "gạch"), tối đa 12 kết quả. Response `{ "docs": [{ slug, name, price, unit, img, tex, cat }] }`.
- `products`: `ids` phân tách dấu phẩy, ≤ 100 id. Chỉ trả sản phẩm `published`. Response `{ "docs": ProductView[] }`.

### 3.5 `POST /api/shop/quote/accept`

Request `{ "code": "BG2612021234", "t": "<token>", "pay": "deposit" | "bank", "address": "…" }`.

| Điều kiện | Kết quả |
|---|---|
| Không thấy báo giá hoặc sai token | 404 |
| Đã `converted` | 200 `{ redirect }` tới đơn đã tạo (idempotent) |
| Trạng thái khác `sent`/`accepted`, hoặc quá `validUntil` | 422 |
| Hợp lệ | Tạo đơn đúng giá báo (`amountDue` = cọc theo `depositPercent` hoặc toàn bộ), báo giá ⇒ `converted`; 200 `{ redirect }` |

### 3.6 `POST /api/shop/mock-pay`

Chỉ hoạt động khi `mockAllowed()` (dev, hoặc `PAYMENT_MOCK=1`); ngược lại 404. Request `{ code, t, success, provider }`. Ghi giao dịch `mock-<provider>` với số tiền còn thiếu (`amountDue − paidAmount`), trả `{ redirect }` về trang đơn.

### 3.7 Callback của cổng thanh toán

| Endpoint | Chữ ký sai | Không thấy đơn | Sai số tiền | Trùng / đã xác nhận | Thành công |
|---|---|---|---|---|---|
| `GET vnpay/ipn` | `{RspCode:"97"}` | `{RspCode:"01"}` | `{RspCode:"04"}` | `{RspCode:"02"}` | `{RspCode:"00"}` |
| `POST momo/ipn` | 400 | 204 | 204 (ghi log cảnh báo) | 204 | 204 |
| `POST zalopay/callback` | `{return_code:-1}` | `{return_code:2}` | không ghi nhận, trả `{return_code:1}` | `{return_code:2}` | `{return_code:1}`; lỗi khác `{return_code:0}` |
| `GET vnpay/return`, `GET momo/return` | 302 → `/dat-hang/loi?reason=signature` | 302 → `/dat-hang/loi` | không ghi nhận, về trang đơn | về trang đơn | ghi nhận rồi 302 → trang đơn |

Mọi nhánh ghi tiền đều gọi `recordPayment(..., { expectedAmount: amountDue || total })`. Mã phản hồi theo đặc tả của từng cổng – không đổi nếu không đọc lại tài liệu cổng.

### 3.8 `POST /api/shop/bank-webhook` (SePay)

- Header `Authorization: Apikey <SEPAY_API_KEY>` (so thời gian hằng). Thiếu/sai ⇒ 401 `{ success: false }`.
- Chỉ xử lý `transferType = "in"`. Tìm mã đơn `GH\d{10}` trong `content`/`description` (bỏ khoảng trắng, viết hoa).
- Không có mã đơn hoặc số tiền ≤ 0 ⇒ 200 `{ success: true, note }` (để SePay không gửi lại).
- Ghi `recordPayment(provider: "bank", transactionId: id ?? referenceCode)` **không** truyền `expectedAmount`, nên chuyển thiếu được cộng dồn; đơn chuyển trạng thái khi đủ `amountDue`.
- Response `{ success: true, status: "ok" | "duplicate" | "not_found" }`.

### 3.9 `GET /api/shop/cron`

Header `Authorization: Bearer <CRON_SECRET>`; thiếu biến hoặc sai ⇒ 401. Gọi mỗi 15 phút.

1. `expireStaleOrders`: hủy đơn `pending_payment`/`failed` chưa trả đồng nào, quá 60 phút (cổng online) hoặc 48 giờ (chuyển khoản/cọc).
2. Báo giá `draft`/`sent` quá `validUntil` ⇒ `expired`.

Response `{ "ok": true, "expiredOrders": 3, "expiredQuotes": 1 }`.

### 3.10 `GET /tra-cuu?code=&phone=`

Rate-limit `lookup`. `code` khớp `^GH\d{10}$` và SĐT khớp đơn ⇒ 302 tới `/dat-hang/<code>?t=<token>`; ngược lại 302 tới `/tai-khoan?err=1` (sai) hoặc `err=2` (quá nhanh).

## 4. API Payload dùng trong vận hành

| Endpoint | Ghi chú |
|---|---|
| `POST /api/users/login` | Đăng nhập nhân viên, trả JWT + cookie `payload-token` |
| `GET/POST/PATCH/DELETE /api/<collection>` | CRUD theo phân quyền; dùng cho công cụ nội bộ, import dữ liệu |
| `GET /api/globals/settings` | Cài đặt website |
| `/api/graphql` | GraphQL tương đương REST |
| `GET /api/media/file/<tên>` | Phục vụ ảnh upload (Next Image được phép tối ưu đường dẫn này) |

Không gọi trực tiếp REST `orders`/`payments` để ghi tiền: phải đi qua `recordPayment()`.
