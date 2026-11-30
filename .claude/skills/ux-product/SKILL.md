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

**Vấn đề (ưu tiên P1 → P3):**
| # | Mức | Vấn đề | Đề xuất |
|---|---|---|---|
| U1 | P1 | Tìm **không dấu** ("gach") ra 0 kết quả; chỉ tìm theo tên | Cột `searchText` bỏ dấu (slugify) + tìm cả SKU/danh mục/thương hiệu |
| U2 | P1 | Giỏ hàng: ô số lượng `readOnly`, không gõ được 47,5 m²; mobile bị cắt "27,3…" | Cho nhập, làm tròn lên bội số `boxM2` khi blur; nới rộng ô |
| U3 | P1 | Checkout mobile: tóm tắt + nút đặt hàng ở cuối, sau 7 phương thức TT | Thanh tổng tiền + CTA dính đáy màn hình; nhóm TT: "Online / Chuyển khoản / Khi nhận hàng" |
| U4 | P1 | Giá trong giỏ lấy từ localStorage → có thể lệch giá server mà không báo | Gọi `/api/shop/price` khi mở giỏ; báo "giá đã thay đổi" |
| U5 | P2 | Bộ lọc catalog không lưu vào URL (không chia sẻ được, Back mất lọc, không SEO) | Đồng bộ `?color=&price=&finish=&page=` |
| U6 | P2 | Esc không đóng overlay tìm kiếm; mega menu chỉ mở bằng hover (tablet/bàn phím không mở) | Esc handler chung; mở bằng click/focus |
| U7 | P2 | Yêu thích lưu được nhưng **không có trang xem lại** | `/yeu-thich` hoặc tab trong tài khoản; "So sánh" sau |
| U8 | P2 | Thẻ dự án không bấm được, chưa có `/du-an/[slug]`, chưa nối sang sản phẩm đã dùng | Trang chi tiết dự án + "Vật liệu trong dự án này" |
| U9 | P2 | Menu "Không gian" chỉ trỏ tới phòng tắm | Mega menu không gian (4 phòng) |
| U10 | P2 | Biến thể kích thước/bề mặt **không đổi giá/tồn kho** | Mô hình Variant (xem `database`, `sales-oms`) |
| U11 | P3 | Topbar mobile là dải xanh trống; giờ mở cửa ở topbar **viết cứng** khác Settings | Ẩn hẳn topbar mobile hoặc hiện hotline; đọc `settings.hours` |
| U12 | P3 | Chưa có favicon/OG image; số liệu hero (2.000+, 350+) là số ví dụ | Chờ logo & số liệu thật |
| U13 | P3 | Nút gọi/Zalo khi chưa cấu hình → `tel:` rỗng | Ẩn nút khi thiếu dữ liệu |
| U14 | P3 | Giỏ hàng: 2 dòng cùng nhãn "Tạm tính" | Dòng cuối đổi thành "Tổng (chưa gồm ship)" |
| U15 | P3 | Sau đặt hàng không có email/SMS/ZNS xác nhận | Giai đoạn 3 |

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
