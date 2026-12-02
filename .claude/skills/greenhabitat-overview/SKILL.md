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
| 1. Prototype UI tĩnh (`archive/prototype/`) | ✅ Đã duyệt, chỉ tham khảo |
| 2. Web thật ở gốc repo (Next.js + Payload, SQLite, cổng mô phỏng) | ✅ |
| 3a. Nền tảng an toàn: vá phụ thuộc, sổ cái thanh toán, tồn kho, máy trạng thái, RBAC, rate-limit, email | ✅ (còn PostgreSQL + R2: chưa có môi trường để kiểm thử) |
| 3b. Vận hành bán hàng: khách hàng, báo giá B2B → đơn, dashboard admin, cron hủy đơn treo | ✅ (còn biến thể có giá riêng, vùng vận chuyển, Zalo ZNS) |
| 4. SEO, đo lường, Bộ Công Thương, ra mắt | 🟡 SEO kỹ thuật xong (canonical, JSON-LD, sitemap); còn GA4/Pixel, pháp lý |
| 5. 3D / phòng mẫu / AR | ✅ bản đầu (procedural + model-viewer); còn cảnh phòng GLB, đăng nhập khách/OTP |

Đặc tả gốc: `docs/features.md`. Hướng dẫn chạy/triển khai: `docs/deployment.md`.

## Stack
Next.js **16.4.6** (App Router, Turbopack) · React 19.2 · Payload CMS **3.93** (admin `/admin`, REST `/api/*`, GraphQL) · SQLite qua `@payloadcms/db-sqlite` (dev & demo) → PostgreSQL (production, kế hoạch) · sharp 0.35.6 · three 0.183 + @react-three/fiber 9 + drei 10 + @google/model-viewer 4.4 · @payloadcms/email-nodemailer · Vitest + Playwright · Docker standalone.

> ⚠️ `AGENTS.md`: Next.js 16 khác dữ liệu huấn luyện. **Đọc `node_modules/next/dist/docs/` trước khi viết code Next.** `params`/`searchParams` là `Promise`.

## Bản đồ mã nguồn
App Next.js + Payload nằm ở **gốc repo** (không còn thư mục `web/`). Kiến trúc: `docs/sa/solution-architecture.md` · thiết kế chi tiết (module, dữ liệu, API, luồng): `docs/sdd/` · quyết định: `docs/adr/`.
```
src/
  app/                      CHỈ chứa route (file mỏng, gọi sang features/)
    (frontend)/             Website khách (server components + ISR 60s): san-pham, du-an, gio-hang, thanh-toan,
                            dat-hang, bao-gia/[code], yeu-thich, lien-he, tra-cuu (route), tex/[key] (SVG texture)
    (payload)/              Admin + REST/GraphQL do Payload sinh – không sửa tay (trừ custom.scss)
    api/shop/*              API bán hàng: price, checkout, request, search, products, quote/accept, cron,
                            mock-pay, IPN/return các cổng, bank-webhook (URL /api/shop/... không đổi)
  features/                 Nghiệp vụ – mỗi thư mục gồm component + logic server của mảng đó
    catalog/                queries.ts (ProductView, getCatalogPage lọc/phân trang server, getHomeData,
                            searchWhere không dấu) · Catalog, ProductCard, ProductDetail, Favorites
    projects/               queries.ts (getProject/s) · ProjectCard
    cart/                   CartDrawer, CartPage (state giỏ nằm trong components/layout/Providers)
    checkout/               ❤ pricing.ts (hàm thuần: normalizeQty theo hộp, phí ship, coupon, cọc)
                            ❤ priceCart.ts (tính lại giá phía server) · Checkout.tsx
    orders/                 ❤ status.ts (máy trạng thái, ORDER_STATUS_VI) · service.ts (createOrder,
                            expireStaleOrders, orderUrl) · effects.ts (trừ/trả kho, đếm coupon) · OrderClient
    payments/               ❤ ledger.ts (recordPayment sổ cái, syncOrderPayments) · availability.ts
                            (mockAllowed, payMethodAvailable) · methods.ts (PayMethod, PAY_INFO)
                            gateways/ vnpay · momo · zalopay · vietqr · sig (so sánh chữ ký)
    quotes/                 QuoteAccept (khách chấp nhận báo giá B2B)
    leads/                  QuoteModal (popup yêu cầu báo giá/mẫu/lịch), Forms (liên hệ, newsletter)
    customers/              service.ts (upsertCustomer theo SĐT)
    notifications/          email.ts (xác nhận đơn/thanh toán cho khách; đơn & lead mới cho nhân viên)
    viewer-3d/              surface.ts (hàm thuần 3D) · Viewer3D (tải lười) · parts (tấm mẫu, lát sàn, phòng, TBVS)
  payload/                  Backend CMS
    collections/            Orders, Quotes, Requests, Customers, Payments (sổ cái), Coupons, Products, Categories,
                            InventoryMovements, Projects, Media, Users
    globals/Settings.ts     Công ty, phí ship, COD, % cọc, phương thức TT bật, tài khoản nhận tiền
    access.ts · fields.ts   RBAC 4 vai trò · slugField/slugify, textureField
    admin/SalesDashboard    Bảng điều khiển bán hàng đầu trang /admin
    migrations/             Migration (production chạy tự động khi khởi động; migrationDir trong payload.config)
    seed/                   data.json + seed.ts (demo, idempotent) · large.ts (`pnpm seed:large`, giả lập tất định)
  payload.config.ts · payload-types.ts (sinh tự động)
  components/layout/        Header, Footer, Providers (giỏ hàng/toast/modal/yêu thích context), Chrome (Reveal, Fab)
  components/ui/            Sprite + Icon, Crumbs
  lib/                      Tiện ích chung, không chứa nghiệp vụ: format (fmt, fmtVnd, num) · http (json, str,
                            limited, siteUrl, clientIp) · payload (payloadClient) · settings (getSettings,
                            fetchSettings, publicSettings) · media · rateLimit · localStore · texture (SVG)
  config/constants.ts       ROOMS, COLORS, PRICE_RANGES, PROVINCES
  styles/                   index.css @import theo thứ tự cascade: base, header, home, product-card, …, responsive
tests/unit · tests/integration · tests/e2e · tests/helpers     Vitest (35 test) · Playwright desktop + mobile (18 test)
scripts/run.sh              Chạy dev/prod/seed/test/prototype/docker
data/                       (gitignore) SQLite dev/prod/e2e, media upload, bản sao lưu
docs/                       features.md (yêu cầu) · sa/ (kiến trúc) · adr/ (quyết định) · sdd/ (thiết kế) · deployment.md
archive/prototype/          Prototype HTML tĩnh – CHỈ THAM KHẢO, không deploy
```
Quy tắc phụ thuộc: `app → features → lib/config`; `payload/collections` được dùng các hàm thuần trong `features/*`;
`lib/` không import từ `features/` (ngoại lệ: `lib/settings.ts` lọc phương thức thanh toán khả dụng).

## Quy ước chung
- **Ngôn ngữ:** UI, label admin, thông báo lỗi → **tiếng Việt**. Comment trong mã nguồn (TS/JS, CSS, Dockerfile, .env, shell) và tên biến/hàm → **tiếng Anh**. URL → tiếng Việt không dấu (`/san-pham`, `/thanh-toan`).
- **Tiền:** số nguyên VND, đã gồm VAT. Format bằng `fmt()` / `fmtVnd()` trong `lib/format.ts`. Không dùng float cho tiền; số lượng (m²) làm tròn 2 chữ số.
- **Giá luôn tính lại phía server** (`priceCart`). Không bao giờ tin giá/tổng từ trình duyệt.
- **Truy cập dữ liệu nội bộ** từ route handler dùng `overrideAccess: true` → phải tự kiểm tra quyền/token trong handler.
- **Đổi schema** (collection/field) ⇒ `pnpm payload migrate:create <tên>` + `pnpm generate:types` và commit cả hai.
- **Không sửa** `src/payload-types.ts`, `src/app/(payload)/admin/importMap.js` bằng tay (sinh tự động).
- Định dạng: **thụt lề 4 dấu cách** cho mọi file (`.prettierrc.json` + `.editorconfig` ở gốc repo, `.vscode/settings.json` đặt tabSize 4). Format: `node_modules/.bin/prettier --write <file>` (bỏ qua file sinh tự động trong `.prettierignore`). Comment `eslint-disable-next-line` trong JSX phải nằm ngay trên dòng cần tắt, kiểm tra lại sau khi format. Typecheck `./node_modules/.bin/tsc --noEmit` và `pnpm lint` đều sạch (1 cảnh báo cũ ở `lib/texture.ts`).
- React Compiler lint đang bật: không setState đồng bộ trong effect, không tạo component trong render, không sửa giá trị trả về từ hook, không gọi `Date.now()` trong thân component.
- Commit theo skill `git` (đứng tên pntrieu, không ghi attribution Claude).

## Chạy nhanh
```bash
pnpm install && cp .env.example .env   # điền PAYLOAD_SECRET, SEED_ADMIN_PASSWORD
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
