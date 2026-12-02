---
name: database
description: Thiết kế cơ sở dữ liệu hoàn chỉnh cho GreenHabitat (sản phẩm–biến thể–tồn kho, khách hàng & bảng giá, đơn–thanh toán–giao hàng, báo giá/CRM, nội dung, 3D), bộ dữ liệu giả để phát triển trước khi có DB thật, và lộ trình SQLite → PostgreSQL. Dùng khi thêm bảng/collection, viết seed/fixtures, tối ưu truy vấn, hoặc chuẩn bị chuyển DB.
---

# Database – GreenHabitat

## Hiện trạng (01/12/2026)
- SQLite file (`DATABASE_URL=file:./data/greenhabitat.db`) qua `@payloadcms/db-sqlite` (libsql). Payload tự sinh bảng: mỗi collection 1 bảng, field `array` → bảng con `<collection>_<field>`, `hasMany` text/select → `<collection>_texts` / `<collection>_<field>`, relationship → `<collection>_rels`.
- Migrations: `20261112_182750_initial` → `20261130_184016_sales_ledger_customers_quotes` (tạo payments/customers/quotes/inventory_movements, **chuyển dữ liệu** `orders_payments` cũ sang sổ cái) → `20261130_191134_product_3d_fields`. Đã kiểm thử: chuỗi đầy đủ trên DB trống, và migration số 2 trên bản sao DB cũ.
- Đã có so với đặc tả: **Payment (sổ cái), Customer, Quote, InventoryMovement**. Còn thiếu: **Variant, PriceTier/PriceOverride, ShippingZone, Brand, Address, CouponRedemption** (lượt coupon hiện đếm bằng `usedCount` + cờ `couponCounted` trên đơn).
- Seed: `pnpm seed` (demo 6 DM/18 SP/6 dự án, nối dự án ↔ SP theo tên vật liệu, bù `searchText`) và `pnpm seed:large` (bên dưới).
- DB tự tạo bằng chế độ "push" của dev (`pnpm dev`) **không** chạy được `payload migrate` từ đầu (bảng đã tồn tại). Muốn giả lập production: DB trống + `NODE_ENV=production pnpm payload migrate`.

## Nguyên tắc
1. **Thiết kế qua Payload collection** (không tạo bảng SQL tay) để admin, access control, migration và types luôn đồng bộ. SQL thô chỉ cho báo cáo/index.
2. Tiền = **integer VND**; số lượng = `numeric(12,2)`; thời gian = UTC, hiển thị giờ VN.
3. **Snapshot** dữ liệu tại thời điểm bán (tên, SKU, đơn giá) vào dòng đơn; không join ngược để tính lại.
4. Thanh toán là **sổ cái chỉ thêm** (append-only), unique `(provider, transaction_id)` để chống ghi trùng.
5. Tồn kho thay đổi qua **bút toán** (`inventory_movements`), `stock` là số tổng hợp.
6. Mã nghiệp vụ dễ đọc: đơn `GHyymmddxxxx`, báo giá `BGyymmddxxxx`, SKU `GH-<DM>-<NNNN>-<SIZE>-<FIN>`.

## Mô hình mục tiêu (ERD rút gọn)
```
brands(id, name, slug, logo, country)
categories(id, name, slug, parent_id→categories, image, order, texture)
products(id, name, slug, category_id, brand_id, origin, unit, box_m2?, description, rooms[], color, badges[],
         specs[], documents[], images[], model3d_id→media, material_maps{albedo,normal,roughness}, tile_size_mm{w,h},
         search_text, published, featured, seo{title,description,image})
product_variants(id, product_id, sku UNIQUE, size, finish, price, old_price, cost_price, weight_kg,
                 box_m2, stock_on_hand, stock_reserved, lead_time_days, active)
inventory_movements(id, variant_id, qty(+/-), reason: purchase|sale|reserve|release|adjust|return, ref_type, ref_id, by_user, at)
price_tiers(id, name: retail|contractor|dealer, discount_percent)
price_overrides(id, tier_id, variant_id|category_id, price|discount_percent)
customers(id, name, phone UNIQUE, email, type: retail|contractor|architect|dealer, tier_id, company, tax_code,
          zalo_id, note, user_account?)   -- khách hàng tách biệt khỏi users (nhân viên)
addresses(id, customer_id, label, province, ward, line, is_default)
shipping_zones(id, name, provinces[], fee, free_threshold, eta_text)
orders(id, code UNIQUE, customer_id?, status, payment_method, shipping_method, zone_id, snapshot khách+địa chỉ,
       vat{}, subtotal, discount, coupon_code, shipping_fee, total, amount_due, paid_amount, access_token,
       quote_id?, assignee_id→users, status_history[], internal_note, created_at)
order_items(order_id, variant_id, product_id, name, sku, size, finish, unit, unit_price, qty, line_total)
payments(id, order_id, provider, method, amount, status: pending|success|failed|refunded, transaction_id,
         raw JSON, created_at)   UNIQUE(provider, transaction_id)
shipments(id, order_id, carrier, tracking_code, status, items[], shipped_at, delivered_at)
requests(id, type, status, assignee_id, customer_id?, name, phone, email, products→product_variants[]?, area,
         timeline, visit_date, address, note, internal_note, source{utm, page})
quotes(id, code UNIQUE, request_id?, customer_id, items[] (variant, qty, unit_price, discount), valid_until,
       status: draft|sent|accepted|expired|converted, order_id?)
coupons(id, code UNIQUE, type, value, max_discount, min_subtotal, usage_limit, used_count, category_ids[],
        tier_ids[], starts_at, expires_at, active)
coupon_redemptions(coupon_id, order_id, customer_phone, at)  UNIQUE(coupon_id, order_id)
projects(id, name, slug, type, year, area, location, materials, products[], cover, gallery[], description)
posts(id, title, slug, cover, content(lexical), tags[], published_at)        -- blog giai đoạn 5
media(id, file, alt, mime: image|pdf|zip|model/gltf-binary|model/vnd.usdz+zip, sizes)
users(id, email, name, role: admin|sales|warehouse|editor)
settings (global)
```
**Index cần có:** `products(slug)`, `products(category_id, published)`, `products(search_text)` (Postgres: `pg_trgm` GIN), `product_variants(sku)`, `orders(code)`, `orders(customer_phone, code)`, `orders(status, created_at)`, `payments(provider, transaction_id)` unique, `requests(status, created_at)`.

**Ánh xạ sang Payload:** mỗi bảng trên = 1 collection; `order_items`, `status_history`, `specs` giữ là field `array`; `payments`, `inventory_movements`, `coupon_redemptions`, `product_variants` nên là **collection riêng** (cần unique index, truy vấn độc lập, báo cáo). Trong admin, hiển thị variant như tab "Biến thể" bằng field `join` của Payload 3 (`type: 'join', collection: 'product-variants', on: 'product'`).

## Bộ dữ liệu giả (trước khi có DB/dữ liệu thật)
Mục tiêu: đủ lớn để test hiệu năng lọc/phân trang/báo cáo, **tất định** (cùng seed → cùng dữ liệu) để test ổn định.

| Thực thể | Số lượng | Ghi chú sinh dữ liệu |
|---|---|---|
| brands | 10 | Tên giả trung tính (không dùng tên hãng thật khi chưa xác nhận phân phối) |
| categories | 6 cha + ~24 con | Giữ 6 slug hiện tại làm cha |
| products | 300 | Tên = loại + bộ sưu tập + màu; `texture` sinh từ bảng spec trong `data.json` |
| product_variants | ~900 | size × finish; giá lệch ±0–20% theo size; 10% hết hàng |
| customers | 120 | 70% retail, 20% contractor, 10% architect/dealer; SĐT `09xxxxxxxx` giả, email `@example.com` |
| orders | 400 | 6 tháng gần nhất; phân bố trạng thái thực tế (completed 55%, shipping 10%, pending 10%, failed 8%, cancelled 7%, …); 1–6 dòng/đơn |
| payments | ~450 | Khớp trạng thái đơn; vài giao dịch trùng để test idempotency |
| requests | 250 | quote 40%, sample 30%, visit 15%, contact 10%, newsletter 5% |
| quotes | 80 | 40% chuyển thành đơn |
| projects | 20 | liên kết 3–8 sản phẩm |
| coupons | 8 | gồm mã hết hạn, hết lượt, theo danh mục |

**Đã hiện thực: `pnpm seed:large`** (`src/payload/seed/large.ts`, chạy sau `pnpm seed`):
- PRNG mulberry32 với `SEED` (mặc định 2026) ⇒ **tất định** (đã kiểm: 2 lần chạy cho cùng dấu vân tay dữ liệu).
- 300 SP (6 danh mục, texture sinh theo loại), 120 khách (70% lẻ), 400 đơn trong 6 tháng (phân bố trạng thái thực tế, giao dịch khớp trạng thái, có giao dịch thất bại), 250 lead, 80 báo giá, 14 dự án. Quy mô đơn hợp lý (AOV ~85 triệu, ~4 tỷ/tháng).
- Tên ghép họ + đệm + tên, SĐT `09…` sinh từ chỉ số, email `@example.com`, thương hiệu "Thương hiệu A…" (không dùng tên hãng thật).
- Đơn mẫu tạo với `context.skipEffects` (không trừ kho, không gửi email), lead với `skipNotify`.
- Chặn khi `NODE_ENV=production` trừ khi `ALLOW_FAKE_DATA=1` (bản demo). Chạy lại: bỏ qua nếu đã có SKU `GH-L…`.
- Khi có Excel sản phẩm thật: viết `src/payload/seed/import-excel.ts` map cột → products (và variants), idempotent theo SKU.

## Lộ trình SQLite → PostgreSQL
1. Thêm `@payloadcms/db-postgres`, chọn adapter theo env: `DATABASE_URL.startsWith('postgres')`.
2. Xóa migration SQLite cũ khỏi luồng Postgres → `pnpm payload migrate:create initial_pg` trên DB trống.
3. Chuyển dữ liệu: export bằng Local API (JSON) → import vào Postgres (giữ `code`, `slug`, `sku`; id có thể đổi → map lại quan hệ).
4. Bật `pg_trgm` + `unaccent` cho tìm kiếm không dấu; index như trên.
5. Backup: `pg_dump` hằng ngày, giữ 14 bản; kiểm tra restore hằng tháng.
6. Ảnh: chuyển `media` sang S3/R2 (`@payloadcms/storage-s3`) trước khi chạy nhiều instance.

## Kiểm tra nhanh trên SQLite
```bash
sqlite3 data/greenhabitat.db ".tables"
sqlite3 data/greenhabitat.db "select code,status,total,paid_amount from orders order by created_at desc limit 10;"
```
Luôn **sao lưu file .db** trước khi chạy thử luồng ghi dữ liệu và khôi phục sau đó (dừng server trước khi copy để tránh mất dữ liệu trong WAL).
