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
| Khóa cổng TT | prod | xem skill `payments` |

`.env` không commit (đã trong `.gitignore`). `web/test.env` chỉ chứa `NODE_OPTIONS`.

## Dev
```bash
cd web && pnpm install && cp .env.example .env && pnpm seed && pnpm dev
```
- Node `^22.23 || >=24.22`, pnpm 9–11 (engines). Máy hiện tại có Node 26 / pnpm 12 vẫn chạy được; pnpm 12 có thể tự chạy install trước `pnpm dev`.
- Chạy cổng khác: `PORT=3123 NEXT_PUBLIC_SITE_URL=http://localhost:3123 ./node_modules/.bin/next dev -p 3123`.
- `pnpm devsafe` xóa `.next` khi Turbopack cache lỗi.

## Build & Docker
- `Dockerfile` 3 stage: deps → builder (migrate + seed vào **DB tạm `/tmp/build.db`** để prerender ISR, không đưa vào image) → runner (`node server.js`, user `nextjs`, `VOLUME /data`).
- **Bắt buộc gắn volume `/data`** (DB SQLite + ảnh). Không gắn ⇒ mất dữ liệu mỗi lần deploy.
- `docker compose up -d --build` dùng `.env.production`.
- Production tự chạy `src/migrations` khi khởi động (`prodMigrations`). Đổi schema mà quên tạo migration ⇒ app production lệch schema.
- Chỉ 1 instance khi còn SQLite + media trên đĩa. Muốn scale ngang ⇒ Postgres + R2/S3 trước.

## Nâng cấp phụ thuộc (ưu tiên ngay)
Kết quả `pnpm audit --prod` (01/12/2026): 16 cảnh báo – 3 high, 8 moderate, 5 low.
| Gói | Hiện tại | Cần | Mức | Ghi chú |
|---|---|---|---|---|
| `next` | 16.4.1 | ≥ 16.4.5 | moderate ×7 | cache leak/poisoning, cookie HttpOnly, bypass SVG image optimizer |
| `sharp` | 0.35.4 | ≥ 0.35.5 | high | librsvg |
| `dompurify` (qua `@payloadcms/ui`) | ≤ 3.4.16 | ≥ 3.4.17 | low | chờ Payload cập nhật hoặc `pnpm.overrides` |
| `happy-dom`, `esbuild` | dev | — | high/moderate | chỉ môi trường dev/test |
Cách làm: nhánh riêng → nâng `next` + `eslint-config-next` cùng phiên bản, `sharp` → `pnpm install` → `tsc`, test, smoke test, build Docker → so sánh. Payload các gói `@payloadcms/*` phải **cùng phiên bản** với `payload`.

## Vận hành production (cần thiết lập)
- **Backup:** SQLite: dùng `sqlite3 /data/greenhabitat.db ".backup /backup/gh-$(date +%F).db"` (an toàn khi đang chạy, khác với `cp`) + `tar` thư mục media, đẩy lên R2, giữ 14 ngày. Postgres: `pg_dump` hằng ngày. Thử restore hằng tháng.
- **Giám sát:** uptime `/` và `POST /api/shop/price` mỗi 1 phút; Sentry cho lỗi; cảnh báo khi IPN trả lỗi hoặc đơn `pending_payment` tăng bất thường.
- **Bảo mật:** HTTPS + HSTS (Cloudflare), chặn `/admin` theo IP hoặc bật 2FA, rate-limit `/api/shop/*` ở Cloudflare, cập nhật phụ thuộc hằng tháng (`pnpm audit`).
- **Bản demo:** Railway/Render/Fly – deploy `web/` bằng Dockerfile, volume `/data`, `SEED_ON_INIT=1`, `PAYMENT_MOCK=1`, `SITE_NOINDEX=1`.

## Sự cố thường gặp
| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| Redirect sau đặt hàng tới `localhost:3000` | `NEXT_PUBLIC_SITE_URL` sai | Đặt đúng rồi **build lại** |
| `/thanh-toan/mo-phong` 404 trên demo | Thiếu `PAYMENT_MOCK=1` | Đặt env, restart |
| Dữ liệu biến mất sau deploy | Không gắn volume `/data` | Gắn volume, restore backup |
| Migration kẹt khi build | Seed chạy với NODE_ENV dev tự push schema | Giữ `NODE_ENV=production` khi migrate/seed lúc build (đã có trong Dockerfile) |
| `pnpm lint` crash | thiếu `@eslint/eslintrc` | thêm devDependency |
