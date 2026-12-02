# SDD 02 – Thiết kế dữ liệu

[← Mục lục SDD](README.md)

Dữ liệu được định nghĩa bằng **Payload collection** trong `src/payload/collections/`. Payload sinh bảng SQL, trang admin, REST/GraphQL và kiểu TypeScript (`src/payload-types.ts`) từ cùng một cấu hình. Không tạo bảng bằng SQL tay.

Quy ước chung:
- Tiền: **số nguyên VND, đã gồm VAT**. Số lượng: tối đa 2 chữ số thập phân (m², m).
- Thời gian lưu UTC; hiển thị và mã nghiệp vụ dùng giờ Việt Nam (UTC+7).
- Mã nghiệp vụ: đơn `GH` + `yymmdd` + 4 số ngẫu nhiên (ví dụ `GH2612021234`); báo giá `BG` + `yymmdd` + 4 số.
- Mọi collection có sẵn `id`, `createdAt`, `updatedAt`.

## 1. Sơ đồ quan hệ (ERD)

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : "category"
    MEDIA ||--o{ PRODUCTS : "images, model3d, arModel, documents"
    PRODUCTS ||--o{ INVENTORY_MOVEMENTS : "product"
    PROJECTS }o--o{ PRODUCTS : "products"
    CUSTOMERS ||--o{ ORDERS : "customer"
    CUSTOMERS ||--o{ REQUESTS : "customer"
    CUSTOMERS ||--o{ QUOTES : "customer"
    REQUESTS ||--o{ QUOTES : "request"
    REQUESTS }o--o{ PRODUCTS : "productRefs"
    QUOTES |o--o| ORDERS : "order / quote"
    QUOTES ||--|{ QUOTE_ITEMS : "items"
    ORDERS ||--|{ ORDER_ITEMS : "items"
    ORDERS ||--o{ STATUS_HISTORY : "statusHistory"
    ORDERS ||--o{ PAYMENTS : "order"
    ORDER_ITEMS }o--|| PRODUCTS : "product"
    QUOTE_ITEMS }o--|| PRODUCTS : "product"
    USERS ||--o{ REQUESTS : "assignee"
    USERS ||--o{ INVENTORY_MOVEMENTS : "by"

    ORDERS {
        text code UK
        select status
        int total
        int amountDue
        int paidAmount
        text accessToken
        bool stockCommitted
        bool couponCounted
    }
    PAYMENTS {
        text orderCode
        text provider
        int amount
        select status
        text transactionId
        text dedupeKey UK
        json raw
    }
    CUSTOMERS {
        text phone UK
        select type
        int orderCount
        int totalSpent
    }
    PRODUCTS {
        text slug UK
        int price
        select unit
        number boxM2
        number stock
        text searchText
        bool published
    }
```

`ORDER_ITEMS`, `QUOTE_ITEMS`, `STATUS_HISTORY` là field `array` (Payload lưu ở bảng con `orders_items`, `quotes_items`, `orders_status_history`).

## 2. Từ điển dữ liệu

Cột "Ràng buộc": **R** = bắt buộc, **U** = unique, **I** = có index, **RO** = chỉ đọc trong admin, **H** = ẩn khỏi admin.

### 2.1 `products` – Sản phẩm

| Trường | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `name` | text | R | Tên sản phẩm |
| `slug` | text | R, U | Sinh từ tên (bỏ dấu), dùng trong URL `/san-pham/<slug>` |
| `category` | → categories | R | Danh mục |
| `sku`, `brand`, `origin` | text | | Mã, thương hiệu, xuất xứ |
| `description` | textarea | | Mô tả |
| `images` | → media (nhiều) | | Ảnh sản phẩm |
| `price` | number | R | Đơn giá theo `unit`, đã VAT. Chỉ admin và `editor` sửa được |
| `oldPrice` | number | | Giá gốc khi đang giảm |
| `unit` | select | mặc định `m²` | `m²`, `cái`, `bộ`, `m`, `thùng`, `hộp` |
| `boxM2` | number | | Số m²/hộp – bán theo bội số hộp |
| `stock` | number | mặc định 0 | Tồn kho tổng hợp (có thể âm = đặt chờ về) |
| `sizes`, `finishes` | text (nhiều) | | Kích thước, bề mặt để khách chọn (chưa có giá riêng – xem [ADR-005](../adr/005-inventory-movements.md)) |
| `rooms` | select (nhiều) | | Không gian: phòng tắm, bếp, phòng khách, ngoài trời |
| `color` | select | | Nhóm màu để lọc |
| `badges` | select (nhiều) | | Mới, Bán chạy, Ưu đãi, Cao cấp, Thủ công |
| `specs[]` | array `{label, value}` | | Thông số kỹ thuật |
| `model3d`, `arModel` | → media | | `.glb` và `.usdz` cho xem 3D/AR |
| `layout` | select | | Kiểu lát 3D: `straight`, `offset`, `herringbone` |
| `documents[]` | array `{title, file→media}` | | Catalogue, CO/CQ, CAD |
| `texture` | group | | Tham số texture SVG procedural |
| `published` | checkbox | mặc định true | Khách chỉ thấy sản phẩm đã xuất bản |
| `featured` | checkbox | | Nổi bật trên trang chủ |
| `searchText` | text | I, H | Chuỗi không dấu: tên, SKU, thương hiệu, xuất xứ, bề mặt, danh mục – sinh bằng hook |

### 2.2 `categories`, `projects`, `media`

| Collection | Trường chính |
|---|---|
| `categories` | `name` (R), `slug` (R, U), `short`, `image` → media, `order` (sắp xếp), `texture` |
| `projects` | `name` (R), `slug` (R, U), `type`, `year`, `area`, `location`, `materials`, `products` → products (nhiều), `cover`, `gallery` → media, `description`, `texture` |
| `media` | upload: `alt`; lưu tại `MEDIA_DIR` (mặc định `data/media`); nhận ảnh, PDF, ZIP, `.glb`, `.usdz`; tự tạo cỡ `thumb` 400, `card` 900, `large` 1800 px |

### 2.3 `orders` – Đơn hàng

| Trường | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `code` | text | R, U, I, RO | `GHyymmddxxxx` |
| `status` | select | I, mặc định `pending_payment` | Xem [04 – máy trạng thái](04-flows.md#6-máy-trạng-thái-đơn-hàng) |
| `paymentMethod` | select | | `vnpay`, `momo`, `zalopay`, `card`, `bank`, `deposit`, `cod` |
| `shippingMethod` | select | | `dn` (nội thành Đà Nẵng), `tinh` (tỉnh khác), `pickup` (nhận tại showroom) |
| `customerName`, `customerPhone` | text | R | Snapshot người nhận |
| `customerEmail` | email | | |
| `province`, `ward`, `address`, `note` | text | | Địa chỉ giao, ghi chú |
| `vat` | group `{enabled, company, taxCode, address}` | | Thông tin xuất hóa đơn |
| `items[]` | array | R | `product` →, `name` (R), `size`, `finish`, `unit`, `unitPrice` (R), `qty` (R), `lineTotal` (R) – **snapshot tại lúc bán** |
| `subtotal` | number | R | Σ `lineTotal` |
| `discount`, `couponCode` | number, text | | Giảm giá theo coupon |
| `shippingFee` | number | | |
| `total` | number | R | `subtotal − discount + shippingFee` |
| `amountDue` | number | | Số tiền phải trả ngay (cọc hoặc toàn bộ) |
| `paidAmount` | number | RO | Tính lại từ sổ cái `payments` – không sửa tay |
| `transactions` | join → payments | | Hiển thị giao dịch của đơn |
| `statusHistory[]` | array `{from, to, by, at}` | | Ghi tự động mỗi lần đổi trạng thái |
| `customer` | → customers | | Gắn theo SĐT |
| `quote` | → quotes | RO | Đơn tạo từ báo giá |
| `internalNote` | textarea | | Ghi chú nội bộ |
| `accessToken` | text | H | 32 ký tự hex – cho phép khách xem trang đơn |
| `stockCommitted`, `couponCounted` | checkbox | H | Cờ chống trừ kho / đếm coupon hai lần |

### 2.4 `payments` – Sổ cái giao dịch

| Trường | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `order` | → orders | R, I | |
| `orderCode` | text | R, I | Lưu kèm để tìm nhanh |
| `provider` | text | R | `vnpay`, `momo`, `zalopay`, `bank`, `mock-<cổng>` |
| `amount` | number | R | VND |
| `status` | select | R | `success`, `failed`, `refunded` |
| `transactionId` | text | R | Mã giao dịch của cổng/ngân hàng |
| `dedupeKey` | text | R, **U**, I | `<provider>:<transactionId>` – chống ghi trùng |
| `raw` | json | | Dữ liệu gốc cổng gửi về (đối soát) |

Không ai sửa hoặc xóa được (`update`, `delete` luôn `false`).

### 2.5 `inventory-movements` – Bút toán kho

| Trường | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `product` | → products | R, I | |
| `qty` | number | R | Dương = nhập, âm = xuất |
| `reason` | select | R | `sale`, `release` (hủy đơn trả kho), `purchase`, `adjust`, `return` |
| `orderCode` | text | | Đơn liên quan |
| `note` | text | | |
| `by` | → users | | Tự gán người tạo |

Không sửa/xóa được. Tạo tay trong admin ⇒ hook cộng `qty` vào `products.stock`; tạo từ đơn hàng (`context.fromOrder`) thì `effects.ts` đã tự cập nhật `stock`.

### 2.6 `customers` – Khách hàng

| Trường | Kiểu | Ràng buộc | Mô tả |
|---|---|---|---|
| `name` | text | R | |
| `phone` | text | R, **U**, I | Khóa nhận diện khách |
| `email` | email | | |
| `type` | select | mặc định `retail` | `retail`, `contractor`, `architect`, `dealer` |
| `company`, `taxCode`, `address`, `note` | text | | |
| `orderCount`, `totalSpent` | number | | Cộng dồn khi tạo đơn |
| `orders`, `requests`, `quotes` | join | | Lịch sử của khách |

### 2.7 `requests` – Báo giá & liên hệ (lead)

| Trường | Kiểu | Mô tả |
|---|---|---|
| `type` | select (R) | `quote`, `sample`, `visit`, `contact`, `newsletter` |
| `status` | select, mặc định `new` | `new`, `contacted`, `quoted`, `won`, `lost` |
| `assignee` | → users | Nhân viên phụ trách |
| `customer` | → customers | |
| `quotes` | join → quotes | Báo giá lập từ lead |
| `name`, `phone`, `email`, `customerType`, `projectType`, `topic` | text | |
| `products` | text | Mô tả sản phẩm quan tâm (tự do) |
| `productRefs` | → products (nhiều) | Sản phẩm liên kết (tối đa 50) |
| `area`, `timeline`, `visitDate`, `address`, `note` | | Chi tiết yêu cầu |
| `source` | text, RO | Trang khách gửi form |
| `internalNote` | textarea | |

### 2.8 `quotes` – Báo giá B2B

| Trường | Kiểu | Mô tả |
|---|---|---|
| `code` | text (U, I) | `BGyymmddxxxx`, sinh khi tạo |
| `status` | select, mặc định `draft` | `draft`, `sent`, `accepted`, `expired`, `converted` |
| `validUntil` | date | Mặc định 14 ngày sau khi tạo |
| `link` | text (RO) | `<site>/bao-gia/<code>?t=<token>` để sales gửi khách |
| `request`, `customer`, `order` | → | Lead gốc, khách, đơn đã tạo |
| `customerName`, `customerPhone` (R), `customerEmail`, `projectName` | | |
| `items[]` | array | `product` →, `size`, `finish`, `qty`, `customPrice` (giá riêng), `unitPrice`, `lineTotal`, `name`, `unit` (RO) |
| `discountPercent` | number | Chiết khấu chung khi không có `customPrice` |
| `shippingFee` | number | |
| `depositPercent` | number, mặc định 30 | |
| `subtotal`, `total` | number (RO) | Hook tính lại mỗi lần lưu |
| `terms`, `internalNote` | textarea | |
| `accessToken` | text (H) | 24 ký tự hex |

### 2.9 `coupons` – Mã giảm giá

| Trường | Kiểu | Mô tả |
|---|---|---|
| `code` | text (R, U) | Tự viết hoa |
| `type` | select | `percent` hoặc `fixed` |
| `value` | number (R) | % hoặc số tiền |
| `maxDiscount` | number | Trần giảm cho loại % |
| `minSubtotal` | number | Đơn tối thiểu |
| `usageLimit`, `usedCount` | number | Lượt tối đa, lượt đã dùng (đếm khi đơn chốt) |
| `startsAt`, `expiresAt` | date | Thời gian hiệu lực |
| `active` | checkbox | |

### 2.10 `users` – Nhân viên

`auth: true` (email + mật khẩu do Payload quản lý), `name`, `role` (R): `admin`, `sales`, `warehouse`, `editor`, mặc định `sales`. Chỉ admin đổi được `role`.

### 2.11 Global `settings` – Cài đặt website

| Nhóm | Trường | Mặc định |
|---|---|---|
| Công ty | `legalName`, `taxCode`, `address`, `hotline`, `zalo`, `email`, `hours`, `mapEmbed`, `mapLink`, `brands` | Tên & địa chỉ công ty |
| Bán hàng | `freeShipThreshold` | 5 000 000 |
| | `innerCityFee` / `provinceFee` | 150 000 / 450 000 |
| | `codLimit` | 20 000 000 |
| | `depositPercent` | 30 |
| | `enabledPayments` | Các phương thức đang bật |
| Tài khoản nhận tiền | `bankCode`, `bankName`, `bankAccount`, `bankAccountName` | Dùng cho VietQR |

Ai cũng đọc được (website cần), nhưng phía client chỉ nhận phần `publicSettings()`. Chỉ admin sửa.

## 3. Ma trận phân quyền

Hàm phân quyền trong `src/payload/access.ts`. `hasRole(...)` luôn cho phép admin. Khách (không đăng nhập) chỉ đọc qua REST những gì ghi "công khai"; mọi thao tác của khách đi qua `/api/shop/*`.

| Collection | Đọc | Tạo | Sửa | Xóa |
|---|---|---|---|---|
| products | công khai (chỉ `published`), nhân viên: tất cả | admin, editor | admin, editor, warehouse (`price`: chỉ admin, editor) | admin |
| categories, projects | công khai | admin, editor | admin, editor | admin, editor |
| media | công khai | admin, editor, sales | admin, editor | admin, editor |
| orders | admin, sales, warehouse | admin, sales | admin, sales, warehouse | admin |
| payments | admin, sales | admin | **không ai** | **không ai** |
| inventory-movements | admin, sales, warehouse | admin, warehouse | **không ai** | **không ai** |
| customers | admin, sales | admin, sales | admin, sales | admin |
| requests | admin, sales | admin, sales | admin, sales | admin |
| quotes | admin, sales | admin, sales | admin, sales | admin |
| coupons | admin, sales | admin | admin | admin |
| users | mọi nhân viên | admin | admin hoặc chính mình (`role`: chỉ admin) | admin |
| settings (global) | công khai | – | admin | – |

## 4. Hook và hành vi tự động

| Collection | Hook | Hành vi |
|---|---|---|
| orders | `beforeChange` | Chặn chuyển trạng thái sai `ORDER_TRANSITIONS` (lỗi 400 tiếng Việt), thêm dòng `statusHistory` với người thực hiện (email nhân viên hoặc `context.actor`) |
| orders | `afterChange` | `applyOrderEffects()` (kho + coupon); email `notifyOrderCreated` / `notifyOrderStatus` không chờ |
| quotes | `beforeChange` | Tạo `code`, `accessToken`, `validUntil` khi tạo; tính lại `name`, `unit`, `qty` (theo hộp), `unitPrice` (`customPrice` hoặc giá × (1 − chiết khấu)), `lineTotal`, `subtotal`, `total` |
| requests | `afterChange` | Lead mới ⇒ `notifyLead()` gửi email nhân viên |
| products | `beforeChange` | Sinh `searchText` không dấu |
| inventory-movements | `beforeChange` / `afterChange` | Gán `by`; bút toán tay ⇒ cộng vào `products.stock` |
| coupons | field hook | Viết hoa `code` |

Cờ `context` dùng để điều khiển hook:

| Cờ | Tác dụng |
|---|---|
| `skipEffects` | Bỏ qua kho/coupon/email (seed dữ liệu giả, lần cập nhật cờ trong chính `effects.ts`) |
| `skipNotify` | Không gửi email (seed lead) |
| `skipTransitionCheck` | Bỏ qua máy trạng thái (chỉ dùng cho công cụ sửa dữ liệu) |
| `skipSearch` | Không tính lại `searchText` khi chỉ cập nhật `stock` |
| `fromOrder` | Bút toán kho sinh từ đơn – hook không cộng `stock` lần nữa |
| `actor` | Tên tác nhân ghi vào `statusHistory` khi không có người dùng (cổng thanh toán, tự động hết hạn) |

## 5. Index

| Đã có | Mục đích |
|---|---|
| `products.slug` (U), `categories.slug` (U), `projects.slug` (U) | Trang chi tiết |
| `products.searchText` | Tìm kiếm không dấu (`like`) |
| `orders.code` (U), `orders.status` | Tra cứu đơn, lọc theo trạng thái, cron |
| `payments.dedupeKey` (U), `payments.order`, `payments.orderCode` | Idempotency, tính `paidAmount` |
| `inventory-movements.product` | Lịch sử kho theo sản phẩm |
| `customers.phone` (U) | Gộp khách |
| `quotes.code` (U) | Trang báo giá |

Đề xuất khi chuyển PostgreSQL ([ADR-002](../adr/002-sqlite-to-postgresql.md)): `products(category, published)`, GIN `pg_trgm` trên `searchText`, `orders(customerPhone, code)`, `orders(status, createdAt)`, `requests(status, createdAt)`.

## 6. Migration và dữ liệu mẫu

| Migration | Nội dung |
|---|---|
| `20261112_182750_initial` | Schema ban đầu |
| `20261130_184016_sales_ledger_customers_quotes` | Thêm payments, customers, quotes, inventory-movements; chuyển dữ liệu thanh toán cũ sang sổ cái |
| `20261130_191134_product_3d_fields` | Trường 3D của sản phẩm (`model3d`, `arModel`, `layout`) |

- Dev (`pnpm dev`): Payload tự đồng bộ schema (push). Production: chạy migration khi khởi động (`prodMigrations`).
- Đổi collection/field ⇒ `pnpm payload migrate:create <tên>` + `pnpm generate:types`, commit cả hai.
- DB tạo bằng push **không** chạy được migration từ đầu. Giả lập production: DB trống + `NODE_ENV=production pnpm payload migrate`, hoặc `./scripts/run.sh prod`.
- `pnpm seed`: 6 danh mục, 18 sản phẩm, 6 dự án, tài khoản admin từ `SEED_ADMIN_*` (idempotent).
- `pnpm seed:large`: dữ liệu giả tất định (300 SP, 120 khách, 400 đơn, 250 lead, 80 báo giá), bị chặn trên production trừ khi `ALLOW_FAKE_DATA=1`.

## 7. Dữ liệu theo môi trường

| Môi trường | Database | Ảnh upload |
|---|---|---|
| Dev (`pnpm dev`) | `data/greenhabitat.db` | `data/media/` |
| Production cục bộ (`./scripts/run.sh prod`) | `data/greenhabitat-prod.db` | `data/media/` |
| E2E (`pnpm test:e2e`) | `data/e2e.db`, seed lại mỗi lần chạy | – |
| Integration test | file SQLite tạm trong thư mục tạm của hệ điều hành | – |
| Docker | `/data/greenhabitat.db` trong volume `/data` | `/data/media/` |
