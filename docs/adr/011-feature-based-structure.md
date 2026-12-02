# 011. Tổ chức mã nguồn theo nghiệp vụ

- **Trạng thái:** Đã áp dụng
- **Ngày:** 12/2026

## Bối cảnh
App từng nằm trong `web/` cạnh prototype HTML ở gốc repo, gây nhầm đâu là sản phẩm chính. Trong `src/`, code chia theo loại file (`components/`, `lib/`) với các file gộp lớn (`shop.ts`, `data.ts`) chứa nhiều nghiệp vụ.

## Quyết định
- App Next.js nằm ở **gốc repo**; prototype chuyển vào `archive/prototype/`; script vào `scripts/`; dữ liệu cục bộ vào `data/` (gitignore).
- `src/app/` chỉ chứa route mỏng.
- `src/features/<nghiệp-vụ>/` chứa cả component lẫn logic server của mảng đó (catalog, cart, checkout, orders, payments, quotes, leads, customers, notifications, projects, viewer-3d).
- `src/payload/` chứa cấu hình CMS; `src/lib/` tiện ích không nghiệp vụ; `src/config/` hằng số; `src/styles/` CSS theo phần.
- Quy tắc phụ thuộc: `app → features → lib/config`; `lib` không import `features` (ngoại lệ `lib/settings.ts`).

## Hệ quả
- Muốn sửa luồng thanh toán chỉ cần mở `features/payments/` và route tương ứng.
- URL công khai không đổi. Chi tiết: [SDD – Thiết kế module](../sdd/01-module-design.md).
