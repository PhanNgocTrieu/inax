---
name: backend-cms
description: Làm việc với Payload CMS 3 của GreenHabitat – collections, globals, access control, hooks, admin tiếng Việt, migrations, seed và API route handler. Dùng khi thêm/sửa collection hay field, phân quyền nhân viên, viết hook, hoặc viết route trong api/shop.
---

# Backend & CMS – Payload 3

## Cấu hình (`src/payload.config.ts`)
- Admin user = `users`; i18n `vi` (mặc định) + `en`; editor Lexical; `sharp`.
- DB: `sqliteAdapter({ client: { url: DATABASE_URL }, prodMigrations: migrations })` → dev tự push schema, production chạy `src/payload/migrations` khi khởi động.
- `onInit`: nếu `SEED_ON_INIT=1` và chưa có danh mục → `seed(payload)`.
- `email`: `nodemailerAdapter` khi có `SMTP_HOST` (không có ⇒ Payload ghi email ra log). `admin.components.beforeDashboard`: dashboard bán hàng.
- Thứ tự `collections` = thứ tự hiển thị trong admin. Nhóm admin: **Bán hàng** (Orders, Quotes, Requests, Customers, Payments, Coupons) · **Sản phẩm** (Products, Categories, InventoryMovements) · **Nội dung** (Projects, Media) · **Hệ thống** (Users, Settings).

## Collections hiện có
| Slug | Điểm cần biết |
|---|---|
| `products` | Tabs: Thông tin chung / Giá & kho / Phân loại & lọc / Thông số, tài liệu & 3D. `price` (đã VAT, chỉ editor/admin sửa), `oldPrice`, `unit`, `boxM2`, `stock` (tự trừ theo đơn), `sizes[]`, `finishes[]` (chưa phải biến thể), `rooms`, `color`, `badges`, `specs[]`, `documents[]`, `model3d` (.glb), `arModel` (.usdz), `layout`, `searchText` (ẩn, hook tự sinh, không dấu). Đọc công khai khi `published`. |
| `categories` | Phẳng (chưa có `parent`), `order`, `texture`. |
| `projects` | `products` (relationship), `cover`, `gallery`, `location`, `description`. |
| `orders` | Mã `GHyymmddxxxx`; `status` (máy trạng thái – hook chặn bước sai); `items[]` snapshot; `transactions` (join → `payments`); `statusHistory[]`; `paidAmount` (tính từ sổ cái, chỉ admin sửa tay); `customer`, `quote`; cờ ẩn `stockCommitted`, `couponCounted`. |
| `payments` | **Sổ cái chỉ thêm**: `dedupeKey` = `provider:transactionId` UNIQUE; không ai sửa/xóa qua API. |
| `inventory-movements` | Bút toán kho (sale/release/purchase/adjust/return). Tạo thủ công (kho) ⇒ hook cộng vào `products.stock`. |
| `customers` | Tạo/gộp theo SĐT từ đơn & lead (`upsertCustomer`), `type` retail/contractor/architect/dealer, thống kê số đơn/chi tiêu, join đơn/lead/báo giá. |
| `quotes` | Báo giá B2B: hạng mục (SP, SL làm tròn theo hộp, `customPrice` hoặc giá niêm yết − chiết khấu), phí ship, % cọc, hiệu lực, `link` (ảo) gửi khách; trạng thái draft→sent→accepted/expired→converted. |
| `requests` | CRM lead: `type`, `status`, `assignee`, `customer`, `productRefs` (liên kết SP), `source` (trang gửi), join `quotes`. |
| `coupons` | `percent|fixed`, `maxDiscount`, `minSubtotal`, `usageLimit`, `usedCount` (chỉ tăng khi đơn được chốt), `startsAt`, `expiresAt`, `active`. |
| `media` | Ảnh/PDF/ZIP/GLB/USDZ, sizes `thumb/card/large`, `staticDir = MEDIA_DIR || 'media'`. |
| `users` | Nhân viên, `role`: admin / sales / warehouse / editor. |
| Global `settings` | Công ty, phí ship, COD, % cọc, `enabledPayments`, tài khoản VietQR. |

Helpers: `payload/access.ts` (`anyone`, `staff`, `adminOnly`, `hasRole(...)`, `fieldHasRole(...)`, `ROLE_OPTIONS`), `payload/fields.ts` (`slugField()`, `slugify`, `textureField`, options).

## Phân quyền (đã áp dụng – admin luôn được phép)
| Vai trò | Sản phẩm/Danh mục | Đơn hàng | Khách/Lead/Báo giá | Coupon | Dự án/Media | Giao dịch | Kho |
|---|---|---|---|---|---|---|---|
| `sales` | R | R/U | CRUD (xóa: admin) | R | R (upload media) | R | R |
| `warehouse` | R, U `stock` (không sửa được giá) | R/U | – | – | – | – | R/C |
| `editor` | CRUD (trừ xóa SP) | – | – | – | CRUD | – | – |
Đã kiểm thử bằng REST: editor bị 403 ở đơn/khách/coupon; warehouse PATCH `price` bị bỏ qua, `stock` được nhận.

## Hook đang chạy
- `products.beforeChange`: sinh `searchText` (bỏ qua khi `context.skipSearch`).
- `orders.beforeChange`: chặn chuyển trạng thái sai (`canTransition`), ghi `statusHistory` (bỏ qua bằng `context.skipTransitionCheck` – chỉ dùng khi thật cần).
- `orders.afterChange`: `applyOrderEffects` (trừ/trả kho, đếm lượt coupon) + email (`notifyOrderCreated/Status`). `context.skipEffects` / `context.skipNotify` để tắt (seed).
- `requests.afterChange`: email lead cho nhân viên. `quotes.beforeChange`: mã BG, token, tính giá & tổng.
- `inventory-movements.afterChange`: nhập kho thủ công ⇒ cộng `stock`.

## Admin
- `admin.components.beforeDashboard` → `payload/admin/SalesDashboard.tsx`. Thêm/đổi component admin ⇒ `pnpm generate:importmap` và commit `importMap.js`.
- Style admin: `src/app/(payload)/custom.scss` (dùng biến `--theme-elevation-*` để hợp cả sáng/tối).

## Quy trình đổi schema
1. Sửa collection trong `src/payload/collections/*.ts` (label tiếng Việt, `admin.description` khi cần giải thích).
2. `pnpm generate:types` → cập nhật `src/payload-types.ts`.
3. `pnpm payload migrate:create <ten-thay-doi>` → commit file trong `src/payload/migrations/` (và `index.ts`).
4. Cập nhật mapper trong `features/catalog/queries.ts` nếu frontend dùng field mới; cập nhật `seed.ts`.
5. `pnpm generate:importmap` nếu thêm custom admin component.

## Viết route handler trong `app/api/shop/`
- Dùng `payloadClient()` (`@/lib/payload`) và `json()`, `str()` (`@/lib/http`).
- Đọc body bằng `await req.json().catch(() => null)`; **cắt độ dài mọi chuỗi** (`str(v, max)`), whitelist enum.
- Khi dùng `overrideAccess: true` phải tự xác thực: token đơn (`accessToken`), chữ ký cổng TT, API key webhook.
- Lỗi validate trả `422` + `{ error, fieldErrors }` bằng tiếng Việt; lỗi cổng `502/503`.
- Rate-limit: `limited(req, 'checkout' | 'request' | 'lookup' | 'price' | 'quote')` từ `@/lib/http` (bộ nhớ, 1 instance; nhiều instance ⇒ Redis/Cloudflare). `RATE_LIMIT_DISABLED=1` chỉ cho test, không có tác dụng ở production.
- Thứ tự an toàn: kiểm tra mọi thứ (giá, phương thức thanh toán khả dụng…) **trước** khi tạo bản ghi, để không để lại đơn rác.

## Còn lại
- Collection `product-variants` (giá/tồn kho theo size × bề mặt), `shipping-zones`, `brands`, `categories.parent`.
- Nút hành động nhanh trong danh sách đơn (xác nhận COD, bắt đầu giao), in phiếu giao, xuất Excel.
- Plugin 2FA / SSO cho admin; nhật ký truy cập admin.

