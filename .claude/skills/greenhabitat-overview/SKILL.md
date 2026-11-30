---
name: greenhabitat-overview
description: Điểm vào cho mọi công việc trên dự án GreenHabitat (website bán vật liệu xây dựng – Next.js 16 + Payload CMS 3). Đọc đầu tiên để nắm bối cảnh kinh doanh, bản đồ mã nguồn, quy ước, và biết nên mở skill chuyên môn nào tiếp theo.
---

# GreenHabitat – Bối cảnh dự án

## Khách hàng & sản phẩm
- **Doanh nghiệp:** CÔNG TY TNHH THƯƠNG MẠI TNT THỊNH PHÁT – thương hiệu **GreenHabitat**, showroom 267 Thái Văn Lung, Hòa Xuân, Đà Nẵng.
- **Ngành:** phân phối vật liệu xây dựng & hoàn thiện nội thất: gạch ốp lát, đá tự nhiên/nhân tạo, sàn gỗ & SPC, thiết bị vệ sinh, tấm ốp, sơn & vật liệu hoàn thiện.
- **Hai nhóm khách:**
  - **B2C – chủ nhà:** xem mẫu, tính số lượng, đặt mẫu miễn phí, mua online, phần lớn trên điện thoại, quen chat Zalo.
  - **B2B – nhà thầu, kiến trúc sư, chủ đầu tư:** cần báo giá theo khối lượng, giá riêng, đặt cọc, xuất VAT, hồ sơ CO/CQ, CAD/texture.
- **Mô hình:** "showroom online": **thu lead** (báo giá / đặt mẫu / đặt lịch) quan trọng ngang với **bán online**. Mỗi trang luôn có cả "Mua ngay" lẫn "Nhận báo giá".

## Trạng thái (12/2026)
| Giai đoạn | Trạng thái |
|---|---|
| 1. Prototype UI tĩnh (`/index.html`, `/assets`) | ✅ Đã duyệt, chỉ để tham khảo, không phát triển tiếp |
| 2. Web thật `web/` (Next.js + Payload, SQLite, cổng thanh toán mô phỏng) | ✅ Chạy được, dữ liệu mẫu 18 sản phẩm |
| 3. Thanh toán thật, vận chuyển, thông báo ZNS/email | ⏳ |
| 4. SEO, đo lường, đăng ký Bộ Công Thương, ra mắt | ⏳ |
| 5. Tài khoản nhà thầu + bảng giá, blog, xem vật liệu 3D/phòng mẫu | ⏳ |

Đặc tả gốc: `docs/TINH-NANG.md`. Hướng dẫn chạy/triển khai: `web/README.md`.

## Stack
Next.js **16.4.1** (App Router, Turbopack) · React 19.2 · Payload CMS **3.93** (admin `/admin`, REST `/api/*`, GraphQL) · SQLite qua `@payloadcms/db-sqlite` (dev & demo) → PostgreSQL (production, kế hoạch) · sharp · Vitest + Playwright · Docker standalone.

> ⚠️ `web/AGENTS.md`: Next.js 16 khác dữ liệu huấn luyện. **Đọc `web/node_modules/next/dist/docs/` trước khi viết code Next.** `params`/`searchParams` là `Promise`.

## Bản đồ mã nguồn
```
/                         Prototype tĩnh (index.html, assets/) – CHỈ THAM KHẢO
docs/TINH-NANG.md         Đặc tả UI/UX + tính năng + mô hình dữ liệu mục tiêu
web/
  src/app/(frontend)/     Website khách hàng (server components + ISR 60s)
    api/shop/*            API bán hàng: price, checkout, request, mock-pay, IPN/return các cổng, bank-webhook
    tra-cuu/route.ts      Tra cứu đơn (mã đơn + SĐT) → redirect tới /dat-hang/[code]?t=token
  src/app/(payload)/      Admin + REST/GraphQL do Payload sinh – không sửa tay (trừ custom.scss)
  src/collections/        Orders, Requests, Coupons, Products, Categories, Projects, Media, Users (+ access.ts, fields.ts)
  src/globals/Settings.ts Cài đặt: công ty, phí ship, COD, % cọc, phương thức TT bật, tài khoản nhận tiền
  src/lib/shop.ts         ❤ Lõi bán hàng: priceCart, newOrderCode, recordPayment
  src/lib/payments/       vnpay.ts · momo.ts · zalopay.ts · vietqr.ts
  src/lib/data.ts         Truy vấn cho frontend + mapper Product→ProductView (DTO gửi xuống client)
  src/lib/texture.ts      Bộ vẽ bề mặt vật liệu bằng SVG (placeholder khi chưa có ảnh)
  src/lib/constants.ts    ROOMS, COLORS, PRICE_RANGES, PROVINCES, PAY_INFO, ORDER_STATUS_VI
  src/components/         UI client: Providers (giỏ hàng/toast/modal context), Header, Catalog, ProductDetail, Checkout…
  src/seed/               data.json + seed.ts (idempotent)
  src/migrations/         Migration Payload (production chạy tự động khi khởi động)
  tests/                  int (vitest) + e2e (playwright – hiện là boilerplate, cần viết lại)
```

## Quy ước chung
- **Ngôn ngữ:** UI, label admin, thông báo lỗi, comment → **tiếng Việt**. Tên biến/hàm → tiếng Anh. URL → tiếng Việt không dấu (`/san-pham`, `/thanh-toan`).
- **Tiền:** số nguyên VND, đã gồm VAT. Format bằng `fmt()` (`components/format.ts` hoặc `lib/shop.ts`). Không dùng float cho tiền; số lượng (m²) làm tròn 2 chữ số.
- **Giá luôn tính lại phía server** (`priceCart`). Không bao giờ tin giá/tổng từ trình duyệt.
- **Truy cập dữ liệu nội bộ** từ route handler dùng `overrideAccess: true` → phải tự kiểm tra quyền/token trong handler.
- **Đổi schema** (collection/field) ⇒ `pnpm payload migrate:create <tên>` + `pnpm generate:types` và commit cả hai.
- **Không sửa** `src/payload-types.ts`, `src/app/(payload)/admin/importMap.js` bằng tay (sinh tự động).
- Prettier: `web/.prettierrc.json`. Typecheck: `./node_modules/.bin/tsc --noEmit` (đang sạch).

## Chạy nhanh
```bash
cd web && pnpm install && cp .env.example .env   # điền PAYLOAD_SECRET, SEED_ADMIN_PASSWORD
pnpm seed && pnpm dev                              # http://localhost:3000 · /admin
```
Nếu chạy cổng khác 3000, đặt `NEXT_PUBLIC_SITE_URL` khớp cổng, nếu không redirect sau đặt hàng/thanh toán sẽ trỏ sai (`siteUrl()` ưu tiên biến env).

## Chọn skill theo việc
| Việc | Skill |
|---|---|
| Trải nghiệm người dùng, định hướng sản phẩm, design system | `ux-product` |
| Trang/component React, CSS, SEO | `frontend` |
| Collection, access control, hook, admin Payload | `backend-cms` |
| Thiết kế DB đầy đủ, dữ liệu giả, chuyển PostgreSQL | `database` |
| Đơn hàng, giá, tồn kho, mã giảm giá, báo giá→đơn, báo cáo | `sales-oms` |
| VNPAY / MoMo / ZaloPay / VietQR / SePay | `payments` |
| Mô hình 3D, xem vật liệu trong phòng, AR | `product-3d` |
| Kiến trúc, bảo mật, ADR, lộ trình kỹ thuật | `solution-architect` |
| Kiểm thử thủ công/tự động | `qa-testing` |
| Docker, môi trường, deploy, backup | `devops` |
| Ghi nhận kết quả mỗi prompt | `reports` |
