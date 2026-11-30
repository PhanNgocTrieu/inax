---
name: qa-testing
description: Kiểm thử GreenHabitat – smoke test route, kịch bản API bán hàng/thanh toán bằng curl, kiểm thử UI thật bằng Playwright + Chrome (desktop & mobile), unit/integration test Vitest, và checklist thủ công. Dùng trước khi merge/deploy, khi tái hiện lỗi, hoặc khi viết test mới.
---

# QA & Testing – GreenHabitat

## Hiện trạng test
| Loại | File | Trạng thái |
|---|---|---|
| Unit chữ ký cổng TT | `web/tests/int/payments.int.spec.ts` | ✅ 3/3 pass |
| Integration API | `web/tests/int/api.int.spec.ts` | ⚠️ chỉ `find users` |
| E2E | `web/tests/e2e/*.e2e.spec.ts` | ❌ boilerplate template (mong title "Payload Blank Template") – sẽ fail, cần viết lại |
| Lint | `pnpm lint` | ❌ crash: thiếu `@eslint/eslintrc` trong devDependencies |
| Typecheck | `./node_modules/.bin/tsc --noEmit` | ✅ sạch |

## Chuẩn bị an toàn
```bash
cd web
cp greenhabitat.db /tmp/gh-backup.db          # luồng test sẽ tạo đơn/lead thật trong DB dev
PORT=3123 NEXT_PUBLIC_SITE_URL=http://localhost:3123 ./node_modules/.bin/next dev -p 3123
# ... test ... rồi DỪNG server trước khi khôi phục:
cp /tmp/gh-backup.db greenhabitat.db
```
Đặt `NEXT_PUBLIC_SITE_URL` khớp cổng, nếu không redirect sau checkout trỏ về `:3000` (lỗi giả).

## 1. Smoke test route
```bash
for p in / /san-pham "/san-pham?cat=gach-op-lat" "/san-pham?room=phong-tam" "/san-pham?q=terrazzo" \
  /san-pham/gach-terrazzo-venezia-60x60 /du-an /gioi-thieu /lien-he /chinh-sach /gio-hang /thanh-toan \
  /tai-khoan /sitemap.xml /robots.txt /admin /khong-ton-tai; do
  curl -s -o /dev/null -w "%{http_code} %{time_total}s $p\n" "http://localhost:3123$p"; done
```
Kỳ vọng: tất cả 200, `/khong-ton-tai` 404. Lần đầu mỗi route chậm do Turbopack compile.

## 2. Kịch bản API bán hàng (curl, `-H 'Content-Type: application/json'`)
| Kịch bản | Request | Kỳ vọng |
|---|---|---|
| Giá + coupon | `POST /api/shop/price {"lines":[{"id":1,"qty":14.4}],"coupon":"green5","pay":"vnpay"}` | discount 5%, ship 0 (≥ 5tr) |
| Dữ liệu giả mạo | qty âm, id không tồn tại, size lạ | lỗi cho dòng sai, size về mặc định |
| COD vượt hạn mức | qty 500, `pay:"cod"` | `errors: COD chỉ áp dụng…` |
| Phương thức lạ | `pay:"bitcoin"` | 422 "chưa được hỗ trợ" |
| Form sai | name rỗng, phone "123" | 422 + `fieldErrors` 5 trường |
| Đơn chuyển khoản | `pay:"bank", ship:"pickup"` | redirect `/dat-hang/<code>?t=` |
| Đơn VNPAY (không khóa) | `pay:"vnpay"` | redirect `/thanh-toan/mo-phong` |
| Cổng mô phỏng | `POST /api/shop/mock-pay {code,t,success:true}` | trạng thái "Đã thanh toán"; token sai → 404 |
| Đặt cọc | `pay:"deposit"` | trang đơn hiện QR số tiền = 30% |
| Trang đơn không token | `GET /dat-hang/<code>` | 404 |
| Tra cứu | `/tra-cuu?code=<thường>&phone=0905 123 456` | 302 tới trang đơn; sai SĐT → `/tai-khoan?err=1` |
| Webhook không key | `POST /api/shop/bank-webhook` | 401 |
| IPN sai chữ ký | `GET /api/shop/vnpay/ipn?vnp_SecureHash=abc` | `RspCode 97` |
| ZaloPay sai mac | `POST /api/shop/zalopay/callback` | `return_code -1` |
| Lead + honeypot | `POST /api/shop/request` có `website` | 200 nhưng không lưu |

**Lỗi đã tái hiện được (01/12/2026):** mua 0,01 m² được chấp nhận (không theo bội số hộp); search "gach" không dấu = 0 kết quả; Esc không đóng search overlay.

## 3. Kiểm thử UI bằng Chrome thật
Script: `.claude/skills/qa-testing/ux-smoke.mjs` (Playwright, dùng Chrome cài sẵn – không cần tải browser).
```bash
mkdir -p /tmp/gh-shots && node .claude/skills/qa-testing/ux-smoke.mjs /tmp/gh-shots http://localhost:3123
```
Chạy 2 viewport (1440×900, 390×844): trang chủ + cuộn (kiểm tra `.reveal` đều hiện), mega menu / menu mobile, tìm kiếm (có dấu, không dấu, Esc), catalog + lọc màu, PDP + máy tính diện tích (25 m² → 19 hộp/27,36 m²), thêm giỏ, popup đặt mẫu, giỏ, checkout (lỗi trường, thiếu đồng ý, đặt COD), các trang phụ; in log + lỗi console và chụp ảnh. **Xem ảnh chụp** để đánh giá bố cục, không chỉ đọc log.

## 4. Test cần viết (ưu tiên)
1. **Vitest – thuần:** `priceCart` (tách hàm tính thuần), `shippingFee`, coupon (hết hạn/hết lượt/min/max), làm tròn bội số hộp, máy trạng thái đơn.
2. **Vitest – integration (DB SQLite tạm `file:/tmp/test.db`):** `recordPayment` idempotent & gọi song song, cọc → thanh toán đủ, sai số tiền; checkout tạo đúng `amountDue`.
3. **Playwright e2e (viết lại `tests/e2e/frontend.e2e.spec.ts`):** mua hàng chuyển khoản; VNPAY mô phỏng thành công/thất bại; gửi báo giá từ giỏ; tra cứu đơn; admin đăng nhập & đổi trạng thái đơn. Đặt `baseURL` trong `playwright.config.ts`, `webServer` tự chạy dev server, `channel: 'chrome'`.
4. Sửa lint: thêm `@eslint/eslintrc` vào devDependencies hoặc chuyển config sang flat config gốc của `eslint-config-next`.

## 5. Checklist thủ công trước release
- [ ] iPhone Safari + Android Chrome thật: menu, giỏ, checkout, mở app MoMo/ZaloPay, gọi `tel:`, Zalo.
- [ ] Bàn phím: Tab qua header/mega menu, modal có focus trap, Esc đóng mọi overlay.
- [ ] Lighthouse mobile ≥ 85 (Performance), ≥ 95 (A11y, SEO) cho `/`, `/san-pham`, PDP.
- [ ] `/thanh-toan/mo-phong` 404 trên production; `robots.txt` đúng môi trường.
- [ ] Đơn thật nhỏ qua từng cổng trên production rồi hoàn tiền.
