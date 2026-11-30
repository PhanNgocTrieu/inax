---
name: solution-architect
description: Vai trò Solution Architect cho GreenHabitat – kiến trúc tổng thể, quyết định kỹ thuật (ADR), yêu cầu phi chức năng, bảo mật, tích hợp bên thứ ba, lộ trình kỹ thuật và kết quả review mã nguồn 12/2026. Dùng khi cần đánh giá một thay đổi lớn, chọn công nghệ, lập kế hoạch giai đoạn, hoặc rà soát bảo mật/độ tin cậy.
---

# Solution Architecture – GreenHabitat

## Kiến trúc hiện tại (monolith một app)
```
             Trình duyệt (mobile-first)
                    │ HTTPS
        ┌───────────▼────────────────────────────────────────┐
        │ Next.js 16 (standalone, Node 22)                   │
        │  (frontend) pages – RSC + ISR 60s                  │
        │  api/shop/* – bán hàng, IPN, webhook               │
        │  (payload) /admin + /api REST/GraphQL              │
        │  Payload Local API ──▶ SQLite (/data/greenhabitat.db)
        │  Media ──▶ /data/media (volume)                     │
        └──┬─────────────┬─────────────┬────────────┬────────┘
           │             │             │            │
        VNPAY         MoMo        ZaloPay      SePay webhook / img.vietqr.io / Google Maps embed
```
**Đánh giá:** phù hợp quy mô SME (vài trăm–vài nghìn SP, < 100 đơn/ngày). Giữ monolith; tách module rõ ràng trong code thay vì tách service.

## Kiến trúc mục tiêu (production)
- **Cloudflare** (DNS, WAF, cache tĩnh, rate-limit) → **app Next+Payload** (VPS/container tại VN hoặc Singapore, ≥ 2 vCPU/4 GB) → **PostgreSQL** managed + backup → **R2/S3** cho media & model 3D (CDN).
- Việc nền (job): hủy đơn quá hạn, đối soát cổng TT, gửi email/ZNS, resize ảnh → Payload **Jobs Queue** (có sẵn trong Payload 3) chạy cùng app; chỉ tách worker khi tải tăng.
- Thông báo: Resend/SES (email), Zalo ZNS (OA), Telegram/Zalo nhóm nội bộ cho sales.
- Quan sát: Sentry (lỗi FE/BE), log JSON (pino của Payload) → Better Stack/Grafana Loki, uptime check `/` và `/api/shop/price`.
- Đo lường: GA4 + Meta Pixel + Zalo Pixel (qua consent), Search Console.

## ADR đề xuất (ghi vào `docs/adr/NNN-*.md` khi chốt)
| # | Quyết định | Trạng thái |
|---|---|---|
| 001 | Next.js + Payload trong **một** app (admin + site + API) | Đã áp dụng |
| 002 | SQLite cho dev/demo, **PostgreSQL** cho production | Đề xuất – làm trước go-live |
| 003 | Giá tính lại ở server; giỏ hàng client chỉ lưu id/qty/variant | Đã áp dụng |
| 004 | Thanh toán: IPN/callback là nguồn sự thật; sổ cái `payments` append-only, unique txn | Đề xuất (sửa S1/S2) |
| 005 | Biến thể là collection riêng; tồn kho theo bút toán | Đề xuất |
| 006 | 3D: model-viewer cho vật thể, R3F procedural cho vật liệu bề mặt, tải lười | Đề xuất |
| 007 | Khách hàng tách khỏi `users` (nhân viên); đăng nhập khách bằng OTP | Đề xuất (giai đoạn 5) |
| 008 | Ảnh/model trên R2 + CDN, không lưu trên đĩa app khi nhiều instance | Đề xuất |

## Kết quả review mã nguồn (01/12/2026)
**Điểm mạnh:** cấu trúc gọn, tách `lib/shop.ts` khỏi route; giá tính server-side; token truy cập đơn; xác thực chữ ký 3 cổng (có test); honeypot form; DTO cho client; ISR; Docker standalone + volume `/data`; migration production; admin tiếng Việt; `tsc` sạch.

**Rủi ro (gộp – chi tiết trong skill liên quan):**
| Mức | Hạng mục | Mô tả | Skill |
|---|---|---|---|
| 🔴 | Thanh toán | Ghi nhận thanh toán không nguyên tử (cộng trùng), return URL không kiểm số tiền, so chữ ký không constant-time | `payments`, `sales-oms` |
| 🔴 | Tồn kho | Không kiểm tra/trừ kho | `sales-oms` |
| 🔴 | Phụ thuộc | `pnpm audit --prod`: **next 16.4.1 → cần ≥ 16.4.5** (7 lỗ hổng moderate: rò rỉ/đầu độc cache, cookie HttpOnly, bypass SVG image optimizer); **sharp 0.35.4 → ≥ 0.35.5** (high, librsvg); dompurify (low, qua admin Payload); happy-dom/esbuild chỉ ở dev | `devops` |
| 🟠 | Phân quyền | `staff` = mọi người đăng nhập; chưa có vai trò kho | `backend-cms` |
| 🟠 | Lạm dụng | Không rate-limit form lead, checkout, tra cứu đơn (mã đơn chỉ 4 số ngẫu nhiên/ngày + SĐT) | `backend-cms` |
| 🟠 | Coupon | Đếm lượt khi tạo đơn, không nguyên tử | `sales-oms` |
| 🟠 | Dữ liệu | Thiếu Variant/Customer/Payment/Shipping zone; Request không liên kết SP | `database` |
| 🟡 | Khả năng mở rộng | Trang danh sách tải tới 500 SP rồi lọc ở client | `frontend` |
| 🟡 | Chất lượng | ESLint hỏng (`@eslint/eslintrc` không có trong deps); e2e là boilerplate sai ("Payload Blank Template"); `tests/int/api.int.spec.ts` gần như rỗng | `qa-testing` |
| 🟡 | Cấu hình | `siteUrl()` ưu tiên `NEXT_PUBLIC_SITE_URL` (gắn lúc build) → sai cổng/domain là redirect hỏng | `devops` |
| 🟡 | Vận hành | Chưa có email, giám sát lỗi, backup tự động, job dọn đơn treo | `devops` |
| ⚪ | SEO/pháp lý | Thiếu favicon/OG, BreadcrumbList, chính sách là "nội dung mẫu", chưa đăng ký Bộ Công Thương | `frontend` |

## Yêu cầu phi chức năng (mục tiêu)
- **Hiệu năng:** LCP < 2,5s trên 4G cho trang chủ/SP; TTFB < 300ms (ISR); JS trang SP < 200 KB gz (không tính 3D lười).
- **Sẵn sàng:** 99,5%/tháng; RPO 24h, RTO 4h (backup hằng ngày, đã thử restore).
- **Bảo mật:** OWASP ASVS L1; secrets chỉ trong env; HTTPS + HSTS; CSP cho trang (cho phép `img.vietqr.io`, Google Maps, cổng TT); 2FA cho admin (plugin hoặc SSO); log truy cập admin.
- **Riêng tư (Nghị định 13/2023/NĐ-CP về dữ liệu cá nhân):** thông báo & đồng ý xử lý dữ liệu ở form, chính sách bảo mật, quy trình xóa dữ liệu theo yêu cầu, hạn lưu trữ lead.
- **Pháp lý TMĐT:** thông báo website bán hàng với Bộ Công Thương (online.gov.vn), footer đủ tên công ty, MST, địa chỉ; chính sách đổi trả/vận chuyển/thanh toán/bảo mật chính thức.

## Lộ trình kỹ thuật
| Giai đoạn | Hạng mục kỹ thuật |
|---|---|
| **3a – Nền tảng an toàn** (trước khi nhận tiền thật) | Nâng next/sharp · sửa S1–S5 · RBAC · rate-limit · PostgreSQL + R2 · email · Sentry · backup · ESLint + e2e thật |
| **3b – Vận hành bán hàng** | Variant + tồn kho · shipping zones · job đơn treo/đối soát · thông báo ZNS · dashboard báo cáo · import Excel SP |
| **4 – Ra mắt** | SEO (path danh mục, BreadcrumbList, OG) · GA4/Pixel + consent · Bộ Công Thương · load test · kiểm thử bảo mật |
| **5 – Tăng trưởng** | Khách hàng/OTP + bảng giá B2B · báo giá → đơn · 3D viewer + room visualizer + AR · blog · tải CAD/texture |

## Cách làm việc của SA trong repo này
- Thay đổi xuyên module (DB + API + UI) ⇒ viết ADR ngắn + cập nhật skill liên quan trước khi code.
- Mỗi PR: typecheck, test, mô tả rủi ro/rollback; thay đổi schema phải kèm migration.
- Giữ tài liệu sống: `docs/TINH-NANG.md` (sản phẩm), `web/README.md` (vận hành), `.claude/skills/*` (cho agent & dev).
