---
name: qa-testing
description: Kiểm thử GreenHabitat – smoke test route, kịch bản API bán hàng/thanh toán bằng curl, kiểm thử UI thật bằng Playwright + Chrome (desktop & mobile), unit/integration test Vitest, và checklist thủ công. Dùng trước khi merge/deploy, khi tái hiện lỗi, hoặc khi viết test mới.
---

# QA & Testing – GreenHabitat

## Hiện trạng test (01/12/2026)
| Loại | Lệnh / File | Trạng thái |
|---|---|---|
| Unit – hàm thuần bán hàng | `tests/unit/pricing.test.ts` | ✅ 15 |
| Integration – luồng bán hàng (DB SQLite tạm, tự xóa) | `tests/integration/sales.test.ts` | ✅ 9 |
| Unit – chữ ký cổng TT | `tests/unit/payment-gateways.test.ts` | ✅ 3 |
| Unit – hình học 3D | `tests/unit/surface.test.ts` | ✅ 8 |
| E2E desktop + mobile | `pnpm test:e2e` (`tests/e2e/shop`, `admin`) | ✅ 18 (2 test admin bỏ qua trên mobile) |
| Lint / typecheck | `pnpm lint` · `tsc --noEmit` | ✅ (1 cảnh báo ở `lib/texture.ts`) |
| Build production | `pnpm build` | ✅ |
Chạy tất cả: `pnpm test:int && pnpm test:e2e` (e2e tự dựng server cổng 3301 trên `data/e2e.db` – dừng `pnpm dev` khác trước).

## Chuẩn bị an toàn
```bash
cp data/greenhabitat.db /tmp/gh-backup.db     # luồng test sẽ tạo đơn/lead thật trong DB dev
PORT=3123 NEXT_PUBLIC_SITE_URL=http://localhost:3123 ./node_modules/.bin/next dev -p 3123
# ... test ... rồi DỪNG server trước khi khôi phục:
cp /tmp/gh-backup.db data/greenhabitat.db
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

Bổ sung kịch bản (đã dùng khi hoàn thiện): qty làm tròn theo hộp (1 → 1,44), đơn vị "cái" làm tròn số nguyên, coupon sai ⇒ checkout 422, VAT thiếu MST, đơn bank chưa trừ kho/coupon, webhook chuyển thiếu rồi đủ ⇒ `paid` + trừ kho + bút toán + lịch sử trạng thái, webhook trùng id ⇒ `duplicate`, **5 webhook đồng thời ⇒ 1 giao dịch**, mock thất bại ⇒ `failed` ⇒ thành công ⇒ `paid`, COD giữ kho ngay, cron hủy đơn quá hạn, tìm không dấu/SKU, lead gắn khách KTS, phân quyền theo vai trò (đăng nhập REST bằng tài khoản tạm rồi xóa).
Lỗi đã từng tái hiện & đã sửa: mua 0,01 m²; tìm "gach" = 0; Esc không đóng tìm kiếm; production thiếu khóa cổng vẫn tạo đơn; ngăn lọc mobile không cuộn tới nút.

## 3. Kiểm thử UI bằng Chrome thật
Script: `.claude/skills/qa-testing/ux-smoke.mjs` (Playwright, dùng Chrome cài sẵn – không cần tải browser).
```bash
mkdir -p /tmp/gh-shots && node .claude/skills/qa-testing/ux-smoke.mjs /tmp/gh-shots http://localhost:3123
```
Chạy 2 viewport (1440×900, 390×844): trang chủ + cuộn (kiểm tra `.reveal` đều hiện), mega menu / menu mobile, tìm kiếm (có dấu, không dấu, Esc), catalog + lọc màu, PDP + máy tính diện tích (25 m² → 19 hộp/27,36 m²), thêm giỏ, popup đặt mẫu, giỏ, checkout (lỗi trường, thiếu đồng ý, đặt COD), các trang phụ; in log + lỗi console và chụp ảnh. **Xem ảnh chụp** để đánh giá bố cục, không chỉ đọc log.

## 4. Kiểm thử chuyên biệt khác
- **Hiệu năng/kích thước trang:** `curl -s -o /dev/null -w "%{time_total}s %{size_download}B" <url>` (mục tiêu < 150 KB HTML; trước đây 0,7–1,4 MB vì texture inline).
- **Bộ lọc server so với SQL:** đếm "N sản phẩm" trên trang và so với `sqlite3` cùng điều kiện (đã khớp 11/11 trường hợp).
- **Production:** `pnpm build` rồi `next start` – kiểm tra `/thanh-toan/mo-phong` 404, checkout cổng thiếu khóa không tạo đơn.
- **Migration:** chạy chuỗi `payload migrate` trên DB trống (`NODE_ENV=production`), và trên **bản sao** DB cũ đã đánh dấu migration trước.
- **Email:** chạy SMTP sink cục bộ (asyncio, cổng 2525), đặt `SMTP_HOST=127.0.0.1 SMTP_PORT=2525`, kiểm tra tiêu đề UTF-8 và nội dung đã escape.
- **3D:** Playwright + Chrome, bấm `.gallery__3d`, đếm số màu khác nhau trên canvas (> 10 ⇒ có vẽ), đổi chế độ/kiểu lát.
- **Dữ liệu tất định:** chạy `pnpm seed:large` trên 2 DB trống, so md5 của tên/giá/mã đơn.
- **Lỗi bố cục mobile:** dò phần tử có `getBoundingClientRect().right > clientWidth` và chiều cao drawer so với `innerHeight`.

## 5. Checklist thủ công trước release
- [ ] iPhone Safari + Android Chrome thật: menu, giỏ, checkout, mở app MoMo/ZaloPay, gọi `tel:`, Zalo.
- [ ] Bàn phím: Tab qua header/mega menu, modal có focus trap, Esc đóng mọi overlay.
- [ ] Lighthouse mobile ≥ 85 (Performance), ≥ 95 (A11y, SEO) cho `/`, `/san-pham`, PDP.
- [ ] `/thanh-toan/mo-phong` 404 trên production; `robots.txt` đúng môi trường.
- [ ] Đơn thật nhỏ qua từng cổng trên production rồi hoàn tiền.
