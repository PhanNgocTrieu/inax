# SDD 01 – Thiết kế module

[← Mục lục SDD](README.md)

## 1. Cấu trúc repo

```
inax/
├── src/                    Mã nguồn ứng dụng (mục 2)
├── tests/                  unit/ · integration/ · e2e/ · helpers/
├── scripts/run.sh          Chạy dev / prod / seed / test / prototype / docker
├── data/                   (gitignore) SQLite dev/prod/e2e, ảnh upload, bản sao lưu
├── docs/                   features · sa/ · adr/ · sdd/ · deployment
├── archive/prototype/      Prototype HTML tĩnh – chỉ tham khảo, không deploy
├── public/                 File tĩnh phục vụ nguyên trạng
├── Dockerfile · docker-compose.yml
├── next.config.ts · tsconfig.json · eslint.config.mjs · vitest.config.mts · playwright.config.ts
└── .env.example            Danh sách biến môi trường (05 – mục 4)
```

## 2. Cấu trúc `src/`

```
src/
├── app/                 Route – càng mỏng càng tốt: đọc params, gọi features/, trả JSX/JSON
│   ├── (frontend)/      Trang khách (URL tiếng Việt không dấu)
│   ├── api/shop/        API bán hàng, IPN/return của cổng, webhook ngân hàng, cron
│   └── (payload)/       Admin + REST/GraphQL do Payload sinh – không sửa tay (trừ custom.scss)
├── features/            Nghiệp vụ, mỗi thư mục = một mảng tính năng (component + logic server)
├── payload/             Cấu hình CMS: collections, globals, access, fields, admin, migrations, seed
├── components/          UI dùng chung toàn site: layout/ (Header, Footer, Providers, Chrome), ui/ (Icon, Crumbs)
├── lib/                 Tiện ích không chứa nghiệp vụ
├── config/              Hằng số tĩnh (ROOMS, COLORS, PRICE_RANGES, PROVINCES)
├── styles/              index.css @import 17 file theo thứ tự cascade
├── types/               Khai báo kiểu bổ sung (model-viewer)
├── payload.config.ts    Cấu hình Payload: collections, DB adapter, email, i18n, onInit
└── payload-types.ts     Sinh tự động bằng `pnpm generate:types` – không sửa tay
```

## 3. Quy tắc phụ thuộc

```mermaid
flowchart LR
    app["app/"] --> features["features/"]
    app --> components["components/"]
    features --> lib["lib/ · config/"]
    components --> lib
    features --> components
    payload["payload/<br/>collections, hooks"] --> features
    app --> payload
    lib -. "ngoại lệ duy nhất:<br/>settings.ts → payments/availability" .-> features
```

1. `app/` chỉ ghép nối, không chứa logic nghiệp vụ.
2. `features/` được dùng module `features/` khác (ví dụ `orders/service` → `customers/service`) nhưng **không** import từ `app/`.
3. `lib/` và `config/` không import `features/`, trừ `lib/settings.ts`.
4. `payload/collections` chỉ dùng **hàm thuần** hoặc service của `features/` trong hook (`orders/status`, `orders/effects`, `checkout/pricing`, `notifications/email`).
5. Client component (`'use client'`) **không** import file chỉ chạy server: `*/queries.ts`, `*/service.ts`, `payments/ledger.ts`, `payments/gateways/*`, `lib/payload.ts`. File thuần dùng được cả hai phía: `checkout/pricing.ts`, `orders/status.ts`, `payments/methods.ts`, `viewer-3d/surface.ts`, `lib/format.ts`, `config/constants.ts`.

## 4. Module nghiệp vụ (`src/features/`)

Ký hiệu: **S** = chỉ chạy server · **C** = client component · **P** = hàm thuần dùng được cả hai phía.

### 4.1 `catalog` – danh mục & sản phẩm

| File | Loại | Giao diện công khai | Trách nhiệm |
|---|---|---|---|
| `queries.ts` | S | `getCategories`, `getProducts`, `getProduct(slug)`, `getHomeData`, `parseCatalogQuery(searchParams)`, `getCatalogPage(query)`, `searchWhere(q)`, `searchProducts(q, limit)`, `getProductsByIds(ids)`, `toProduct`, `toCat`, kiểu `ProductView`, `CatView`, `CatalogQuery`, `CATALOG_PAGE_SIZE = 12` | Đọc DB, chuyển document Payload thành DTO gọn cho client (không lộ trường nội bộ), lọc/phân trang server |
| `Catalog.tsx` | C | `Catalog` | Trang danh sách: bộ lọc ghi lên URL, ngăn kéo lọc trên mobile |
| `ProductCard.tsx` | C | `ProductCard`, `HomeTabs`, `toAdd` | Thẻ sản phẩm, thêm nhanh vào giỏ, tab trang chủ |
| `ProductDetail.tsx` | C | `Gallery`, `BuyBox`, `Accordion` | Ảnh, chọn size/bề mặt, máy tính diện tích, thêm giỏ, tab 3D (tải lười) |
| `Favorites.tsx` | C | `Favorites` | Đọc id yêu thích từ localStorage → `GET /api/shop/products?ids=` |

### 4.2 `projects` – dự án tiêu biểu

| File | Loại | Giao diện | Trách nhiệm |
|---|---|---|---|
| `queries.ts` | S | `getProjects`, `getProject(slug)`, `toProject`, `ProjectView` | Đọc dự án kèm sản phẩm đã dùng |
| `ProjectCard.tsx` | – | `ProjectCard` | Thẻ dự án |

### 4.3 `cart` – giỏ hàng

| File | Loại | Giao diện | Trách nhiệm |
|---|---|---|---|
| `CartDrawer.tsx` | C | `CartDrawer`, `LineItem`, `ShipBar` | Ngăn kéo giỏ, thanh "mua thêm X để miễn phí giao hàng" |
| `CartPage.tsx` | C | `CartPage` | Trang giỏ, mã giảm giá, "gửi giỏ để nhận báo giá" |

State giỏ hàng nằm trong `components/layout/Providers.tsx` (context `useShop()`), lưu localStorage khóa `gh_cart_v2`; yêu thích lưu khóa `gh_favs`. Mỗi dòng chỉ chứa định danh + số lượng; giá hiển thị lấy từ `POST /api/shop/price`.

### 4.4 `checkout` – tính giá & thanh toán

| File | Loại | Giao diện | Trách nhiệm |
|---|---|---|---|
| `pricing.ts` | P | `normalizeQty`, `boxesFor`, `shippingFee`, `couponDiscount`, `depositAmount`, kiểu `ShipMethod`, `FeeSettings`, `CouponLike` | Toàn bộ phép tính tiền và số lượng, không I/O ([05 – mục 1](05-cross-cutting.md#1-thuật-toán-tính-giá)) |
| `priceCart.ts` | S | `priceCart(payload, lines, { ship, coupon, pay })`, `CartLine` | Tính lại giỏ từ DB: sản phẩm còn bán, số lượng, coupon, phí ship, COD, phương thức khả dụng, tiền cọc |
| `Checkout.tsx` | C | `Checkout` | Form 3 khối (người nhận, giao hàng, thanh toán), hiển thị lỗi từng trường, gọi `price` và `checkout` |

### 4.5 `orders` – đơn hàng

| File | Loại | Giao diện | Trách nhiệm |
|---|---|---|---|
| `status.ts` | P | `OrderStatus`, `ORDER_TRANSITIONS`, `canTransition`, `COMMITTED_STATUSES`, `isCommitted`, `statusAfterPayment`, `pendingTtlMinutes`, `ORDER_STATUS_VI` | Máy trạng thái đơn |
| `service.ts` | S | `newOrderCode`, `createOrder`, `expireStaleOrders`, `orderUrl` | Tạo đơn (mã, token, gắn khách, lịch sử trạng thái), tự hủy đơn quá hạn |
| `effects.ts` | S | `applyOrderEffects(payload, order, req)` | Trừ/trả kho, đếm/hoàn lượt coupon theo trạng thái |
| `OrderClient.tsx` | C | `AutoRefresh`, `MockGateway` | Trang đơn tự làm mới khi chờ chuyển khoản; nút cổng mô phỏng |

### 4.6 `payments` – thanh toán

| File | Loại | Giao diện | Trách nhiệm |
|---|---|---|---|
| `methods.ts` | P | `PayMethod`, `ONLINE_GATEWAYS`, `PAY_METHODS`, `PAY_INFO` | Danh sách phương thức, tên và mô tả hiển thị |
| `availability.ts` | S | `mockAllowed()`, `payMethodAvailable(pay)` | Cổng online khả dụng khi có khóa hoặc được phép mô phỏng |
| `ledger.ts` | S | `recordPayment(payload, code, p)`, `syncOrderPayments(payload, orderId)`, `PaymentResult` | Điểm ghi tiền duy nhất ([ADR-004](../adr/004-payment-ledger.md)) |
| `gateways/vnpay.ts` | S | `vnpayEnabled`, `vnpayUrl`, `vnpayVerify` | Ký URL HMAC-SHA512, xác thực IPN/return |
| `gateways/momo.ts` | S | `momoEnabled`, `momoCreate`, `momoVerify` | Gọi API create (HMAC-SHA256), xác thực IPN/return |
| `gateways/zalopay.ts` | S | `zalopayEnabled`, `zalopayCreate`, `zalopayVerify` | Tạo đơn (MAC key1), xác thực callback (MAC key2) |
| `gateways/vietqr.ts` | P | `vietqrImage` | URL ảnh QR `img.vietqr.io` có số tiền + nội dung = mã đơn |
| `gateways/sig.ts` | S | `safeEqual(a, b)` | So sánh chữ ký thời gian hằng (`timingSafeEqual`) |

### 4.7 Các module còn lại

| Module | File | Giao diện | Trách nhiệm |
|---|---|---|---|
| `quotes` | `QuoteAccept.tsx` (C) | `QuoteAccept` | Khách chọn cọc / chuyển khoản đủ, gọi `POST /api/shop/quote/accept`. Logic tính báo giá nằm ở hook của collection `Quotes` |
| `leads` | `QuoteModal.tsx` (C), `Forms.tsx` (C) | `QuoteModal`, `QuoteButton`, `sendRequest`, `ContactForm`, `NewsletterForm` | Popup báo giá/mẫu/lịch dùng chung một khung; form liên hệ, bản tin; honeypot `website` |
| `customers` | `service.ts` (S) | `upsertCustomer(payload, c)` | Tìm hoặc tạo khách theo SĐT; chỉ điền trường còn trống, không ghi đè |
| `notifications` | `email.ts` (S) | `notifyOrderCreated`, `notifyOrderStatus`, `notifyLead` | Email cho khách và `NOTIFY_EMAILS`; gọi không chờ (`void`) để không chặn luồng chính |
| `viewer-3d` | `surface.ts` (P), `Viewer3D.tsx` (C), `parts.tsx` (C) | `parseTileSize`, `finishPBR`, `layoutTiles`, `defaultLayout`, `tilesPerM2`, `fixtureKindOf`; `Viewer3D`; `TiledPlane`, `SampleTile`, `Fixture`… | Hình học lát gạch (thẳng, so le, xương cá), vật liệu PBR, cảnh phòng mẫu, model-viewer/AR |

## 5. Module hạ tầng

### 5.1 `src/payload/`

| Thành phần | Nội dung |
|---|---|
| `collections/*.ts` | 12 collection – [02 – Thiết kế dữ liệu](02-data-design.md) |
| `globals/Settings.ts` | Cài đặt website |
| `access.ts` | `anyone`, `staff`, `adminOnly`, `hasRole(...roles)`, `fieldHasRole(...roles)`, `ROLE_OPTIONS` |
| `fields.ts` | `slugField`, `slugify` (bỏ dấu tiếng Việt), `textureField`, `ROOM_OPTIONS`, `COLOR_OPTIONS` |
| `admin/SalesDashboard.tsx` | Bảng điều khiển doanh số đầu trang `/admin` (đăng ký qua `admin.components.beforeDashboard`) |
| `migrations/` | Migration SQLite; production tự chạy khi khởi động |
| `seed/` | `index.ts` + `data.json` (dữ liệu mẫu, idempotent), `large.ts` (dữ liệu giả tất định) |

### 5.2 `src/lib/`

| File | Giao diện | Ghi chú |
|---|---|---|
| `payload.ts` | `payloadClient()` | Lấy instance Payload dùng chung (S) |
| `settings.ts` | `fetchSettings(payload)`, `getSettings()` (có `cache`), `publicSettings(s)`, `PublicSettings` | `publicSettings` chỉ trả trường an toàn cho client và lọc phương thức thanh toán khả dụng |
| `http.ts` | `siteUrl(req)`, `clientIp(req)`, `json(data, status)`, `str(v, max)`, `limited(req, kind)` | Tiện ích route handler |
| `rateLimit.ts` | `rateLimit`, `LIMITS`, `tooMany` | Cửa sổ trượt trong bộ nhớ |
| `format.ts` | `fmtVnd`, `num`, `fmt` | Định dạng tiền, số kiểu Việt Nam (P) |
| `media.ts` | `mediaUrl` | URL ảnh theo cỡ |
| `texture.ts` | `texture`, `textureKey`, `textureSvgFromKey`, `sanitizeSpec`, `bgImage` | Sinh texture SVG vật liệu; phục vụ qua `/tex/[key]` |
| `localStore.ts` | `createLocalStore(key, fallback)`, `hydratedStore` | Store localStorage dùng với `useSyncExternalStore` |

## 6. Trang và chế độ render

| URL | File | Render | Dữ liệu |
|---|---|---|---|
| `/` | `(frontend)/page.tsx` | ISR 60 s | `getHomeData` |
| `/san-pham` | `san-pham/page.tsx` | Động (theo `searchParams`) | `parseCatalogQuery` → `getCatalogPage` |
| `/san-pham/[slug]` | `san-pham/[slug]/page.tsx` | ISR 60 s, `generateMetadata` | `getProduct`, JSON-LD `Product`, `BreadcrumbList` |
| `/du-an`, `/du-an/[slug]` | `du-an/…` | ISR 60 s, `generateStaticParams` | `getProjects`, `getProject` |
| `/gioi-thieu`, `/lien-he`, `/chinh-sach` | | ISR 60 s | `getSettings` |
| `/gio-hang`, `/thanh-toan`, `/yeu-thich` | | Client (dữ liệu trong localStorage) | API `price`, `checkout`, `products` |
| `/thanh-toan/mo-phong` | | Động; 404 khi `mockAllowed()` sai | Cổng mô phỏng |
| `/dat-hang/[code]?t=` | | `force-dynamic` | Đơn + token; QR chuyển khoản; tự làm mới |
| `/dat-hang/loi` | | Tĩnh | Lỗi thanh toán (chữ ký sai, không tìm thấy đơn) |
| `/bao-gia/[code]?t=` | | `force-dynamic` | Báo giá + token |
| `/tai-khoan` | | Tĩnh | Form tra cứu đơn |
| `/tra-cuu` | `tra-cuu/route.ts` | Route handler | Mã + SĐT → chuyển hướng tới trang đơn có token |
| `/tex/[key]` | `tex/[key]/route.ts` | Route handler, cache 1 năm | SVG texture |
| `/sitemap.xml` | `sitemap.ts` | ISR 3600 s | Sản phẩm, dự án, trang tĩnh |
| `/admin`, `/api/*`, `/api/graphql` | `(payload)/…` | Payload | – |

Layout `(frontend)/layout.tsx` nạp `@/styles/index.css`, `Providers` (giỏ, yêu thích, toast, modal báo giá), `Header`, `Footer`, nút nổi Zalo/Gọi.

## 7. Thêm tính năng mới

1. Tạo hoặc mở `src/features/<tên>/`; đặt component và logic server của tính năng ở đó.
2. Cần dữ liệu mới: thêm/sửa collection trong `src/payload/collections/`, đăng ký trong `payload.config.ts`, chạy `pnpm payload migrate:create <tên>` và `pnpm generate:types`, cập nhật [02](02-data-design.md).
3. Thêm route mỏng trong `src/app/(frontend)/` hoặc `src/app/api/shop/`; endpoint mới ghi vào [03](03-api-design.md).
4. CSS: thêm file trong `src/styles/` và `@import` vào `index.css` (trước `responsive.css` nếu có responsive riêng).
5. Test: hàm thuần → `tests/unit/`, luồng có DB → `tests/integration/`, giao diện → `tests/e2e/`.
