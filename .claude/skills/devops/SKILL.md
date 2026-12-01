---
name: devops
description: Môi trường, build, triển khai và vận hành GreenHabitat – biến môi trường, Docker standalone với volume /data, migration khi khởi động, bản demo (Railway/Render/Fly), nâng cấp phụ thuộc, backup, giám sát. Dùng khi chạy/triển khai app, sửa Dockerfile/docker-compose, cấu hình env, hoặc xử lý sự cố production.
---

# DevOps – GreenHabitat

## Môi trường
| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `DATABASE_URL` | ✓ | dev `file:./greenhabitat.db`; Docker `file:/data/greenhabitat.db`; sau này `postgres://…` |
| `PAYLOAD_SECRET` | ✓ | `openssl rand -hex 32`; đổi ⇒ mọi phiên admin mất hiệu lực |
| `NEXT_PUBLIC_SITE_URL` | ✓ | **Gắn vào bundle lúc build**; dùng dựng URL return/IPN và redirect sau checkout. Sai domain/cổng ⇒ thanh toán quay về sai chỗ |
| `SEED_ADMIN_EMAIL/PASSWORD` | dev/demo | Tạo admin khi seed |
| `SEED_ON_INIT` | demo | `1` ⇒ tự seed khi DB trống |
| `MEDIA_DIR` | prod | `/data/media` (volume) |
| `SITE_NOINDEX` | demo | `1` ⇒ noindex (cần lúc build cho meta, robots đọc lúc chạy) |
| `PAYMENT_MOCK` | demo | `1` ⇒ bật cổng mô phỏng trên production – **không bao giờ** bật trên site thật |
| Khóa cổng TT | prod | xem skill `payments`. Cổng thiếu khóa tự ẩn khỏi checkout |
| `SMTP_HOST/PORT/USER/PASS`, `EMAIL_FROM` | prod | Email đơn hàng, lead, quên mật khẩu admin. Trống ⇒ chỉ ghi log |
| `NOTIFY_EMAILS` | prod | Email nhân viên nhận thông báo (phân tách dấu phẩy) |
| `CRON_SECRET` | prod | Bảo vệ `/api/shop/cron` |
| `ALLOW_FAKE_DATA` | demo | `1` ⇒ cho `pnpm seed:large` chạy khi NODE_ENV=production |
| `RATE_LIMIT_DISABLED` | test | `1` ⇒ tắt rate-limit (không có tác dụng ở production) |

`.env` không commit (đã trong `.gitignore`). `test.env` chỉ chứa `NODE_OPTIONS`.

## Dev
`./scripts/run.sh` ở gốc repo gói toàn bộ phần dưới đây: kiểm tra Node/pnpm, cài phụ thuộc, tạo `.env`, phát hiện DB schema cũ, chọn cổng trống và đặt `NEXT_PUBLIC_SITE_URL`. Các lệnh: `dev | prod | seed | seed-large | test | prototype | docker`. Script viết cho bash 3.2 của macOS, nên không dùng `source <(...)` hay mảng kết hợp. Lệnh `test` bỏ qua e2e khi cổng 3301 bận hoặc có Next server khác chạy trong thư mục dự án. Khi máy đang tải nặng (VM, build song song), e2e trên dev server có thể quá thời gian chờ: chạy lại riêng test lỗi bằng `pnpm test:e2e --project=desktop -g "<tên>"`.

Thủ công:
```bash
pnpm install && cp .env.example .env && pnpm seed && pnpm dev
```
- Node `^22.23 || >=24.22`, pnpm 9–11 (engines). Máy hiện tại có Node 26 / pnpm 12 vẫn chạy được; pnpm 12 có thể tự chạy install trước `pnpm dev`.
- Chạy cổng khác: `PORT=3123 NEXT_PUBLIC_SITE_URL=http://localhost:3123 ./node_modules/.bin/next dev -p 3123`.
- `pnpm devsafe` xóa `.next` khi Turbopack cache lỗi.

## Build & Docker
- `Dockerfile` 3 stage: deps → builder (migrate + seed vào **DB tạm `/tmp/build.db`** để prerender ISR, không đưa vào image) → runner (`node server.js`, user `nextjs`, `VOLUME /data`).
- **Bắt buộc gắn volume `/data`** (DB SQLite + ảnh). Không gắn ⇒ mất dữ liệu mỗi lần deploy.
- `docker compose up -d --build` dùng `.env.production`.
- Production tự chạy `src/payload/migrations` khi khởi động (`prodMigrations`). Đổi schema mà quên tạo migration ⇒ app production lệch schema.
- Chỉ 1 instance khi còn SQLite + media trên đĩa. Muốn scale ngang ⇒ Postgres + R2/S3 trước.

## Phụ thuộc
- Đã nâng (12/2026): `next` 16.4.6, `eslint-config-next` 16.4.6, `sharp` 0.35.6; `pnpm-workspace.yaml → overrides`: `dompurify` 3.4.17, `happy-dom` ^21.0.4. `pnpm audit --prod` còn 1 moderate (`esbuild` trong `drizzle-kit`, chỉ dùng khi tạo migration).
- pnpm 12 **không đọc** mục `pnpm` trong `package.json` (overrides/onlyBuiltDependencies) – cấu hình đặt ở `pnpm-workspace.yaml`.
- 3D: `three` cố định **0.183.x** vì `@google/model-viewer` 4.4 yêu cầu `three ^0.183`. Nâng three ⇒ kiểm tra peer của model-viewer.
- Các gói `@payloadcms/*` (kể cả `email-nodemailer`) phải **cùng phiên bản** với `payload`.
- Quy trình nâng: nhánh riêng → `pnpm add` → `tsc`, `pnpm lint`, `pnpm test:int`, `pnpm build`, `pnpm test:e2e` → so sánh. Kiểm tra `pnpm audit --prod` hằng tháng.

## Việc định kỳ
`/api/shop/cron` (hủy đơn chờ thanh toán quá hạn, báo giá hết hạn) – gọi mỗi 15 phút:
```bash
*/15 * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/shop/cron
```
(crontab VPS, Cloudflare Cron Trigger, hoặc GitHub Actions `schedule`).

## Vận hành production (cần thiết lập)
- **Backup:** SQLite: dùng `sqlite3 /data/greenhabitat.db ".backup /backup/gh-$(date +%F).db"` (an toàn khi đang chạy, khác với `cp`) + `tar` thư mục media, đẩy lên R2, giữ 14 ngày. Postgres: `pg_dump` hằng ngày. Thử restore hằng tháng.
- **Giám sát:** uptime `/` và `POST /api/shop/price` mỗi 1 phút; Sentry cho lỗi; cảnh báo khi IPN trả lỗi hoặc đơn `pending_payment` tăng bất thường.
- **Bảo mật:** HTTPS + HSTS (Cloudflare), chặn `/admin` theo IP hoặc bật 2FA, rate-limit `/api/shop/*` ở Cloudflare, cập nhật phụ thuộc hằng tháng (`pnpm audit`).
- **Bản demo:** Railway/Render/Fly – deploy repo bằng Dockerfile ở gốc, volume `/data`, `SEED_ON_INIT=1`, `PAYMENT_MOCK=1`, `SITE_NOINDEX=1`.

## Sự cố thường gặp
| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| Redirect sau đặt hàng tới `localhost:3000` | `NEXT_PUBLIC_SITE_URL` sai | Đặt đúng rồi **build lại** |
| `/thanh-toan/mo-phong` 404 trên demo | Thiếu `PAYMENT_MOCK=1` | Đặt env, restart |
| Dữ liệu biến mất sau deploy | Không gắn volume `/data` | Gắn volume, restore backup |
| Migration kẹt khi build | Seed chạy với NODE_ENV dev tự push schema | Giữ `NODE_ENV=production` khi migrate/seed lúc build (đã có trong Dockerfile) |
| `next dev` báo đã có server chạy | Next 16 chỉ cho 1 dev server/thư mục (kể cả server của e2e) | Dừng server kia trước khi chạy |
| `payload migrate` lỗi "table already exists" trên DB dev | DB tạo bằng chế độ push của dev | Dùng DB mới cho production; DB dev cứ dùng push |
| `migrate:create` hỏi "create or rename table?" | drizzle-kit cần trả lời tương tác | Chạy trong terminal thật (hoặc pseudo-TTY) và chọn đúng – bảng mới thì "create" |
