# 002. SQLite cho dev/demo, PostgreSQL cho production

- **Trạng thái:** Đề xuất – làm trước go-live
- **Ngày:** 12/2026

## Bối cảnh
SQLite (file `data/greenhabitat.db`) giúp dev và bản demo chạy không cần máy chủ DB. Nhưng SQLite chỉ phù hợp một instance, backup phải dừng ghi hoặc dùng API riêng, tìm kiếm không dấu phải tự lưu `searchText`.

## Quyết định
- Giữ `@payloadcms/db-sqlite` cho dev, test và demo.
- Production dùng `@payloadcms/db-postgres`; chọn adapter theo `DATABASE_URL` (`postgres://…` ⇒ Postgres).
- Tạo chuỗi migration riêng cho Postgres (`migrate:create initial_pg` trên DB trống).
- Chuyển dữ liệu bằng Local API (export JSON → import), giữ nguyên `code`, `slug`, `sku`; id có thể đổi nên phải ánh xạ lại quan hệ.
- Bật `pg_trgm` + `unaccent` cho tìm kiếm; thêm index theo [SDD – dữ liệu](../sdd/02-data-design.md#5-index).

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |
|---|---|---|
| **Postgres managed (chọn)** | Backup/PITR có sẵn, nhiều instance, full-text | Thêm chi phí (~10–25 USD/tháng) |
| Giữ SQLite + Litestream | Rẻ, đơn giản | Vẫn một instance; ít người trong đội quen vận hành |
| MySQL | Phổ biến ở VN | Payload hỗ trợ Postgres tốt hơn |

## Hệ quả
- Cần môi trường Postgres để chạy toàn bộ test integration trước khi chuyển – chưa có nên đang để *Đề xuất*.
- Migration SQLite hiện tại (`src/payload/migrations/`) không dùng cho Postgres.
- Backup: `pg_dump` hằng ngày, giữ 14 bản, thử restore hằng tháng (RPO 24 h, RTO 4 h).
