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

## Đã hiện thực (12/2026)
```
products: model3d (.glb) · arModel (.usdz) · layout (straight|offset|herringbone)   ← migration 20261130_191134
features/viewer-3d/surface.ts        HÀM THUẦN + test: parseTileSize ("60×60 cm", "1900×190×14 mm"…), finishPBR,
                            defaultLayout, layoutTiles (thẳng / so le / xương cá chuẩn), fixtureKindOf, tilesPerM2
features/viewer-3d/parts.tsx  useSourceImage, useTileTexture (canvas: ảnh nguồn + ron, repeat theo kích thước thật),
                            TiledPlane, Herringbone (InstancedMesh + clipping), SampleTile, Fixture (lavabo/bồn cầu/vòi lathe)
features/viewer-3d/Viewer3D   Canvas R3F (frameloop="demand", dpr ≤ 1.75, ACES), chế độ Tấm mẫu · Lát 3×3 m · Trong phòng
                            (sàn/tường), chọn kiểu lát & bề mặt; có model3d ⇒ <model-viewer> + AR; không WebGL ⇒ fallback
ProductDetail → Gallery     nút "3D" khi SP có kích thước / là thiết bị vệ sinh / có model3d; Viewer3D qua next/dynamic ssr:false
types/model-viewer.d.ts     khai báo JSX cho <model-viewer>
```
- Đã kiểm thử: tải lười (7 chunk JS chỉ tải khi bấm 3D), cả 4 nhóm SP vẽ ra nội dung, không lỗi console, e2e "xem 3D".
- Ảnh nguồn: ảnh thật `images[0]`; chưa có ảnh ⇒ `/tex/<key>.svg` (texture.ts) nạp bằng ImageLoader.
- Bản phòng mẫu hiện là hình khối đơn giản (sàn 4×4 m, 2 tường, sofa/bàn để ước lượng tỉ lệ).
- Chưa kiểm thử đầu-cuối với file .glb/.usdz thật (chưa có model). Khi có: upload vào Media → gán `model3d`/`arModel` → mở tab 3D.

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
4. Upload vào Media (thêm mimeType `model/gltf-binary`, `model/vnd.usdz+zip` vào `payload/collections/Media.ts`) và gán `model3d`/`arModel`. Production nên để trên R2/S3 + CDN, header `Cache-Control: immutable`.
5. Poster: render ảnh PNG từ model làm `poster` (LCP & khi chưa tải 3D).

## Room visualizer – bước tiếp
- Thay phòng khối hiện tại bằng 4 cảnh GLB theo `ROOMS` (≤ 3 MB, lightmap nướng sẵn), mesh đặt tên `surface:floor`, `surface:wall-a`, `surface:counter`…
- Cho chọn SP khác cho từng bề mặt (lọc theo `rooms`/danh mục), "Thêm tất cả vào giỏ", "Nhận báo giá cho phối cảnh này" (gửi `requests` kèm `productIds` + ảnh `canvas.toDataURL` – Canvas đã bật `preserveDrawingBuffer`).
- Lưu cấu hình vào URL (`?floor=<slug>&wall=<slug>`) để chia sẻ qua Zalo. Poster PNG cho model vật thể.

## Hiệu năng & a11y
- Mobile tầm trung là mục tiêu: `dpr={[1, 1.75]}`, `frameloop="demand"`, tắt shadow động, dùng `ContactShadows` nướng.
- Luôn có fallback ảnh + text khi WebGL không khả dụng; nút điều khiển có nhãn tiếng Việt; tôn trọng `prefers-reduced-motion` (tắt auto-rotate).
- Đo: LCP trang SP không đổi khi thêm 3D (3D tải sau tương tác).

## Kiểm thử
- Kiểm tra từng model trên https://gltf-viewer.donmccurdy.com và `gltf-validator` (0 lỗi).
- Thử trên iPhone (Quick Look) + Android (Scene Viewer); đo FPS ≥ 30 trên máy tầm trung.
- Snapshot test hàm thuần: parse kích thước, tính repeat UV, sinh layout xương cá.
