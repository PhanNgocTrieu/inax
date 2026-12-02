# Tài liệu Thiết kế Phần mềm (Software Design Document)

| | |
|---|---|
| Hệ thống | GreenHabitat – website bán vật liệu xây dựng & trang quản trị bán hàng |
| Phiên bản | 1.0 – 02/12/2026, khớp mã nguồn nhánh `main` |
| Người đọc | Lập trình viên, tester, người review mã nguồn |
| Đầu vào | [Yêu cầu sản phẩm](../features.md) · [Kiến trúc giải pháp](../sa/solution-architecture.md) · [ADR](../adr/README.md) |

SDD mô tả **hệ thống được hiện thực ra sao** đến mức một lập trình viên mới đọc xong có thể sửa đúng chỗ, không phá vỡ quy tắc nghiệp vụ. Tài liệu bám theo cấu trúc của IEEE 1016 (các góc nhìn thiết kế), chia thành 5 phần:

| Phần | Góc nhìn | Nội dung |
|---|---|---|
| [01 – Thiết kế module](01-module-design.md) | Phân rã, phụ thuộc, giao diện | Cấu trúc `src/`, trách nhiệm và hàm công khai từng module, quy tắc phụ thuộc, trang và chế độ render |
| [02 – Thiết kế dữ liệu](02-data-design.md) | Thông tin | ERD, từng collection và trường, enum, phân quyền, hook, index, migration |
| [03 – Thiết kế API](03-api-design.md) | Giao diện ngoài | Hợp đồng từng endpoint `/api/shop/*`, mã lỗi, URL trang công khai |
| [04 – Luồng xử lý](04-flows.md) | Tương tác, trạng thái | Sequence diagram đặt hàng, thanh toán, webhook, báo giá, cron; máy trạng thái đơn, báo giá, lead |
| [05 – Thiết kế xuyên suốt](05-cross-cutting.md) | Thuật toán, bảo mật, vận hành | Thuật toán tính giá, bảo mật, xử lý lỗi, cấu hình, cache, log, kiểm thử, quy ước code |

---

## 1. Tóm tắt thiết kế

- **Một ứng dụng** Next.js 16 + Payload CMS 3 ([ADR-001](../adr/001-monolith-next-payload.md)). Website khách, API bán hàng và trang quản trị dùng chung tiến trình và chung DB.
- **Mã nguồn chia theo nghiệp vụ** ([ADR-011](../adr/011-feature-based-structure.md)): route mỏng trong `src/app/`, nghiệp vụ trong `src/features/<module>/`, cấu hình CMS trong `src/payload/`.
- **Logic tiền là hàm thuần có test**: `checkout/pricing.ts`, `orders/status.ts`. Mọi I/O liên quan tiền chỉ đi qua 3 hàm: `priceCart()`, `createOrder()`, `recordPayment()`.
- **Dữ liệu qua Payload collections**: không viết SQL tay; mỗi thay đổi schema đi kèm migration và file types sinh tự động.
- **Bất biến quan trọng** – mọi thay đổi code phải giữ được:

| # | Bất biến | Nơi bảo đảm |
|---|---|---|
| I1 | Giá, giảm giá, phí ship, tổng tiền chỉ được tính ở server | `features/checkout/priceCart.ts` |
| I2 | Một giao dịch cổng chỉ được ghi nhận một lần | UNIQUE `payments.dedupeKey` + `recordPayment()` |
| I3 | `orders.paidAmount` luôn bằng Σ giao dịch thành công − Σ hoàn tiền | `syncOrderPayments()` |
| I4 | Đơn chỉ chuyển trạng thái theo `ORDER_TRANSITIONS` | hook `beforeChange` của Orders |
| I5 | Kho bị trừ đúng một lần khi đơn được chốt, trả đúng một lần khi hủy sau chốt | `applyOrderEffects()` + cờ `stockCommitted` |
| I6 | Lượt dùng coupon đếm khi chốt, hoàn khi hủy | `applyOrderEffects()` + cờ `couponCounted` |
| I7 | Không tạo bản ghi khi kiểm tra đầu vào chưa qua hết | `POST /api/shop/checkout` ([ADR-010](../adr/010-validate-before-create.md)) |
| I8 | Dữ liệu đơn/báo giá của khách chỉ xem được khi có token | trang `dat-hang/[code]`, `bao-gia/[code]`, API `mock-pay`, `quote/accept` |

---

## 2. Truy vết yêu cầu → thiết kế → kiểm thử

| Yêu cầu ([features.md](../features.md)) | Thiết kế | Kiểm thử |
|---|---|---|
| Lọc theo danh mục, không gian, màu, giá, bề mặt, xuất xứ; sắp xếp | `catalog/queries.ts › parseCatalogQuery, getCatalogPage` | e2e "bộ lọc nằm trong URL…" |
| Tìm kiếm tức thì, không dấu | `catalog/queries.ts › searchProducts`, `products.searchText` | e2e "tìm kiếm không dấu…" |
| Máy tính diện tích → số hộp | `checkout/pricing.ts › normalizeQty, boxesFor` | unit `pricing.test.ts`, e2e "máy tính diện tích…" |
| Giỏ hàng, mã giảm giá, miễn phí ship theo ngưỡng | `components/layout/Providers.tsx`, `priceCart`, `couponDiscount`, `shippingFee` | unit `pricing.test.ts`, integration `priceCart` |
| Thanh toán VNPAY / MoMo / ZaloPay / thẻ | `payments/gateways/*`, route IPN/return | unit `payment-gateways.test.ts`, e2e VNPAY mô phỏng |
| Chuyển khoản VietQR tự xác nhận | `gateways/vietqr.ts`, `api/shop/bank-webhook` | integration `recordPayment` |
| Đặt cọc 30 %, COD ≤ 20 triệu | `depositAmount`, `Settings.codLimit`, `statusAfterPayment` | unit + integration "cọc rồi trả nốt", "COD giữ kho" |
| Trang đặt hàng thành công + tiến trình đơn | `dat-hang/[code]`, `orders/OrderClient.tsx` | e2e đặt hàng chuyển khoản |
| Yêu cầu báo giá / đặt mẫu / đặt lịch | `leads/QuoteModal.tsx`, `api/shop/request` | e2e "gửi giỏ hàng để nhận báo giá" |
| CRM, báo giá → đơn | `Requests`, `Quotes`, `api/shop/quote/accept` | e2e admin "tạo báo giá B2B…" |
| Phân quyền admin / bán hàng / kho / biên tập | `payload/access.ts` | kiểm thử REST thủ công (skill `qa-testing`) |
| Tồn kho | `orders/effects.ts`, `InventoryMovements` | integration "chỉ trừ kho khi…" |
| Tra cứu đơn | `app/(frontend)/tra-cuu/route.ts` | e2e "tra cứu đơn bằng mã + SĐT" |
| Xem vật liệu 3D | `features/viewer-3d/*` | unit `surface.test.ts`, e2e "xem 3D…" |

---

## 3. Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| Collection | Một loại dữ liệu trong Payload (≈ một bảng) kèm cấu hình admin, phân quyền, hook |
| Global | Bản ghi cấu hình duy nhất (ở đây: `settings`) |
| Local API | Gọi Payload trực tiếp bằng hàm trong cùng tiến trình (`payload.find`, `payload.create`…) |
| `overrideAccess` | Bỏ qua phân quyền collection khi gọi Local API – route handler phải tự kiểm tra |
| ISR | Incremental Static Regeneration – trang render sẵn, làm mới mỗi 60 giây |
| IPN | Instant Payment Notification – cổng gọi server-to-server báo kết quả |
| Đơn "chốt" | Đơn ở trạng thái đã giữ kho + tính coupon: `pending_confirm, deposit_paid, paid, processing, shipping, completed` |
| `amountDue` | Số tiền khách phải trả ngay: bằng tiền cọc khi chọn đặt cọc, ngược lại bằng `total` |
| Lead | Yêu cầu của khách: báo giá, đặt mẫu, đặt lịch, liên hệ, đăng ký bản tin |
| Cổng mô phỏng | Trang `/thanh-toan/mo-phong` thay cổng thật khi chưa có khóa (dev/demo) |

---

## 4. Duy trì tài liệu

- Đổi collection/field ⇒ cập nhật [02](02-data-design.md). Thêm/sửa endpoint ⇒ [03](03-api-design.md). Đổi luồng tiền hoặc trạng thái ⇒ [04](04-flows.md).
- Thay đổi vi phạm một bất biến ở mục 1 ⇒ phải có ADR mới.
- Số liệu kiểm thử (35 Vitest, 18 Playwright) cập nhật khi thêm test.
