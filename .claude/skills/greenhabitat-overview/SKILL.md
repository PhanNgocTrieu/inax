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

## Trạng thái (cập nhật 01/12/2026, nhánh `feat/hoan-thien-du-an`)
| Giai đoạn | Trạng thái |
|---|---|
| 1. Prototype UI tĩnh (`/index.html`, `/assets`) | ✅ Đã duyệt, chỉ tham khảo |
| 2. Web thật `web/` (Next.js + Payload, SQLite, cổng mô phỏng) | ✅ |
| 3a. Nền tảng an toàn: vá phụ thuộc, sổ cái thanh toán, tồn kho, máy trạng thái, RBAC, rate-limit, email | ✅ (còn PostgreSQL + R2: chưa có môi trường để kiểm thử) |
| 3b. Vận hành bán hàng: khách hàng, báo giá B2B → đơn, dashboard admin, cron hủy đơn treo | ✅ (còn biến thể có giá riêng, vùng vận chuyển, Zalo ZNS) |
| 4. SEO, đo lường, Bộ Công Thương, ra mắt | 🟡 SEO kỹ thuật xong (canonical, JSON-LD, sitemap); còn GA4/Pixel, pháp lý |
| 5. 3D / phòng mẫu / AR | ✅ bản đầu (procedural + model-viewer); còn cảnh phòng GLB, đăng nhập khách/OTP |

Đặc tả gốc: `docs/TINH-NANG.md`. Hướng dẫn chạy/triển khai: `web/README.md`.

## Stack
Next.js **16.4.6** (App Router, Turbopack) · React 19.2 · Payload CMS **3.93** (admin `/admin`, REST `/api/*`, GraphQL) · SQLite qua `@payloadcms/db-sqlite` (dev & demo) → PostgreSQL (production, kế hoạch) · sharp 0.35.6 · three 0.183 + @react-three/fiber 9 + drei 10 + @google/model-viewer 4.4 · @payloadcms/email-nodemailer · Vitest + Playwright · Docker standalone.

> ⚠️ `web/AGENTS.md`: Next.js 16 khác dữ liệu huấn luyện. **Đọc `web/node_modules/next/dist/docs/` trước khi viết code Next.** `params`/`searchParams` là `Promise`.

## Bản đồ mã nguồn
```
/                         Prototype tĩnh (index.html, assets/) – CHỈ THAM KHẢO
docs/TINH-NANG.md         Đặc tả UI/UX + tính năng + mô hình dữ liệu mục tiêu
web/
  src/app/(frontend)/     Website khách hàng (server components + ISR 60s)
    api/shop/*            API: price, checkout, request, search, products, quote/accept, cron, mock-pay,
                          IPN/return các cổng, bank-webhook
    tra-cuu/route.ts      Tra cứu đơn (mã đơn + SĐT) → redirect tới /dat-hang/[code]?t=token
    tex/[key]/route.ts    Ảnh texture SVG theo spec (cache 1 năm, spec được làm sạch)
    bao-gia/[code]        Khách xem & chấp nhận báo giá B2B · du-an/[slug] · yeu-thich
  src/app/(payload)/      Admin + REST/GraphQL do Payload sinh – không sửa tay (trừ custom.scss)
  src/collections/        Orders, Quotes, Requests, Customers, Payments (sổ cái), Coupons, Products, Categories,
                          InventoryMovements, Projects, Media, Users (+ access.ts: RBAC, fields.ts)
  src/globals/Settings.ts Cài đặt: công ty, phí ship, COD, % cọc, phương thức TT bật, tài khoản nhận tiền
  src/lib/pricing.ts      ❤ Hàm thuần: normalizeQty (theo hộp), phí ship, coupon, cọc, máy trạng thái đơn
  src/lib/shop.ts         ❤ Lõi bán hàng: priceCart, createOrder, upsertCustomer, recordPayment (sổ cái),
                          expireStaleOrders, payMethodAvailable
  src/lib/orderEffects.ts Trừ/trả kho + đếm lượt coupon theo trạng thái đơn (hook Orders)
  src/lib/notify.ts       Email: xác nhận đơn/thanh toán cho khách, đơn & lead mới cho nhân viên
  src/lib/rateLimit.ts    Rate-limit trong bộ nhớ · src/lib/localStore.ts  store localStorage cho useSyncExternalStore
  src/lib/three/surface.ts Hàm thuần 3D: đọc kích thước viên, PBR theo bề mặt, sinh kiểu lát
  src/lib/payments/       vnpay.ts · momo.ts · zalopay.ts · vietqr.ts
  src/lib/data.ts         Truy vấn cho frontend + DTO (ProductView…), getCatalogPage (lọc/phân trang server),
                          getHomeData, searchWhere (tìm không dấu qua products.searchText)
  src/lib/texture.ts      Bộ vẽ bề mặt vật liệu bằng SVG (placeholder khi chưa có ảnh)
  src/lib/constants.ts    ROOMS, COLORS, PRICE_RANGES, PROVINCES, PAY_INFO, ORDER_STATUS_VI
  src/components/         UI client: Providers (giỏ hàng/toast/modal context), Header, Catalog, ProductDetail, Checkout…
  src/components/three/   Viewer3D (tải lười) + parts (tấm mẫu, lát sàn, phòng mẫu, thiết bị vệ sinh)
  src/components/admin/   SalesDashboard (đầu trang /admin)
  src/seed/               data.json + seed.ts (demo nhỏ, idempotent) · large.ts (`pnpm seed:large`, dữ liệu giả tất định)
  src/migrations/         Migration Payload (production chạy tự động khi khởi động)
  tests/int               Vitest: pricing, sales (DB tạm), payments (chữ ký), surface (3D) – 35 test
  tests/e2e               Playwright desktop + mobile: shop, admin – 18 test
```

## Quy ước chung
- **Ngôn ngữ:** UI, label admin, thông báo lỗi → **tiếng Việt**. Comment trong mã nguồn (TS/JS, CSS, Dockerfile, .env, shell) và tên biến/hàm → **tiếng Anh**. URL → tiếng Việt không dấu (`/san-pham`, `/thanh-toan`).
- **Tiền:** số nguyên VND, đã gồm VAT. Format bằng `fmt()` (`components/format.ts` hoặc `lib/shop.ts`). Không dùng float cho tiền; số lượng (m²) làm tròn 2 chữ số.
- **Giá luôn tính lại phía server** (`priceCart`). Không bao giờ tin giá/tổng từ trình duyệt.
- **Truy cập dữ liệu nội bộ** từ route handler dùng `overrideAccess: true` → phải tự kiểm tra quyền/token trong handler.
- **Đổi schema** (collection/field) ⇒ `pnpm payload migrate:create <tên>` + `pnpm generate:types` và commit cả hai.
- **Không sửa** `src/payload-types.ts`, `src/app/(payload)/admin/importMap.js` bằng tay (sinh tự động).
- Định dạng: **thụt lề 4 dấu cách** cho mọi file (`.prettierrc.json` + `.editorconfig` ở gốc repo, `.vscode/settings.json` đặt tabSize 4). Format: `web/node_modules/.bin/prettier --write <file>` (bỏ qua file sinh tự động trong `.prettierignore`). Comment `eslint-disable-next-line` trong JSX phải nằm ngay trên dòng cần tắt, kiểm tra lại sau khi format. Typecheck `./node_modules/.bin/tsc --noEmit` và `pnpm lint` đều sạch (1 cảnh báo cũ ở `lib/texture.ts`).
- React Compiler lint đang bật: không setState đồng bộ trong effect, không tạo component trong render, không sửa giá trị trả về từ hook, không gọi `Date.now()` trong thân component.
- Commit theo skill `git` (đứng tên pntrieu, không ghi attribution Claude).

## Chạy nhanh
```bash
cd web && pnpm install && cp .env.example .env   # điền PAYLOAD_SECRET, SEED_ADMIN_PASSWORD
pnpm seed && pnpm dev                              # http://localhost:3000 · /admin
pnpm seed:large                                    # (tuỳ chọn) +300 SP, 400 đơn, 120 khách… dữ liệu giả
pnpm test:int && pnpm test:e2e                     # e2e tự chạy server riêng ở cổng 3301 (dừng pnpm dev trước)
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
| Commit / PR | `git` |
| Ghi nhận kết quả mỗi prompt | `reports` |
