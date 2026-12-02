# SDD 05 – Thiết kế xuyên suốt

[← Mục lục SDD](README.md)

## 1. Thuật toán tính giá

Tất cả nằm trong `src/features/checkout/pricing.ts` (hàm thuần, có unit test) và được `priceCart()` gọi theo thứ tự dưới đây.

```
với mỗi dòng giỏ:
    p        = sản phẩm published theo id          (không có ⇒ lỗi "không còn được bán")
    qty      = normalizeQty(qty, p)                (0 hoặc > 100 000 ⇒ lỗi)
    size     = l.size nếu thuộc p.sizes, ngược lại p.sizes[0]
    finish   = tương tự với p.finishes
    lineTotal = round(p.price × qty)
subtotal  = Σ lineTotal
discount  = couponDiscount(coupon, subtotal)       (lỗi ⇒ couponError, discount = 0)
fee       = shippingFee(settings, ship, subtotal)  (ngưỡng miễn phí xét trên subtotal TRƯỚC giảm giá)
total     = subtotal − discount + fee
amountDue = pay = deposit ? round(total × depositPercent / 100) : total
kiểm tra:  pay = cod và total > codLimit ⇒ lỗi
           pay không nằm trong enabledPayments hoặc !payMethodAvailable(pay) ⇒ lỗi
```

### 1.1 `normalizeQty(qty, product)`

| Trường hợp | Quy tắc | Ví dụ |
|---|---|---|
| `unit = m²` và có `boxM2` | Làm tròn **lên** số hộp nguyên (tối thiểu 1), trả `hộp × boxM2` | `boxM2 = 1.44`, nhập 10 ⇒ 7 hộp ⇒ 10,08 m² |
| `unit ∈ {cái, bộ, thùng, hộp}` | Làm tròn lên số nguyên, tối thiểu 1 | 2,3 ⇒ 3 |
| Còn lại (`m²` không quy cách, `m`) | 2 chữ số thập phân, tối thiểu 0,01 | 3,456 ⇒ 3,46 |
| Không phải số, ≤ 0 | 0 (không hợp lệ) | |

Phép chia dùng `round2(q / boxM2) − 1e-9` trước khi `ceil` để tránh cộng thừa một hộp do sai số dấu phẩy động (có test riêng).

### 1.2 `shippingFee(settings, method, subtotal)`

| `method` | Phí |
|---|---|
| `pickup` | 0 |
| `tinh` | `provinceFee` (mặc định 450 000) |
| `dn` | 0 nếu `subtotal ≥ freeShipThreshold` (mặc định 5 000 000), ngược lại `innerCityFee` (150 000) |

### 1.3 `couponDiscount(coupon, subtotal, now)`

Lần lượt kiểm tra: tồn tại và `active` → chưa `expiresAt` → đã tới `startsAt` → `usedCount < usageLimit` → `subtotal ≥ minSubtotal`. Hợp lệ thì:
`d = percent ? round(subtotal × value / 100) : round(value)`, áp trần `maxDiscount`, kẹp trong `[0, subtotal]`.

## 2. Bảo mật

### 2.1 Xác thực và phân quyền

| Đối tượng | Cơ chế |
|---|---|
| Nhân viên | Payload auth (email + mật khẩu băm, JWT trong cookie `payload-token`), ký bằng `PAYLOAD_SECRET` |
| Vai trò | `admin`, `sales`, `warehouse`, `editor` – áp ở collection và field ([02 – mục 3](02-data-design.md#3-ma-trận-phân-quyền)) |
| Khách xem đơn | `accessToken` 16 byte ngẫu nhiên (`crypto.randomBytes`) so khớp tuyệt đối; sai ⇒ 404 (không tiết lộ đơn có tồn tại) |
| Khách xem báo giá | `accessToken` 12 byte |
| Cổng thanh toán | HMAC theo đặc tả từng cổng, so bằng `safeEqual` (`crypto.timingSafeEqual`, khác độ dài ⇒ sai). Khóa rỗng ⇒ luôn sai |
| SePay, cron | Khóa bí mật trong header, so bằng `safeEqual` |

### 2.2 Kiểm tra đầu vào

- Mọi chuỗi qua `str(v, max)`: chỉ nhận `string`, cắt khoảng trắng, giới hạn độ dài.
- Số: `Number()` + `Number.isFinite`/`Number.isInteger`; id lọc `> 0`; mảng cắt độ dài (`lines` ≤ 100, `productIds` ≤ 50, `ids` ≤ 100).
- Mã đơn và SĐT kiểm bằng regex trước khi truy vấn.
- Không ghép chuỗi SQL: mọi truy vấn qua Local API với `where` có cấu trúc.
- React tự escape khi render. `dangerouslySetInnerHTML` chỉ dùng cho JSON-LD (layout, trang sản phẩm) và sprite SVG tĩnh – không bao giờ cho dữ liệu khách nhập.

### 2.3 Chống lạm dụng

- Rate-limit theo IP ([03 – mục 1](03-api-design.md#giới-hạn-tần-suất-theo-ip-cửa-sổ-trượt-trong-bộ-nhớ)). IP lấy từ `cf-connecting-ip`, rồi `x-forwarded-for`. **Giới hạn đã biết:** nếu không đứng sau proxy tin cậy (Cloudflare/nền tảng PaaS), header này có thể bị giả ⇒ khi go-live phải đặt app sau Cloudflare.
- Honeypot `website` ở form lead.
- `RATE_LIMIT_DISABLED=1` chỉ có tác dụng khi `NODE_ENV ≠ production` (dùng cho e2e).

### 2.4 Dữ liệu nhạy cảm

- Không lưu thông tin thẻ (thẻ quốc tế đi qua trang VNPAY).
- Bí mật chỉ nằm trong biến môi trường; `.env` bị gitignore; không in ra log.
- `payments.raw` lưu nguyên payload cổng để đối soát – cổng không gửi số thẻ đầy đủ.
- Trang có dữ liệu cá nhân (`/dat-hang`, `/bao-gia`, `/gio-hang`, `/yeu-thich`) gắn `robots: noindex`.

## 3. Xử lý lỗi

| Tầng | Cách xử lý |
|---|---|
| Route handler | Lỗi nghiệp vụ dự đoán được ⇒ trả mã HTTP + `error` tiếng Việt ([03 – mục 1](03-api-design.md#1-quy-ước-chung-của-apishop)). Lỗi gọi cổng ⇒ `payload.logger.error`, trả 502 kèm `redirect` về trang đơn |
| Hook collection | `APIError(message, 400, null, true)` – thông báo hiện nguyên văn trong admin |
| `recordPayment` | Trả trạng thái (`ok`, `duplicate`, `not_found`, `amount_mismatch`) thay vì ném lỗi; chỉ ném khi lỗi DB không phải UNIQUE |
| Email | Gọi không chờ (`void notify…`); lỗi gửi email không làm hỏng checkout hay IPN |
| Trang | `notFound()` cho slug/token sai; `/dat-hang/loi` cho lỗi thanh toán; `not-found.tsx` chung |
| Client | Hiển thị `fieldErrors` dưới từng ô, `error` trong toast |

## 4. Cấu hình

Nguồn: biến môi trường (danh sách đầy đủ trong `.env.example`) + global `settings` (nhân viên sửa trong admin).

| Biến | Bắt buộc | Lúc dùng | Ghi chú |
|---|---|---|---|
| `DATABASE_URL` | ✓ | runtime | `file:./data/greenhabitat.db`; Docker `file:/data/greenhabitat.db` |
| `PAYLOAD_SECRET` | ✓ | runtime | Chuỗi ngẫu nhiên dài (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_SITE_URL` | ✓ production | **build** + runtime | Dựng URL return/IPN, link báo giá, canonical, sitemap |
| `SITE_NOINDEX` | | **build** | `1` ⇒ chặn index (bản demo) |
| `MEDIA_DIR` | | runtime | Thư mục ảnh upload |
| `VNPAY_*`, `MOMO_*`, `ZALOPAY_*` | khi bật cổng | runtime | Thiếu ⇒ cổng ẩn (production) hoặc dùng mô phỏng (dev) |
| `SEPAY_API_KEY` | khi bật chuyển khoản tự xác nhận | runtime | |
| `PAYMENT_MOCK` | | runtime | `1` ⇒ cho phép cổng mô phỏng trên production (chỉ demo) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | | runtime | Trống ⇒ email chỉ ghi log |
| `NOTIFY_EMAILS` | | runtime | Email nhân viên, phân tách dấu phẩy |
| `CRON_SECRET` | ✓ khi chạy cron | runtime | Trống ⇒ `/api/shop/cron` luôn 401 |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | dev/demo | seed | |
| `SEED_ON_INIT` | | runtime | `1` ⇒ nạp dữ liệu mẫu khi DB trống |
| `ALLOW_FAKE_DATA` | | seed | `1` ⇒ cho `seed:large` chạy khi production |
| `RATE_LIMIT_DISABLED` | | runtime | Chỉ cho test |

## 5. Cache và hiệu năng

| Cơ chế | Áp dụng |
|---|---|
| ISR 60 s | Trang chủ, chi tiết sản phẩm, dự án, giới thiệu, liên hệ, chính sách |
| ISR 3600 s | `sitemap.xml` |
| `force-dynamic` | Trang đơn, trang báo giá (dữ liệu theo token, thay đổi liên tục) |
| `React.cache` | `getSettings`, `getCategories` – một lần truy vấn mỗi request |
| HTTP cache 1 năm, `immutable` | `/tex/[key]` (khóa chứa tham số texture) |
| Ảnh | 3 cỡ sinh sẵn; `next/image` tối ưu `/api/media/file/**` |
| Tải lười | Trình xem 3D (`next/dynamic`, `ssr: false`) |
| Phân trang server | 12 sản phẩm/trang, bộ lọc trên URL |

## 6. Log, thông báo, giám sát

- Log qua `payload.logger` (pino, JSON khi production): lỗi gọi cổng, số tiền lệch (`[payment]`, `[momo]`), email khi chưa có SMTP.
- Email (`features/notifications/email.ts`):

| Sự kiện | Người nhận |
|---|---|
| Đơn mới | Khách (nếu có email) + `NOTIFY_EMAILS` |
| Đơn sang `paid`, `deposit_paid`, `shipping`, `completed` | Khách (nếu có email) |
| Đơn sang `paid`, `deposit_paid` | `NOTIFY_EMAILS` |
| Lead mới | `NOTIFY_EMAILS` |

- Chưa có (xem [SA – mục 6.2](../sa/solution-architecture.md#62-mục-tiêu-production)): Sentry, log tập trung, uptime check.

## 7. Đa ngôn ngữ và định dạng

- Giao diện và admin tiếng Việt (`i18n.fallbackLanguage = 'vi'`, admin có thêm `en`). Label collection/field viết tiếng Việt trong cấu hình.
- URL tiếng Việt không dấu; `slugify()` bỏ dấu và chuyển `đ → d`.
- Tiền: `fmtVnd()` ⇒ `1.250.000 ₫`. Ngày giờ hiển thị theo giờ Việt Nam.
- Comment trong mã nguồn và tên biến/hàm bằng tiếng Anh.

## 8. Chiến lược kiểm thử

| Mức | Công cụ | Phạm vi | Lệnh |
|---|---|---|---|
| Unit | Vitest | `pricing.ts`, `status.ts` (normalizeQty, phí ship, coupon, máy trạng thái, statusAfterPayment), chữ ký VNPAY/MoMo/ZaloPay, hình học 3D | `pnpm test:int` |
| Integration | Vitest + Payload trên SQLite tạm | `priceCart`, `recordPayment` (đồng thời 5 lần, lệch tiền, cọc rồi trả nốt), kho & coupon theo trạng thái, COD, chặn chuyển trạng thái sai, gộp khách, hủy đơn quá hạn | `pnpm test:int` |
| E2E | Playwright, Chrome desktop + Pixel 7 | Tìm kiếm, bộ lọc URL, máy tính diện tích → đặt hàng chuyển khoản, VNPAY mô phỏng thất bại rồi thành công, kiểm tra form, gửi giỏ nhận báo giá, tra cứu đơn, 3D, admin dashboard, báo giá B2B → đơn cọc | `pnpm test:e2e` |
| Tĩnh | `tsc --noEmit`, ESLint (React Compiler rules) | Toàn bộ `src/` | `./node_modules/.bin/tsc --noEmit && pnpm lint` |

Nguyên tắc: luồng tiền test trên DB thật (không mock Payload). E2E tự chạy server cổng 3301 trên `data/e2e.db` seed lại mỗi lần. Thay đổi `pricing.ts`/`priceCart` ⇒ cập nhật `tests/unit/pricing.test.ts` và `tests/integration/sales.test.ts`.

## 9. Quy ước mã nguồn

- TypeScript strict; Prettier: 4 dấu cách, nháy đơn, không chấm phẩy, `printWidth 100`.
- Next.js 16: `params`/`searchParams` là `Promise` – luôn `await`. Đọc `node_modules/next/dist/docs/` trước khi dùng API Next.
- React Compiler lint: không `setState` đồng bộ trong effect, không tạo component trong render, không gọi `Date.now()` trong thân component.
- Không sửa tay `src/payload-types.ts`, `src/app/(payload)/admin/importMap.js`.
- Tạo đơn chỉ qua `createOrder()`; ghi tiền chỉ qua `recordPayment()`; mọi phép tính tiền ở server.
- Commit theo skill `git` của repo.
