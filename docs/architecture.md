# Kiến trúc mã nguồn

Tài liệu cho lập trình viên mới: mã nằm ở đâu, các phần phụ thuộc nhau thế nào và các luồng nghiệp vụ chính chạy qua những file nào.

## 1. Tổng quan

Một ứng dụng duy nhất: **Next.js 16 (App Router) + Payload CMS 3**, chạy trong cùng một tiến trình Node.

- **Website khách** render phía server (React Server Components, ISR 60 giây). Phần cần tương tác (giỏ hàng, bộ lọc, checkout, 3D) là client component.
- **Trang quản trị `/admin`** và REST/GraphQL `/api/*` do Payload sinh ra từ cấu hình collection.
- **API bán hàng `/api/shop/*`** là route handler của Next, gọi Payload qua Local API (không qua HTTP).
- **Cơ sở dữ liệu:** SQLite (dev/demo, file trong `data/`), dự kiến PostgreSQL khi lên production thật. Schema thay đổi qua migration trong `src/payload/migrations/`.

## 2. Thư mục `src/`

```
src/
├── app/                 Route – càng mỏng càng tốt: đọc params, gọi features/, trả về JSX/JSON
│   ├── (frontend)/      Trang khách (URL tiếng Việt không dấu: /san-pham, /thanh-toan…)
│   ├── api/shop/        API bán hàng: price, checkout, request, search, quote/accept, cron,
│   │                    IPN/return của VNPAY, MoMo, ZaloPay, webhook ngân hàng
│   └── (payload)/       Admin + REST/GraphQL do Payload sinh – không sửa tay
├── features/            Nghiệp vụ, mỗi thư mục = một mảng tính năng (component + logic server)
├── payload/             Cấu hình CMS: collections, globals, phân quyền, admin UI, migrations, seed
├── components/          UI dùng chung toàn site (layout/, ui/)
├── lib/                 Tiện ích không chứa nghiệp vụ
├── config/              Hằng số tĩnh
├── styles/              CSS toàn site
└── types/               Khai báo kiểu bổ sung
```

### Các module nghiệp vụ (`src/features/`)

| Module | File chính | Vai trò |
|---|---|---|
| `catalog` | `queries.ts`, `Catalog.tsx`, `ProductDetail.tsx`, `ProductCard.tsx`, `Favorites.tsx` | Danh mục, sản phẩm, lọc/phân trang phía server, tìm kiếm không dấu |
| `projects` | `queries.ts`, `ProjectCard.tsx` | Dự án tiêu biểu |
| `cart` | `CartDrawer.tsx`, `CartPage.tsx` | Giỏ hàng (state nằm trong `components/layout/Providers.tsx`, lưu localStorage) |
| `checkout` | `pricing.ts`, `priceCart.ts`, `Checkout.tsx` | Tính giá thuần (số hộp, phí ship, coupon, cọc) và tính lại giỏ phía server |
| `orders` | `status.ts`, `service.ts`, `effects.ts`, `OrderClient.tsx` | Máy trạng thái đơn, tạo đơn, tự hủy đơn quá hạn, trừ/trả kho |
| `payments` | `methods.ts`, `availability.ts`, `ledger.ts`, `gateways/*` | Phương thức thanh toán, sổ cái giao dịch, tích hợp cổng |
| `quotes` | `QuoteAccept.tsx` | Khách chấp nhận báo giá B2B ⇒ tạo đơn |
| `leads` | `QuoteModal.tsx`, `Forms.tsx` | Yêu cầu báo giá/đặt mẫu/đặt lịch, liên hệ, newsletter |
| `customers` | `service.ts` | Gộp/tạo khách hàng theo số điện thoại |
| `notifications` | `email.ts` | Email cho khách và nhân viên |
| `viewer-3d` | `surface.ts`, `Viewer3D.tsx`, `parts.tsx` | Xem vật liệu 3D, phòng mẫu, AR |

File `.ts` thuần (không I/O) như `checkout/pricing.ts`, `orders/status.ts`, `viewer-3d/surface.ts` dùng được cả ở client lẫn server và có unit test trong `tests/unit/`.

## 3. Quy tắc phụ thuộc

```
app/  ──►  features/  ──►  lib/, config/
  │            │
  └────────────┴──►  payload/ (collections dùng hàm thuần của features/)
```

- `app/` chỉ ghép nối: không viết logic nghiệp vụ trong route.
- `features/` có thể dùng module `features/` khác (ví dụ `orders/service` gọi `customers/service`), nhưng không import từ `app/`.
- `lib/` và `config/` không import từ `features/`. Ngoại lệ duy nhất: `lib/settings.ts` lọc phương thức thanh toán khả dụng qua `features/payments/availability`.
- Client component không được import file chỉ chạy trên server (`queries.ts`, `service.ts`, `ledger.ts`, `gateways/*`).

## 4. Luồng nghiệp vụ chính

**Đặt hàng** (`POST /api/shop/checkout`)
1. `features/checkout/priceCart.ts` tính lại toàn bộ giá từ DB (không tin giá từ trình duyệt), áp coupon, phí ship, tiền cọc.
2. `features/orders/service.ts › createOrder` tạo mã đơn, gắn khách hàng (`customers/service.ts`), ghi lịch sử trạng thái.
3. Trả về URL thanh toán của cổng (`payments/gateways/*`) hoặc trang đơn hàng (chuyển khoản/COD).

**Ghi nhận thanh toán** (IPN, return URL, webhook ngân hàng)
1. Route xác thực chữ ký của cổng (`gateways/*Verify`).
2. `features/payments/ledger.ts › recordPayment` ghi giao dịch vào collection `payments`. `dedupeKey` là UNIQUE nên cổng gọi lại nhiều lần cũng chỉ ghi một lần.
3. `syncOrderPayments` tính lại số đã trả và chuyển trạng thái đơn theo `orders/status.ts`.

**Hệ quả khi đổi trạng thái đơn** (hook `afterChange` của `payload/collections/Orders.ts`)
- `features/orders/effects.ts`: đơn được chốt ⇒ trừ kho + đếm lượt coupon; đơn bị hủy sau khi chốt ⇒ trả kho + hoàn lượt.
- `features/notifications/email.ts`: gửi email cho khách và nhân viên (không chặn luồng chính).

**Việc định kỳ** (`GET /api/shop/cron`, gọi mỗi 15 phút): hủy đơn chờ thanh toán quá hạn, hết hạn báo giá.

## 5. Dữ liệu và môi trường

| Môi trường | Database | Ảnh upload |
|---|---|---|
| Dev (`pnpm dev`) | `data/greenhabitat.db` (Payload tự đồng bộ schema) | `data/media/` |
| Production local (`./scripts/run.sh prod`) | `data/greenhabitat-prod.db` (chạy migration) | `data/media/` |
| E2E (`pnpm test:e2e`) | `data/e2e.db` (seed lại mỗi lần chạy) | – |
| Integration test | file SQLite tạm trong thư mục tạm của hệ điều hành | – |
| Docker | `/data/greenhabitat.db` trong volume `/data` | `/data/media/` |

Biến môi trường: xem `.env.example`. Hướng dẫn triển khai và cấu hình cổng thanh toán thật: [`deployment.md`](deployment.md).

## 6. Thêm tính năng mới

1. Tạo hoặc mở module trong `src/features/<tên>/`, đặt component và logic server của tính năng ở đó.
2. Nếu cần dữ liệu mới: thêm/sửa collection trong `src/payload/collections/`, rồi `pnpm payload migrate:create <tên>` và `pnpm generate:types`.
3. Thêm route mỏng trong `src/app/(frontend)/` hoặc `src/app/api/shop/`.
4. CSS: thêm file trong `src/styles/` và `@import` vào `index.css` (đặt trước `responsive.css` nếu có responsive riêng).
5. Test: hàm thuần → `tests/unit/`, luồng có DB → `tests/integration/`, giao diện → `tests/e2e/`.
