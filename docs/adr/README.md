# Architecture Decision Records (ADR)

Mỗi ADR ghi lại **một** quyết định kiến trúc: bối cảnh lúc quyết định, lựa chọn, các phương án đã cân nhắc và hệ quả. ADR không bị sửa nội dung sau khi chấp nhận. Muốn đổi hướng thì viết ADR mới và đánh dấu ADR cũ là *Thay thế bởi NNN*.

| # | Quyết định | Trạng thái | Ngày |
|---|---|---|---|
| [001](001-monolith-next-payload.md) | Next.js + Payload CMS trong một ứng dụng | Đã áp dụng | 11/2026 |
| [002](002-sqlite-to-postgresql.md) | SQLite cho dev/demo, PostgreSQL cho production | Đề xuất | 12/2026 |
| [003](003-server-side-pricing.md) | Giá luôn tính lại ở server | Đã áp dụng | 11/2026 |
| [004](004-payment-ledger.md) | Sổ cái thanh toán chỉ thêm, idempotent | Đã áp dụng | 12/2026 |
| [005](005-inventory-movements.md) | Tồn kho theo bút toán; biến thể là collection riêng | Một phần | 12/2026 |
| [006](006-3d-viewer.md) | 3D: model-viewer + R3F procedural, tải lười | Đã áp dụng | 12/2026 |
| [007](007-customers-separate-from-users.md) | Khách hàng tách khỏi tài khoản nhân viên | Một phần | 12/2026 |
| [008](008-object-storage-media.md) | Ảnh và model 3D trên R2/S3 + CDN | Đề xuất | 12/2026 |
| [009](009-server-side-catalog.md) | Lọc/phân trang danh mục phía server theo URL | Đã áp dụng | 12/2026 |
| [010](010-validate-before-create.md) | Kiểm tra đủ trước khi tạo bản ghi | Đã áp dụng | 12/2026 |
| [011](011-feature-based-structure.md) | Tổ chức mã nguồn theo nghiệp vụ | Đã áp dụng | 12/2026 |

## Mẫu ADR mới

```markdown
# NNN. <Tên quyết định>

- **Trạng thái:** Đề xuất | Đã áp dụng | Thay thế bởi NNN | Bỏ
- **Ngày:** MM/YYYY

## Bối cảnh
Vấn đề cần giải quyết, ràng buộc, số liệu liên quan.

## Quyết định
Chọn gì, áp dụng ở đâu trong mã nguồn.

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |

## Hệ quả
Tốt, xấu, việc phải làm tiếp, cách kiểm chứng.
```

Quy tắc: thay đổi xuyên module (DB + API + UI) ⇒ viết ADR trước khi code, rồi cập nhật [SA](../sa/solution-architecture.md) và [SDD](../sdd/README.md).
