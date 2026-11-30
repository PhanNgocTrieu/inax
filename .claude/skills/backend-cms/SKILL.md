---
name: backend-cms
description: Làm việc với Payload CMS 3 của GreenHabitat – collections, globals, access control, hooks, admin tiếng Việt, migrations, seed và API route handler. Dùng khi thêm/sửa collection hay field, phân quyền nhân viên, viết hook, hoặc viết route trong api/shop.
---

# Backend & CMS – Payload 3

## Cấu hình (`web/src/payload.config.ts`)
- Admin user = `users`; i18n `vi` (mặc định) + `en`; editor Lexical; `sharp`.
- DB: `sqliteAdapter({ client: { url: DATABASE_URL }, prodMigrations: migrations })` → dev tự push schema, production chạy `src/migrations` khi khởi động.
- `onInit`: nếu `SEED_ON_INIT=1` và chưa có danh mục → `seed(payload)`.
- Thứ tự `collections` = thứ tự hiển thị trong admin. Nhóm admin: **Bán hàng** (Orders, Requests, Coupons) · **Sản phẩm** (Products, Categories) · **Nội dung** (Projects, Media) · **Hệ thống** (Users, Settings).

## Collections hiện có
| Slug | Điểm cần biết |
|---|---|
| `products` | Tabs: Thông tin chung / Giá & kho / Phân loại & lọc / Thông số & tài liệu. `price` (đã VAT), `oldPrice`, `unit` (m², cái, bộ, m, thùng, hộp), `boxM2`, `stock`, `sizes[]`, `finishes[]` (text hasMany – **chưa phải biến thể**), `rooms`, `color`, `badges`, `specs[]`, `documents[]`, `published`, `featured`, `texture` (JSON). Đọc công khai chỉ khi `published = true`. |
| `categories` | Phẳng (chưa có `parent`), `order`, `texture`. |
| `projects` | `products` (relationship hasMany), `cover`, `gallery`. |
| `orders` | Mã `GHyymmddxxxx`, `status`, `items[]` (snapshot tên/giá), `payments[]` (lịch sử giao dịch, readOnly), `paidAmount`, `amountDue`, `accessToken` (ẩn), `vat{}`. Chỉ tạo qua API checkout (`overrideAccess`). Xóa: admin. |
| `requests` | CRM mini: `type` quote/sample/visit/contact/newsletter, `status` new→contacted→quoted→won/lost, `assignee`. `products` đang là **text tự do**. |
| `coupons` | `percent|fixed`, `maxDiscount`, `minSubtotal`, `usageLimit`, `usedCount`, `expiresAt`, `active`. Mã tự upper-case. |
| `media` | Upload ảnh/PDF/ZIP, sizes `thumb 400 / card 900 / large 1800`, `staticDir = MEDIA_DIR || 'media'`. |
| `users` | `auth: true`, `role`: admin / sales / editor. Chỉ admin đổi role. |
| Global `settings` | Công ty, phí ship, COD, % cọc, `enabledPayments`, tài khoản VietQR. Đọc công khai, chỉ admin sửa. |

Helpers: `collections/access.ts` (`anyone`, `staff` = mọi user đăng nhập, `adminOnly`), `collections/fields.ts` (`slugField()` tự sinh slug bỏ dấu, `textureField`, `ROOM_OPTIONS`, `COLOR_OPTIONS`).

## ⚠️ Vấn đề đã biết
1. **Phân quyền thô:** `staff` = bất kỳ ai đăng nhập ⇒ biên tập viên sửa được đơn hàng, mã giảm giá. Cần RBAC theo vai trò (xem bảng dưới).
2. Không có hook nghiệp vụ: không trừ kho, không kiểm tra chuyển trạng thái đơn hợp lệ, không ghi lịch sử thay đổi trạng thái.
3. `Requests.products` là text → không chuyển báo giá thành đơn được.
4. Chưa có email adapter (quên mật khẩu admin, xác nhận đơn).

## RBAC đề xuất
| Vai trò | Sản phẩm/Danh mục | Đơn hàng | Yêu cầu (CRM) | Coupon | Nội dung | Users/Settings |
|---|---|---|---|---|---|---|
| `admin` | CRUD | CRUD | CRUD | CRUD | CRUD | CRUD |
| `sales` | R | R/U (trạng thái, ghi chú) | R/U | R | R | – |
| `warehouse` (mới) | R, U `stock` | R, U `processing→shipping` | – | – | – | – |
| `editor` | CRUD (trừ giá?) | – | – | – | CRUD | – |
Viết dạng `const hasRole = (...roles) : Access => ({ req }) => roles.includes(req.user?.role)` trong `access.ts`; field-level `access.update` cho `price`, `status`.

## Quy trình đổi schema
1. Sửa collection trong `src/collections/*.ts` (label tiếng Việt, `admin.description` khi cần giải thích).
2. `pnpm generate:types` → cập nhật `src/payload-types.ts`.
3. `pnpm payload migrate:create <ten-thay-doi>` → commit file trong `src/migrations/` (và `index.ts`).
4. Cập nhật mapper trong `lib/data.ts` nếu frontend dùng field mới; cập nhật `seed.ts`.
5. `pnpm generate:importmap` nếu thêm custom admin component.

## Viết route handler trong `app/(frontend)/api/shop/`
- Dùng `getP()` và `json()` từ `_util.ts`.
- Đọc body bằng `await req.json().catch(() => null)`; **cắt độ dài mọi chuỗi** (`str(v, max)`), whitelist enum.
- Khi dùng `overrideAccess: true` phải tự xác thực: token đơn (`accessToken`), chữ ký cổng TT, API key webhook.
- Lỗi validate trả `422` + `{ error, fieldErrors }` bằng tiếng Việt; lỗi cổng `502/503`.
- Thêm rate-limit (chưa có) cho `request`, `checkout`, `tra-cuu`.

## Hook nên thêm (theo thứ tự ưu tiên)
- `orders.beforeChange`: kiểm tra máy trạng thái (xem `sales-oms`), ghi `statusHistory[]` (ai, lúc nào).
- `orders.afterChange`: khi `paid|deposit_paid|pending_confirm` → trừ/giữ kho, gửi email/ZNS, revalidate.
- `products.afterChange`: `revalidatePath('/san-pham/' + slug)` thay vì chờ ISR 60s; cập nhật `searchText` (bỏ dấu).
- `requests.afterChange`: thông báo Zalo/Telegram cho sales khi có lead mới.
