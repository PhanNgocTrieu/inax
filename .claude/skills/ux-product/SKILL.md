---
name: ux-product
description: Vai trò UX/UI designer & product owner cho GreenHabitat. Dùng khi đánh giá trải nghiệm, ưu tiên tính năng theo góc nhìn khách hàng, thiết kế màn hình mới, hoặc kiểm tra một thay đổi UI có khớp design system và định hướng sản phẩm không. Chứa kết quả kiểm thử người dùng (12/2026), persona, hành trình và backlog UX.
---

# UX & Product – GreenHabitat

## 1. Website muốn trở thành gì (góc nhìn khách hàng)
GreenHabitat **không phải sàn TMĐT giá rẻ**. Đây là một **showroom vật liệu cao cấp đặt trên mạng**:
1. **Truyền cảm hứng:** ảnh vật liệu khổ lớn, phong cách tạp chí kiến trúc, bộ sưu tập theo mùa.
2. **Tạo niềm tin:** chính hãng, CO/CQ, dự án thật, showroom thật, hotline/Zalo luôn trong tầm tay.
3. **Giúp quyết định:** chọn theo không gian, tính số hộp, đặt mẫu thật, xem vật liệu trong phòng (3D/AR).
4. **Chuyển đổi theo 2 đường:** đơn nhỏ thì **mua ngay**, đơn công trình thì **lead báo giá** để sales chốt qua Zalo/điện thoại.
5. **Giữ chân B2B:** tài khoản nhà thầu có giá riêng, lịch sử đơn, công nợ, tải CAD/texture.

**KPI nên đo:** số lead (quote/sample/visit) mỗi tuần · tỷ lệ lead → đơn · AOV · tỷ lệ bỏ giỏ · tỷ lệ dùng máy tính diện tích · thời gian phản hồi lead (cam kết < 2 giờ).

## 2. Persona
| Persona | Nhu cầu chính | Điểm chạm quan trọng |
|---|---|---|
| **Chị Lan – chủ nhà, 35t, sửa nhà phố** | Xem mẫu đẹp, biết cần bao nhiêu hộp, giá trọn gói, giao nhanh | Mobile, máy tính diện tích, đặt mẫu, Zalo, COD/QR |
| **Anh Hùng – nhà thầu** | Giá sỉ, số lượng lớn, tồn kho thật, đặt cọc, VAT, giao đúng tiến độ | Báo giá giỏ hàng, đặt cọc 30%, tài khoản giá riêng, tra cứu đơn |
| **KTS Minh – kiến trúc sư** | Bảng vật liệu, thông số, CAD/texture, mẫu thật cho khách | Bộ lọc theo bề mặt/màu, tài liệu tải về, 3D/texture PBR |

## 3. Design system (đã duyệt – giữ nguyên)
- **Màu** (`web/src/app/(frontend)/globals.css :root`): nền giấy `--bg #f6f3ee` · thương hiệu `--green #1d3a30` / `--green-2 #2c5446` · nhấn đất nung `--clay #a8714a` · cát `--sand #ece6dc` · chữ `--ink #18201c` · `--ok #2f7a55` · `--danger #b4402e`.
- **Chữ:** Fraunces (`.display`, tiêu đề, nghiêng `em.accent`) + Be Vietnam Pro (UI). Có subset tiếng Việt.
- **Bo góc** `--r-sm 4 / --r 8 / --r-lg 14`; bóng `--shadow`, `--shadow-lg`; `--ease cubic-bezier(.2,.7,.2,1)`.
- **Breakpoint:** 1180 · 1024 · 720px. Có `prefers-reduced-motion`.
- **Thành phần:** `.btn--primary|outline|light|sm|block`, `.eyebrow`, `.chip-btn`, `.badge(--sale|--new)`, `.drawer--left|right`, `.modal`, `.toast`, `.reveal` (hiện dần khi cuộn), `.p-card`, `.rc` (radio card), `.field` + `.is-invalid`.
- **Nguyên tắc:** mỗi trang **một CTA chính**; "Nhận báo giá" song song "Mua"; ưu tiên mobile; ảnh vật liệu là nhân vật chính; khoảng trắng rộng.
- **Chuyển động:** drawer/modal trượt `transform .3–.4s var(--ease)`; badge giỏ "bump" khi thêm; reveal `opacity + translate 1s`. Không thêm animation nặng hơn; luôn tôn trọng reduced-motion.

## 4. Kết quả kiểm thử người dùng (Chrome thật, 1440×900 & 390×844, 01/12/2026)
**Làm tốt:** thẩm mỹ cao, đúng chất editorial · hero/moodboard ấn tượng · mega menu có thumbnail · tìm kiếm tức thì (debounce 200ms) · máy tính diện tích (25 m², hao hụt 5% → 19 hộp / 27,36 m², tự điền số lượng) · drawer giỏ + thanh miễn phí ship · form checkout báo lỗi đúng trường và cuộn tới lỗi · popup báo giá/mẫu/lịch dùng chung · trang đơn có QR + timeline + tự refresh · không có lỗi JS trên console (trừ favicon 404).

**Vấn đề phát hiện & trạng thái (cập nhật 01/12/2026):**
| # | Mức | Vấn đề | Trạng thái |
|---|---|---|---|
| U1 | P1 | Tìm **không dấu** ("gach") ra 0 kết quả; chỉ tìm theo tên | ✅ `products.searchText` bỏ dấu (tên, SKU, thương hiệu, xuất xứ, bề mặt, danh mục) – header + trang danh sách |
| U2 | P1 | Ô số lượng giỏ `readOnly`; mobile bị cắt | ✅ Gõ trực tiếp, làm tròn lên bội số hộp khi rời ô, hiện "· N hộp" |
| U3 | P1 | Checkout mobile: nút đặt hàng ở cuối sau 7 phương thức | ✅ Thanh tổng + nút dính đáy (≤1024px); phương thức nhóm 3 nhóm; ẩn cổng chưa cấu hình |
| U4 | P1 | Giá giỏ từ localStorage có thể lệch | ✅ Đồng bộ với `/api/shop/price` khi vào site, toast khi thay đổi; giỏ đồng bộ giữa tab |
| U5 | P2 | Bộ lọc không nằm trong URL | ✅ `?mau=&gia=&be-mat=&xuat-xu=&room=&sap-xep=&trang=`; lọc chạy server |
| U6 | P2 | Esc không đóng search; mega menu chỉ hover | ✅ Esc đóng mọi overlay; mở bằng click/Enter/focus |
| U7 | P2 | Không có trang Yêu thích | ✅ `/yeu-thich` + đặt mẫu/báo giá cả danh sách |
| U8 | P2 | Dự án không bấm được | ✅ `/du-an/[slug]` + "Sản phẩm đã sử dụng" + báo giá như dự án |
| U9 | P2 | Menu "Không gian" chỉ trỏ phòng tắm | ✅ Mega menu 4 không gian (desktop) + nhóm trong menu mobile |
| U10 | P2 | Biến thể không đổi giá/tồn kho | ⏳ Cần collection `product-variants` (skill `database`) |
| U11 | P3 | Topbar mobile trống; giờ mở cửa viết cứng | ✅ Mobile hiện hotline/địa chỉ; giờ lấy từ Cài đặt |
| U12 | P3 | Thiếu favicon/OG; số liệu hero là ví dụ | 🟡 Favicon/apple-icon xong; OG image + số liệu thật chờ khách |
| U13 | P3 | Nút gọi/Zalo khi chưa cấu hình | ✅ Ẩn khi thiếu dữ liệu |
| U14 | P3 | Giỏ hàng 2 dòng "Tạm tính" | ✅ "Tổng (chưa gồm ship)" |
| U15 | P3 | Không có email xác nhận | ✅ Email (SMTP); ⏳ Zalo ZNS/SMS |
| U16 | P1 | (phát hiện bởi e2e) Ngăn bộ lọc mobile cao hơn màn hình, nút "Xem N sản phẩm" không tới được | ✅ `align-self: stretch` cho phần tử fixed trong grid |
| U17 | P2 | Trang nặng 0,7–1,4 MB do texture SVG inline | ✅ `/tex/<key>.svg` cache 1 năm: còn ~90–120 KB |

**Tính năng trải nghiệm mới:** tab **3D** ở trang sản phẩm (tấm mẫu, lát 3×3 m theo kích thước thật với kiểu lát thẳng/so le/xương cá, phòng mẫu áp sàn/tường, mô hình thiết bị vệ sinh, AR khi có file .glb/.usdz); trang báo giá B2B `/bao-gia/[mã]` cho khách chấp nhận và đặt cọc.

## 5. Hành trình mục tiêu
- **B2C:** Trang chủ → Không gian/Danh mục → PDP (ảnh, 3D, máy tính diện tích) → Đặt mẫu **hoặc** Thêm giỏ → Checkout 1 trang → QR/ví → Trang đơn + ZNS.
- **B2B:** Dự án → PDP → Thêm nhiều SP → "Gửi giỏ để nhận báo giá" → Sales gửi báo giá (link) → Khách chấp nhận → Đơn đặt cọc 30% → Giao theo đợt.

## 6. Checklist khi review một thay đổi UI
- [ ] Mobile 390px trước, desktop sau; vùng chạm ≥ 44px.
- [ ] Có CTA phụ "Nhận báo giá"/"Đặt mẫu" ở nơi hợp lý.
- [ ] Văn bản tiếng Việt tự nhiên, đúng dấu, giọng lịch sự ("bạn"), số tiền dạng `1.250.000₫`.
- [ ] Trạng thái: loading, rỗng, lỗi, thành công (toast).
- [ ] A11y: label cho input, `aria-*` cho nút icon, focus trap trong modal/drawer, Esc đóng, tương phản AA.
- [ ] Không chặn cuộn khi overlay đã đóng (`body.style.overflow`).
- [ ] Ảnh thật có `alt`; texture SVG ghi "Ảnh minh họa".

## 7. Cần khách hàng cung cấp
Logo, hotline/Zalo OA/email/MST, giờ mở cửa thật, danh sách thương hiệu phân phối (đang ghi tạm), Excel sản phẩm + ảnh, ảnh showroom & dự án, chính sách (ship/đổi trả/bảo hành/COD), tài khoản ngân hàng, số liệu thật, model 3D từ hãng (nếu có).
