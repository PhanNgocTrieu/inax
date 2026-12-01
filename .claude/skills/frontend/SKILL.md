---
name: frontend
description: Phát triển website khách hàng GreenHabitat (src/app/(frontend), src/features và src/components) – Next.js 16 App Router, React 19, CSS thuần, giỏ hàng client, SEO. Dùng khi thêm/sửa trang, component, bộ lọc, tìm kiếm, metadata, hoặc hiệu năng phía trình duyệt.
---

# Frontend – GreenHabitat

> Next.js **16.4**: đọc `node_modules/next/dist/docs/` trước khi dùng API Next. `params` và `searchParams` là **Promise** (`const { slug } = await params`).

## Kiến trúc trang
- **Server components** lấy dữ liệu qua `src/features/catalog/queries.ts` (`getCategories`, `getProducts`, `getProduct`, `getProjects`, `getSettings`) — tất cả bọc `cache()` của React, dùng Payload Local API (không qua HTTP).
- **DTO**: luôn map document Payload → `ProductView` / `CatView` / `ProjectView` (`toProduct`, …) trước khi truyền vào client component. Không truyền document thô (lộ field nội bộ, payload lớn).
- `publicSettings()` lọc các field Settings được phép xuống client.
- **ISR:** trang nội dung `export const revalidate = 60`. Trang đơn hàng `dynamic = 'force-dynamic'`. Trang giỏ/thanh toán/đơn: `robots: { index: false }`.
- Layout (`layout.tsx`): fonts (Fraunces + Be Vietnam Pro), `<Sprite/>` (SVG icon), `<Providers>`, Header (trong `<Suspense>` vì dùng `useSearchParams`), Footer, Fab (Zalo/Gọi), Reveal, JSON-LD `HomeAndConstructionBusiness`.

## State phía client (`components/layout/Providers.tsx`)
- Context `useShop()`: `lines`, `count`, `subtotal`, `add/step/setQty/remove/clear`, `cartOpen`, `toast`, `openQuote`, `favs/toggleFav`, `settings`, `ready`.
- Giỏ & yêu thích dùng `createLocalStore()` (`lib/localStore.ts`) + `useSyncExternalStore`: không đọc localStorage trong effect, server snapshot = mặc định (không lệch hydration), đồng bộ giữa tab. Key: `gh_cart_v2`, `gh_favs`. Đổi cấu trúc `CartLine` ⇒ tăng version key.
- Số lượng luôn qua `normalizeQty()` (`features/checkout/pricing.ts`, dùng chung server/client): m² có quy cách ⇒ bội số hộp; cái/bộ ⇒ số nguyên.
- Khi vào site, giỏ được đồng bộ giá/số lượng với `/api/shop/price` (một lần).
- Đổi route ⇒ đóng drawer/modal bằng pattern "điều chỉnh state trong render" (`if (path !== lastPath) {...}`), không dùng effect.
- `QuoteCtx` có `productIds` (gửi kèm lead để sales thấy SP liên kết) và `note`.

## Component chính
| File | Vai trò |
|---|---|
| `Header.tsx` | Topbar, header dính, mega menu (hover), drawer mobile, `SearchOverlay` (gọi `/api/products?where[name][like]=`) |
| `Catalog.tsx` | Chỉ hiển thị + cập nhật URL. Lọc/sắp xếp/phân trang chạy **server** (`page.tsx` → `parseCatalogQuery` → `getCatalogPage`, 12 SP/trang). Tham số: `cat, room, q, mau, gia, be-mat, xuat-xu, sap-xep (featured/new/price-asc/price-desc/name), trang` |
| `ProductCard.tsx` | Thẻ SP + `HomeTabs`; `toAdd(p)` chuẩn hóa input thêm giỏ |
| `ProductDetail.tsx` | `Gallery` (ảnh hoặc 4 góc nhìn texture), `BuyBox` (biến thể, máy tính diện tích, số lượng), `Accordion` |
| `Checkout.tsx` | Form 3 khối, gọi `/api/shop/price` mỗi khi đổi ship/pay/coupon, submit `/api/shop/checkout` rồi `window.location = redirect` |
| `QuoteModal.tsx` | Popup quote/sample/visit + `sendRequest()`; honeypot `website` |
| `OrderClient.tsx` | `AutoRefresh` (8s khi chờ chuyển khoản), `MockGateway` |
| `lib/texture.ts` | `texture(spec)` → `url('/tex/<key>.svg')` (route `app/(frontend)/tex/[key]`, cache 1 năm, `sanitizeSpec` chống XSS); `bgImage(img, tex)` ưu tiên ảnh thật. **Không** quay lại data-URI inline (mỗi ảnh ~15 KB, làm trang nặng ×10) |
| `three/Viewer3D.tsx` | Tab 3D – chỉ import qua `next/dynamic(..., { ssr: false })` trong `Gallery`; xem skill `product-3d` |
| `Favorites.tsx`, `QuoteAccept.tsx` | Trang yêu thích; nút chấp nhận báo giá B2B |
| `admin/SalesDashboard.tsx` | Server component trong admin (`beforeDashboard`) |

## CSS
- Một file `src/styles/` (BEM-lite: `.block__elem`, trạng thái `.is-open/.is-active/.is-on`). Không dùng Tailwind/CSS-in-JS — giữ nhất quán.
- Dùng biến `:root` (màu, radius, shadow, `--ease`, `--container`, `--gutter`). Không viết mã màu cứng mới.
- Inline `style` đang dùng khá nhiều cho spacing lẻ — khi sửa, ưu tiên chuyển sang class.

## SEO
- `generateMetadata` cho danh mục & sản phẩm; JSON-LD `Product` ở PDP; `sitemap.ts` (trang tĩnh + `?cat=` + SP); `robots.ts` đọc `SITE_NOINDEX` lúc chạy.
- Đã có: `BreadcrumbList` JSON-LD ở PDP (escape `<`), canonical cho danh mục, noindex cho trang biến thể bộ lọc, sitemap gồm dự án, favicon/apple-icon.
- Còn thiếu: OG image, trang danh mục dạng path (`/san-pham/danh-muc/[slug]`), GA4/Pixel (cần consent).

## Backlog frontend
1. Biến thể có giá/tồn kho riêng: chọn size/bề mặt đổi giá ở BuyBox (sau khi có `product-variants`).
2. Ảnh thật: dùng `next/image` (đã khai báo `localPatterns: /api/media/file/**`) thay cho `background-image`.
3. Focus trap trong modal/drawer (hiện có Esc, `inert` cho menu mobile, `aria-*`).
4. OG image theo sản phẩm; trang danh mục dạng path.
5. Tài khoản khách (OTP) + lịch sử đơn, bảng giá B2B.

## Quy tắc
- Component tương tác → `'use client'` ở đầu file; giữ server component mặc định cho trang.
- Không gọi `/api/shop/*` từ server component — gọi thẳng hàm trong `lib/`.
- Mọi chuỗi hiển thị bằng tiếng Việt; tiền dùng `fmt()`, số lượng dùng `num()`.
- Kiểm tra trên 390px và 1440px; chạy `pnpm test:e2e` và script UX ở skill `qa-testing`.
- Trang danh sách mới: đọc `searchParams` bằng `parseCatalogQuery` rồi truy vấn server; đừng tải toàn bộ SP xuống client.
- Phần tử `position: fixed` bên trong grid/flex: đặt `align-self: stretch` (bài học từ lỗi U16).
