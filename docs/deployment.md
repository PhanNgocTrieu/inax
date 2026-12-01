# GreenHabitat – Website & trang quản trị

Next.js 16 + Payload CMS 3 (trang quản trị chạy chung một app) · SQLite cho dev, PostgreSQL cho production.

## Chạy ở máy dev

```bash
pnpm install
cp .env.example .env      # rồi điền PAYLOAD_SECRET, SEED_ADMIN_PASSWORD
pnpm seed                 # nạp dữ liệu mẫu + tạo tài khoản quản trị
pnpm seed:large           # (tuỳ chọn) dữ liệu giả cỡ lớn, tất định – không chạy trên production
pnpm dev                  # http://localhost:3000  ·  quản trị: http://localhost:3000/admin
```

Tài khoản quản trị là `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` trong `.env`. Mã giảm giá mẫu: `GREEN5`.

Khi chưa điền khóa cổng thanh toán, VNPAY/MoMo/ZaloPay/thẻ sẽ chuyển sang **cổng mô phỏng** (`/thanh-toan/mo-phong`), nên vẫn test được trọn luồng. Trên production, cổng mô phỏng tự tắt (trừ khi đặt `PAYMENT_MOCK=1`).

## Cấu trúc

```
src/
├── app/(frontend)/            Website khách hàng
│   ├── page.tsx               Trang chủ
│   ├── san-pham/              Danh sách (lọc/phân trang phía server theo URL) + chi tiết [slug] (có tab 3D)
│   ├── gio-hang, thanh-toan/  Giỏ hàng, thanh toán, cổng mô phỏng
│   ├── dat-hang/[code]        Trang đơn hàng (cần ?t=token) – QR chuyển khoản, trạng thái
│   ├── bao-gia/[code]         Khách xem & chấp nhận báo giá B2B (cần ?t=token)
│   ├── du-an/[slug], yeu-thich, tai-khoan, tra-cuu
│   ├── tex/[key]              Ảnh texture SVG (cache 1 năm)
│   └── api/shop/              API bán hàng (xem bên dưới)
├── app/(payload)/             Trang quản trị /admin + REST/GraphQL /api/*
├── collections/               Đơn hàng, Báo giá, Yêu cầu KH, Khách hàng, Giao dịch (sổ cái), Mã giảm giá,
│                              Sản phẩm, Danh mục, Lịch sử kho, Dự án, Thư viện, Nhân viên (+ access.ts: phân quyền)
├── payload/globals/Settings.ts        Cài đặt website: công ty, phí ship, COD, cọc, tài khoản nhận tiền
├── features/checkout/pricing.ts             Hàm thuần: làm tròn số lượng theo hộp, phí ship, coupon, cọc, máy trạng thái đơn
├── features/{checkout/priceCart,orders/service,payments/ledger}.ts                Tính giá phía server, tạo đơn, khách hàng, ghi nhận thanh toán (sổ cái), hủy đơn quá hạn
├── features/orders/effects.ts        Trừ/trả kho + lượt mã giảm giá theo trạng thái đơn
├── features/notifications/email.ts              Email thông báo · lib/rateLimit.ts  giới hạn tần suất
├── features/payments/gateways/              vnpay.ts · momo.ts · zalopay.ts · vietqr.ts · sig.ts (so chữ ký)
├── features/viewer-3d/surface.ts       Hình học 3D thuần (kích thước viên, kiểu lát, PBR)
├── components/                UI (React) · three/ (trình xem 3D) · admin/ (bảng điều khiển bán hàng)
└── seed/                      Dữ liệu mẫu (seed.ts) + dữ liệu giả cỡ lớn (large.ts)
```

## API bán hàng – `/api/shop/*`

| Endpoint | Mô tả |
|---|---|
| `POST price` | Tính lại giỏ hàng: tạm tính, giảm giá, phí ship, tổng, tiền cọc. **Giá luôn lấy từ DB**, số lượng làm tròn theo hộp |
| `POST checkout` | Kiểm tra form + giá + phương thức khả dụng → tạo đơn (gắn khách hàng) → `redirect` |
| `POST request` | Báo giá / đặt mẫu / đặt lịch / liên hệ / bản tin → *Báo giá & Liên hệ* (+ khách hàng, sản phẩm liên kết, email nhân viên) |
| `GET search?q=` | Tìm sản phẩm không dấu (tên, SKU, thương hiệu, danh mục…) |
| `GET products?ids=` | Sản phẩm theo danh sách id (trang Yêu thích) |
| `POST quote/accept` | Khách chấp nhận báo giá B2B → tạo đơn cọc/chuyển khoản đúng giá báo |
| `GET cron` | Hủy đơn chờ thanh toán quá hạn, báo giá hết hạn – header `Authorization: Bearer $CRON_SECRET`, gọi mỗi 15 phút |
| `GET vnpay/return`, `GET vnpay/ipn` | VNPAY trả về + IPN (kiểm tra chữ ký HMAC-SHA512, số tiền) |
| `GET momo/return`, `POST momo/ipn` | MoMo (HMAC-SHA256) |
| `POST zalopay/callback` | ZaloPay (mac key2) |
| `POST bank-webhook` | Webhook biến động số dư SePay. Nội dung CK chứa mã đơn `GHyymmddxxxx` thì đơn tự chuyển sang "Đã thanh toán" |
| `POST mock-pay` | Cổng mô phỏng (chỉ dev) |

Trạng thái đơn: `pending_payment` → `paid` / `deposit_paid` (hoặc `pending_confirm` với COD) → `processing` → `shipping` → `completed`. Nhân viên đổi trạng thái trong /admin; bước sai quy trình bị chặn. Đơn được chốt (đã trả/cọc/COD) thì tự trừ kho và tính lượt mã giảm giá; hủy thì trả lại. Mọi giao dịch ghi vào sổ **Giao dịch** (không trùng, không sửa được).

Các API công khai có giới hạn tần suất theo IP (checkout, gửi yêu cầu, tra cứu, báo giá).

## Cấu hình thanh toán thật

1. **VNPAY:** đăng ký merchant, lấy `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`. Khai báo IPN URL: `https://<domain>/api/shop/vnpay/ipn`. Production đổi `VNPAY_URL` sang `https://pay.vnpay.vn/vpcpay.html`.
2. **MoMo:** `MOMO_PARTNER_CODE`, `MOMO_ACCESS_KEY`, `MOMO_SECRET_KEY`. Production: `MOMO_ENDPOINT=https://payment.momo.vn/v2/gateway/api/create`.
3. **ZaloPay:** `ZALOPAY_APP_ID`, `ZALOPAY_KEY1`, `ZALOPAY_KEY2`. Production: `ZALOPAY_ENDPOINT=https://openapi.zalopay.vn/v2/create`.
4. **Chuyển khoản VietQR:** nhập *Mã ngân hàng / Số tài khoản / Chủ tài khoản* trong **/admin → Cài đặt website → Tài khoản nhận tiền**.
5. **Tự xác nhận chuyển khoản (SePay):** tạo webhook trỏ về `https://<domain>/api/shop/bank-webhook`, kiểu xác thực API Key, rồi đặt cùng key vào `SEPAY_API_KEY`.
6. Đặt `NEXT_PUBLIC_SITE_URL=https://<domain>` để URL trả về và IPN đúng.
7. Cổng nào chưa có khóa thì tự ẩn khỏi trang thanh toán (production).

## Email & việc định kỳ

- **Email:** đặt `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (Resend, Amazon SES, Google Workspace… đều có SMTP). `NOTIFY_EMAILS` = email nhân viên nhận thông báo đơn mới/thanh toán/lead. Chưa cấu hình thì email chỉ ghi ra log.
- **Cron:** đặt `CRON_SECRET` rồi gọi `/api/shop/cron` mỗi 15 phút (crontab, Cloudflare Cron Trigger hoặc GitHub Actions).

## Triển khai (Docker)

Image dùng Next.js `standalone`. **Toàn bộ dữ liệu bền (SQLite + ảnh upload) nằm trong `/data`: bắt buộc gắn volume vào `/data`**, nếu không mỗi lần deploy sẽ mất dữ liệu.

```bash
cp .env.example .env.production     # điền PAYLOAD_SECRET, SEED_ADMIN_*, ...
docker compose up -d --build        # http://localhost:3000
```

Khi khởi động, app tự chạy migration trong `src/payload/migrations`. Nếu đặt `SEED_ON_INIT=1` và DB còn trống, app tự nạp dữ liệu mẫu và tạo admin từ `SEED_ADMIN_*`.

**Railway / Render / Fly.io:** deploy repo bằng Dockerfile ở gốc, gắn volume vào `/data` rồi đặt biến môi trường:

| Biến | Bản demo |
|---|---|
| `PAYLOAD_SECRET` | chuỗi ngẫu nhiên dài (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_SITE_URL` | `https://<domain>` (cần có lúc **build**) |
| `SEED_ON_INIT` | `1` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | tài khoản admin (mật khẩu mạnh) |
| `PAYMENT_MOCK` | `1`: dùng cổng thanh toán mô phỏng |
| `SITE_NOINDEX` | `1`: chặn Google (cần có lúc **build**) |

**Khi đổi collection/field:** chạy `pnpm payload migrate:create <tên>` và commit file trong `src/payload/migrations`. Production không tự đồng bộ schema như dev.

Khi lên production thật:
- **Database:** chuyển sang `@payloadcms/db-postgres` (đổi adapter trong `src/payload.config.ts`, tạo lại migration).
- **Ảnh upload:** dùng `@payloadcms/storage-s3` (S3 / Cloudflare R2) nếu chạy nhiều instance.
- **Email:** cấu hình SMTP như trên (đã tích hợp sẵn).

## Kiểm thử

```bash
./node_modules/.bin/tsc --noEmit && pnpm lint   # typecheck + lint
pnpm test:int        # 35 test: hàm giá, luồng bán hàng trên DB tạm, chữ ký VNPAY/MoMo/ZaloPay, hình học 3D
pnpm test:e2e        # 18 test Playwright desktop + mobile; tự chạy server cổng 3301 trên data/e2e.db
pnpm build           # build production
```

E2E dùng Chrome cài sẵn (`PW_CHANNEL=chromium` nếu dùng trình duyệt của Playwright) và cần dừng `pnpm dev` khác trong thư mục này trước (Next chỉ cho một dev server mỗi thư mục).
