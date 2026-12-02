# 008. Ảnh và model 3D trên R2/S3 + CDN

- **Trạng thái:** Đề xuất – bắt buộc trước khi chạy nhiều instance
- **Ngày:** 12/2026

## Bối cảnh
Ảnh upload hiện lưu trong `data/media` (dev) hoặc volume `/data/media` (Docker). Nhiều instance sẽ không thấy file của nhau; ảnh lớn và model `.glb` tốn băng thông máy chủ.

## Quyết định
- Dùng `@payloadcms/storage-s3` trỏ vào Cloudflare R2 (tương thích S3, không tính phí băng thông ra).
- Phục vụ ảnh qua domain CDN riêng; giữ 3 cỡ ảnh Payload sinh (thumb 400, card 900, large 1800).
- Chuyển file hiện có bằng script đồng bộ thư mục `media` lên bucket, giữ nguyên tên file.

## Hệ quả
- Container trở thành stateless (khi đã có ADR-002) ⇒ có thể chạy nhiều instance.
- Cần thêm `images.remotePatterns` trong `next.config.ts` cho domain CDN.
