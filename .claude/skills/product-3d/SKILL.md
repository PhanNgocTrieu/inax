---
name: product-3d
description: Xây dựng mô hình & trải nghiệm 3D cho sản phẩm GreenHabitat – viewer 3D trên trang sản phẩm, xem vật liệu trong phòng mẫu (room visualizer), AR trên điện thoại, pipeline tạo/tối ưu model glTF và vật liệu PBR. Dùng khi làm bất kỳ việc gì liên quan three.js, react-three-fiber, model-viewer, file .glb/.usdz hay texture PBR.
---

# Product 3D – GreenHabitat

## Vì sao & phạm vi
Khách mua vật liệu cần **thấy vật liệu trong không gian**: gạch/đá/sàn quyết định bằng cảm giác bề mặt và cách lát. Đặc tả gốc ghi "ảnh 360°, xem trước trong phòng mẫu" (giai đoạn 2/5) và tài liệu "CAD/texture 3D" cho kiến trúc sư. Chia 2 nhóm sản phẩm, 2 cách làm:

| Nhóm | Ví dụ (seed) | Cách dựng 3D | File cần |
|---|---|---|---|
| **Vật liệu bề mặt** (≈80% SP): gạch, đá, sàn gỗ, tấm ốp, sơn | Terrazzo Venezia 60×60, Calacatta 80×160, sàn sồi | **Thủ tục (procedural)**: hình học sinh bằng code (viên gạch/tấm/thanh ván có vát cạnh, ron), vật liệu PBR từ ảnh/texture | Ảnh albedo seamless (+ normal, roughness nếu có), kích thước viên (mm), kiểu lát |
| **Vật thể** : thiết bị vệ sinh, vòi, phụ kiện | Lavabo Oval 560×360, Bồn cầu Aqua, Vòi Brushed Gold | **Model glTF/GLB** từ hãng (INAX/TOTO… thường có), dựng Blender, hoặc photogrammetry | `.glb` (web), `.usdz` (AR iOS) |

## Kiến trúc đề xuất
```
products (Payload) ── model3d → media (.glb)          ┐
                   ── arModel → media (.usdz)          │  field mới (migration)
                   ── materialMaps { albedo, normal, roughness } → media
                   ── tileSize { w, h, thicknessMm }   │
                   ── layout: straight|offset|herringbone|chevron
components/three/
  ProductViewer.tsx     <model-viewer> cho vật thể (GLB + AR, poster, lazy)  hoặc R3F
  MaterialPreview.tsx   R3F: tấm mẫu 3D xoay được, đổi bề mặt/ron, ánh sáng HDRI
  RoomVisualizer.tsx    R3F: phòng mẫu (tắm/bếp/khách/ngoài trời), click sàn/tường → gán vật liệu
lib/three/
  tileGeometry.ts       sinh InstancedMesh viên gạch theo tileSize + layout + ron
  materialFromProduct.ts  ProductView → MeshPhysicalMaterial (ảnh thật > texture.ts)
  textureCanvas.ts      chuyển SVG texture.ts → CanvasTexture (placeholder khi chưa có ảnh)
```
- **Thư viện:** `three` + `@react-three/fiber` + `@react-three/drei` (Environment, OrbitControls, ContactShadows, useGLTF, useTexture) cho visualizer; `@google/model-viewer` cho viewer vật thể + AR (WebXR/Scene Viewer Android, Quick Look iOS) – ít code nhất.
- **Chỉ tải phía client & khi cần:** `dynamic(() => import(...), { ssr: false })`, chỉ mount khi khách bấm tab "3D / Xem trong phòng" (IntersectionObserver). Không đưa three.js vào bundle trang chủ.
- Gallery hiện tại (`ProductDetail.tsx → Gallery`) thêm 1 thumbnail "3D" / "Trong phòng"; giữ ảnh làm mặc định (LCP).

## Vật liệu bề mặt – chi tiết
- **UV theo kích thước thật:** 1 đơn vị three = 1 m; viên 600×600 mm ⇒ `repeat = roomSize / 0.6`. Đọc `tileSize` (field mới); tạm thời parse `sizes[0]` (`"60×60 cm"`, `"80×160 cm"`, `"7.5×15 cm"`) bằng regex `(\d+(?:[.,]\d+)?)\s*×\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)`.
- **Ron (grout):** InstancedMesh viên gạch cách nhau 2–3 mm trên mặt phẳng màu ron, hoặc shader 1 mặt phẳng với mask ron (rẻ hơn cho phòng lớn).
- **Biến thể bề mặt → PBR:** Mờ `roughness 0.8` · Bán bóng `0.45` · Bóng kính `0.08 + clearcoat 1` · Honed `0.6` · Lau dầu (gỗ) `0.55`. Map bằng bảng trong `materialFromProduct.ts`.
- **Tránh lặp lộ:** xoay/ lật ngẫu nhiên từng viên (marble, terrazzo), offset UV ngẫu nhiên theo `seed` – tái dùng `rng(seed)` của `lib/texture.ts`.
- **Placeholder khi chưa có ảnh:** vẽ SVG `texture(spec)` lên `<canvas>` 1024px → `CanvasTexture` (sRGB). Ảnh thật luôn ưu tiên.
- **Kiểu lát:** thẳng, so le 1/2, xương cá, chevron (sàn gỗ) – hàm sinh vị trí/rotation trong `tileGeometry.ts`.

## Model vật thể – pipeline
1. Nguồn: model hãng (STEP/FBX/OBJ/GLB) → Blender: gộp mesh, áp vật liệu PBR (sứ: `roughness 0.15–0.3`, kim loại mạ: `metalness 1, roughness 0.2–0.35`), đặt gốc tọa độ ở đáy, đơn vị mét, mặt trước hướng +Z.
2. Xuất GLB → tối ưu: `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp` (hoặc KTX2). **Ngân sách:** ≤ 1,5 MB/model, ≤ 50k tam giác, texture ≤ 2048px.
3. AR iOS: xuất `.usdz` (Reality Converter / Blender USD) – `model-viewer` tham số `ios-src`.
4. Upload vào Media (thêm mimeType `model/gltf-binary`, `model/vnd.usdz+zip` vào `collections/Media.ts`) và gán `model3d`/`arModel`. Production nên để trên R2/S3 + CDN, header `Cache-Control: immutable`.
5. Poster: render ảnh PNG từ model làm `poster` (LCP & khi chưa tải 3D).

## Room visualizer (giai đoạn 5)
- 4 cảnh tương ứng `ROOMS` (`lib/constants.ts`): phòng tắm, bếp, khách, ngoài trời. Mỗi cảnh = 1 GLB (≤ 3 MB) có mesh đặt tên `surface:floor`, `surface:wall-a`, `surface:counter`… + ánh sáng nướng sẵn (lightmap) để nhẹ.
- Khách chọn bề mặt → chọn SP (lọc theo `rooms` và danh mục) → áp `materialFromProduct`. Nút "Thêm tất cả vào giỏ" + "Nhận báo giá cho phối cảnh này" (gửi `requests` kèm danh sách SP và ảnh chụp canvas `toDataURL`).
- Lưu cấu hình phối cảnh vào URL (`?floor=<slug>&wall=<slug>`) để chia sẻ qua Zalo.

## Hiệu năng & a11y
- Mobile tầm trung là mục tiêu: `dpr={[1, 1.75]}`, `frameloop="demand"`, tắt shadow động, dùng `ContactShadows` nướng.
- Luôn có fallback ảnh + text khi WebGL không khả dụng; nút điều khiển có nhãn tiếng Việt; tôn trọng `prefers-reduced-motion` (tắt auto-rotate).
- Đo: LCP trang SP không đổi khi thêm 3D (3D tải sau tương tác).

## Kiểm thử
- Kiểm tra từng model trên https://gltf-viewer.donmccurdy.com và `gltf-validator` (0 lỗi).
- Thử trên iPhone (Quick Look) + Android (Scene Viewer); đo FPS ≥ 30 trên máy tầm trung.
- Snapshot test hàm thuần: parse kích thước, tính repeat UV, sinh layout xương cá.
