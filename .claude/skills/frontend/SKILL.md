---
name: frontend
description: Phát triển website khách hàng GreenHabitat (web/src/app/(frontend) và web/src/components) – Next.js 16 App Router, React 19, CSS thuần, giỏ hàng client, SEO. Dùng khi thêm/sửa trang, component, bộ lọc, tìm kiếm, metadata, hoặc hiệu năng phía trình duyệt.
---

# Frontend – GreenHabitat

> Next.js **16.4**: đọc `web/node_modules/next/dist/docs/` trước khi dùng API Next. `params` và `searchParams` là **Promise** (`const { slug } = await params`).

## Kiến trúc trang
- **Server components** lấy dữ liệu qua `src/lib/data.ts` (`getCategories`, `getProducts`, `getProduct`, `getProjects`, `getSettings`) — tất cả bọc `cache()` của React, dùng Payload Local API (không qua HTTP).
- **DTO**: luôn map document Payload → `ProductView` / `CatView` / `ProjectView` (`toProduct`, …) trước khi truyền vào client component. Không truyền document thô (lộ field nội bộ, payload lớn).
- `publicSettings()` lọc các field Settings được phép xuống client.
- **ISR:** trang nội dung `export const revalidate = 60`. Trang đơn hàng `dynamic = 'force-dynamic'`. Trang giỏ/thanh toán/đơn: `robots: { index: false }`.
- Layout (`layout.tsx`): fonts (Fraunces + Be Vietnam Pro), `<Sprite/>` (SVG icon), `<Providers>`, Header (trong `<Suspense>` vì dùng `useSearchParams`), Footer, Fab (Zalo/Gọi), Reveal, JSON-LD `HomeAndConstructionBusiness`.

## State phía client (`components/Providers.tsx`)
- Context `useShop()`: `lines`, `count`, `subtotal`, `add/step/remove/clear`, `cartOpen`, `toast`, `openQuote`, `favs/toggleFav`, `settings`.
- Lưu localStorage: `gh_cart_v2` (giỏ), `gh_favs`. Đổi cấu trúc `CartLine` ⇒ **tăng version key** (`gh_cart_v3`) để tránh dữ liệu cũ.
- `key` dòng giỏ = `${id}|${size}|${finish}`. Bước tăng/giảm = `boxM2` (m²/hộp) nếu có, ngược lại 1.
- Đổi route ⇒ tự đóng drawer/modal. Esc đóng cart/quote (chưa đóng search, xem backlog).
- `ready` = đã đọc localStorage; component phụ thuộc giỏ phải render placeholder khi `!ready` để tránh hydration mismatch.

## Component chính
| File | Vai trò |
|---|---|
| `Header.tsx` | Topbar, header dính, mega menu (hover), drawer mobile, `SearchOverlay` (gọi `/api/products?where[name][like]=`) |
| `Catalog.tsx` | Lọc/sắp xếp/phân trang **phía client** trên tối đa 500 SP (không gian, màu, giá, bề mặt, xuất xứ) |
| `ProductCard.tsx` | Thẻ SP + `HomeTabs`; `toAdd(p)` chuẩn hóa input thêm giỏ |
| `ProductDetail.tsx` | `Gallery` (ảnh hoặc 4 góc nhìn texture), `BuyBox` (biến thể, máy tính diện tích, số lượng), `Accordion` |
| `Checkout.tsx` | Form 3 khối, gọi `/api/shop/price` mỗi khi đổi ship/pay/coupon, submit `/api/shop/checkout` rồi `window.location = redirect` |
| `QuoteModal.tsx` | Popup quote/sample/visit + `sendRequest()`; honeypot `website` |
| `OrderClient.tsx` | `AutoRefresh` (8s khi chờ chuyển khoản), `MockGateway` |
| `lib/texture.ts` | `texture(spec)` → data-URI SVG; `bgImage(img, tex)` ưu tiên ảnh thật |

## CSS
- Một file `src/app/(frontend)/globals.css` (BEM-lite: `.block__elem`, trạng thái `.is-open/.is-active/.is-on`). Không dùng Tailwind/CSS-in-JS — giữ nhất quán.
- Dùng biến `:root` (màu, radius, shadow, `--ease`, `--container`, `--gutter`). Không viết mã màu cứng mới.
- Inline `style` đang dùng khá nhiều cho spacing lẻ — khi sửa, ưu tiên chuyển sang class.

## SEO
- `generateMetadata` cho danh mục & sản phẩm; JSON-LD `Product` ở PDP; `sitemap.ts` (trang tĩnh + `?cat=` + SP); `robots.ts` đọc `SITE_NOINDEX` lúc chạy.
- Thiếu: `BreadcrumbList` JSON-LD, canonical cho `?cat=`, OG image, favicon (`app/icon.png`), trang danh mục dạng path (`/san-pham/danh-muc/[slug]`) tốt hơn query cho SEO.

## Backlog frontend (từ kiểm thử – chi tiết ở `ux-product`)
1. Tìm kiếm không dấu + theo SKU/thương hiệu (cần field `searchText` phía backend).
2. Ô số lượng giỏ nhập được, làm tròn theo `boxM2`.
3. Thanh CTA dính đáy trên checkout mobile; nhóm phương thức thanh toán.
4. Đồng bộ bộ lọc ↔ URL; chuyển lọc + phân trang về server khi > 200 SP (`where` Payload + `page`).
5. Esc đóng search; mega menu mở bằng click/focus; focus trap cho modal/drawer.
6. Trang `/yeu-thich`, `/du-an/[slug]`, mega menu "Không gian".
7. Làm mới giá giỏ hàng từ server khi mở giỏ.
8. Topbar dùng `settings.hours`; ẩn Fab khi thiếu hotline/Zalo.
9. Ảnh: khi có ảnh thật dùng `next/image` (đã khai báo `localPatterns: /api/media/file/**`) thay cho `background-image`.

## Quy tắc
- Component tương tác → `'use client'` ở đầu file; giữ server component mặc định cho trang.
- Không gọi `/api/shop/*` từ server component — gọi thẳng hàm trong `lib/`.
- Mọi chuỗi hiển thị bằng tiếng Việt; tiền dùng `fmt()`, số lượng dùng `num()`.
- Kiểm tra trên 390px và 1440px; chạy script UX ở skill `qa-testing`.
