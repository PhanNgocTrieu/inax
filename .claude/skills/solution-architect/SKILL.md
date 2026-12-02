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

## ADR (chi tiết trong `docs/adr/`, tài liệu SA đầy đủ: `docs/sa/solution-architecture.md`)
| # | Quyết định | Trạng thái |
|---|---|---|
| 001 | Next.js + Payload trong **một** app (admin + site + API) | Đã áp dụng |
| 002 | SQLite cho dev/demo, **PostgreSQL** cho production | Đề xuất – làm trước go-live (chưa làm: cần môi trường Postgres để kiểm thử) |
| 003 | Giá tính lại ở server; giỏ hàng client chỉ lưu id/qty/variant | Đã áp dụng |
| 004 | Thanh toán: sổ cái `payments` append-only, unique txn; IPN & return đều so số tiền | ✅ Đã áp dụng |
| 005 | Tồn kho theo bút toán (`inventory-movements`) ✅; biến thể là collection riêng ⏳ | Một phần |
| 006 | 3D: model-viewer cho vật thể, R3F procedural cho vật liệu bề mặt, tải lười | ✅ Đã áp dụng |
| 007 | Khách hàng tách khỏi `users` (nhân viên); đăng nhập khách bằng OTP | Đề xuất (giai đoạn 5) |
| 008 | Ảnh/model trên R2 + CDN, không lưu trên đĩa app khi nhiều instance | Đề xuất |
| 009 | Lọc/phân trang danh sách SP phía server theo URL; texture phục vụ qua file cache thay data-URI | ✅ Đã áp dụng (trang nhẹ hơn ~90%) |
| 010 | Không tạo bản ghi trước khi mọi kiểm tra (giá, phương thức khả dụng) đã qua | ✅ Đã áp dụng |
| 011 | Tổ chức mã nguồn theo nghiệp vụ (`src/features/*`) | ✅ Đã áp dụng |

## Kết quả review mã nguồn (01/12/2026)
**Điểm mạnh:** cấu trúc gọn, tách `features/{checkout/priceCart,orders/service,payments/ledger}.ts` khỏi route; giá tính server-side; token truy cập đơn; xác thực chữ ký 3 cổng (có test); honeypot form; DTO cho client; ISR; Docker standalone + volume `/data`; migration production; admin tiếng Việt; `tsc` sạch.

**Rủi ro & trạng thái sau đợt hoàn thiện (nhánh `feat/hoan-thien-du-an`):**
| Mức | Hạng mục | Mô tả | Trạng thái |
|---|---|---|---|
| 🔴 | Thanh toán | Cộng trùng, return không kiểm tiền, so chữ ký không constant-time | ✅ |
| 🔴 | Tồn kho | Không kiểm tra/trừ kho | ✅ |
| 🔴 | Phụ thuộc | next 16.4.1, sharp 0.35.4, dompurify, happy-dom | ✅ next 16.4.6, sharp 0.35.6, overrides; `pnpm audit --prod` còn 1 moderate (esbuild trong drizzle-kit, chỉ lúc tạo migration) |
| 🟠 | Phân quyền | `staff` = mọi người | ✅ RBAC 4 vai trò, kiểm thử bằng REST |
| 🟠 | Lạm dụng | Không rate-limit | ✅ (bộ nhớ – nhiều instance cần Redis/Cloudflare) |
| 🟠 | Coupon | Đếm khi tạo đơn | ✅ |
| 🟠 | Dữ liệu | Thiếu Customer/Payment/Quote… | ✅ một phần (còn Variant, ShippingZone, Brand) |
| 🟡 | Mở rộng | Danh sách tải 500 SP + texture inline | ✅ server-side + `/tex` |
| 🟡 | Chất lượng | ESLint hỏng, e2e boilerplate | ✅ lint sạch, 35 unit/int + 18 e2e |
| 🟡 | Cấu hình | `NEXT_PUBLIC_SITE_URL` gắn lúc build | Giữ nguyên – ghi trong skill `devops` |
| 🟡 | Vận hành | Email, giám sát, backup, job đơn treo | ✅ email + cron; ⏳ Sentry, backup tự động |
| 🔴 | Hạ tầng | SQLite + media trên đĩa | ⏳ PostgreSQL + R2 chưa làm (không có môi trường để kiểm thử) |
| ⚪ | SEO/pháp lý | favicon, BreadcrumbList, chính sách mẫu, Bộ Công Thương | 🟡 SEO kỹ thuật xong; pháp lý chờ khách |

## Yêu cầu phi chức năng (mục tiêu)
- **Hiệu năng:** LCP < 2,5s trên 4G cho trang chủ/SP; TTFB < 300ms (ISR); JS trang SP < 200 KB gz (không tính 3D lười).
- **Sẵn sàng:** 99,5%/tháng; RPO 24h, RTO 4h (backup hằng ngày, đã thử restore).
- **Bảo mật:** OWASP ASVS L1; secrets chỉ trong env; HTTPS + HSTS; CSP cho trang (cho phép `img.vietqr.io`, Google Maps, cổng TT); 2FA cho admin (plugin hoặc SSO); log truy cập admin.
- **Riêng tư (Nghị định 13/2023/NĐ-CP về dữ liệu cá nhân):** thông báo & đồng ý xử lý dữ liệu ở form, chính sách bảo mật, quy trình xóa dữ liệu theo yêu cầu, hạn lưu trữ lead.
- **Pháp lý TMĐT:** thông báo website bán hàng với Bộ Công Thương (online.gov.vn), footer đủ tên công ty, MST, địa chỉ; chính sách đổi trả/vận chuyển/thanh toán/bảo mật chính thức.

## Lộ trình kỹ thuật
| Giai đoạn | Hạng mục kỹ thuật |
|---|---|
| **3a – Nền tảng an toàn** | ✅ vá phụ thuộc, S1–S7, RBAC, rate-limit, email, lint/e2e · ⏳ PostgreSQL + R2, Sentry, backup tự động |
| **3b – Vận hành bán hàng** | ✅ tồn kho, cron, dashboard, khách hàng, báo giá B2B · ⏳ variants, shipping zones, ZNS, đối soát cổng, import Excel |
| **4 – Ra mắt** | ✅ SEO kỹ thuật · ⏳ GA4/Pixel + consent, Bộ Công Thương, load test, pentest, Docker build trên CI |
| **5 – Tăng trưởng** | ✅ 3D/AR bản đầu · ⏳ tài khoản khách OTP + bảng giá, cảnh phòng GLB, blog, tải CAD/texture |

## Cách làm việc của SA trong repo này
- Thay đổi xuyên module (DB + API + UI) ⇒ viết ADR ngắn + cập nhật skill liên quan trước khi code.
- Mỗi PR: typecheck, test, mô tả rủi ro/rollback; thay đổi schema phải kèm migration.
- Giữ tài liệu sống: `docs/features.md` (yêu cầu), `docs/sa/` (kiến trúc), `docs/adr/` (quyết định), `docs/sdd/` (thiết kế chi tiết), `docs/deployment.md` (vận hành), `.claude/skills/*` (cho agent & dev).
