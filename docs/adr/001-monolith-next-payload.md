# 001. Next.js + Payload CMS trong một ứng dụng

- **Trạng thái:** Đã áp dụng
- **Ngày:** 11/2026

## Bối cảnh
Cần website bán hàng tốt cho SEO, trang quản trị tiếng Việt để nhân viên tự nhập liệu, và API cho giỏ hàng/thanh toán. Đội phát triển 1–2 người, ngân sách vận hành nhỏ, quy mô dự kiến < 100 đơn/ngày.

## Quyết định
Dùng **một** ứng dụng Next.js 16 (App Router) có nhúng Payload CMS 3:
- `src/app/(frontend)` – website khách (Server Components, ISR).
- `src/app/(payload)` – `/admin`, REST `/api/*`, GraphQL do Payload sinh.
- `src/app/api/shop` – route handler nghiệp vụ, gọi Payload qua **Local API** (không qua HTTP).

Build `output: standalone`, đóng gói thành một Docker image.

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |
|---|---|---|
| **Next.js + Payload (chọn)** | Một codebase TypeScript, admin + migration + types sinh tự động, một container | Phụ thuộc vòng đời phiên bản của cả hai; build nặng hơn |
| Next.js + Strapi (2 dịch vụ) | Strapi phổ biến | 2 tiến trình, gọi qua HTTP, phải đồng bộ kiểu dữ liệu tay |
| WooCommerce / Haravan / Sapo | Có sẵn giỏ hàng, cổng TT | Khó tùy biến báo giá B2B, giao diện đã duyệt, 3D; phí nền tảng |
| Backend riêng (NestJS) + Next.js | Tách bạch | Gấp đôi khối lượng cho đội nhỏ, phải tự viết admin |

## Hệ quả
- (+) Không có độ trễ và xác thực giữa dịch vụ; một lệnh `pnpm dev` chạy toàn bộ.
- (+) Đổi schema ⇒ admin, REST, types cập nhật theo.
- (−) Website và admin chia tài nguyên; tải admin nặng ảnh hưởng website. Chấp nhận ở quy mô SME.
- (−) Next.js 16 có thay đổi lớn (`params` là `Promise`…) – phải đọc tài liệu trong `node_modules/next/dist/docs/`.
- Khi tải tăng: chạy nhiều instance sau load balancer (cần ADR-002, ADR-008 trước), chưa cần tách service.
