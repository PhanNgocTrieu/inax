# 006. 3D: model-viewer cho vật thể, R3F procedural cho vật liệu, tải lười

- **Trạng thái:** Đã áp dụng
- **Ngày:** 12/2026

## Bối cảnh
Khách muốn hình dung gạch/sàn/đá khi lát trong phòng. Chưa có model hay ảnh PBR thật từ nhà cung cấp; phần lớn khách xem trên điện thoại 4G.

## Quyết định
- **Vật liệu bề mặt** (gạch, đá, sàn): vẽ procedural bằng three.js + @react-three/fiber, tham số từ kích thước viên và kiểu lát (`features/viewer-3d/surface.ts` – hàm thuần có unit test).
- **Vật thể** (thiết bị vệ sinh): `@google/model-viewer` với `.glb`, AR qua `.usdz` (iOS) / Scene Viewer (Android). Upload vào trường `model3d`, `arModel` của sản phẩm.
- Toàn bộ trình xem 3D **tải lười** (`next/dynamic`, `ssr: false`), chỉ khi khách mở tab 3D.

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |
|---|---|---|
| **Kết hợp procedural + model-viewer (chọn)** | Chạy ngay khi chưa có tài sản thật; AR có sẵn | Hai thư viện |
| Chỉ model-viewer | Một thư viện | Cần model cho từng vật liệu |
| Dịch vụ room visualizer bên thứ ba | Đẹp | Phí bản quyền, phụ thuộc ngoài |

## Hệ quả
- JS 3D không tính vào ngân sách 200 KB của trang sản phẩm.
- Khi có texture PBR thật: thay nguồn texture, giữ nguyên API của `surface.ts`.
