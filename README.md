# GreenHabitat – Website vật liệu xây dựng & trang trí nội thất

Website bán hàng + trang quản trị cho **GreenHabitat** (Công ty TNHH Thương mại TNT Thịnh Phát, showroom 267 Thái Văn Lung, Hòa Xuân, Đà Nẵng): gạch ốp lát, đá tự nhiên, sàn gỗ, thiết bị vệ sinh, tấm ốp, sơn & vật liệu hoàn thiện.

Website là một **"showroom online"** cho hai nhóm khách:
- **Chủ nhà (B2C):** xem mẫu theo không gian, tính số hộp cần mua, đặt mẫu miễn phí, mua và thanh toán online.
- **Nhà thầu / kiến trúc sư (B2B):** gửi giỏ hàng để nhận báo giá, đặt cọc 30%, xuất hóa đơn VAT, tải tài liệu kỹ thuật.

## Cấu trúc repo

| Đường dẫn | Nội dung |
|---|---|
| `web/` | **Ứng dụng chính**: Next.js 16 + Payload CMS 3 (website, trang quản trị `/admin`, API bán hàng, thanh toán) |
| `docs/TINH-NANG.md` | Đặc tả UI/UX, sitemap, tính năng, mô hình dữ liệu, lộ trình |
| `index.html`, `assets/` | Prototype tĩnh giai đoạn 1 (đã duyệt), chỉ để tham khảo |
| `.claude/skills/` | Tài liệu theo vai trò/thành phần cho dev và AI agent (xem bên dưới) |

## Bắt đầu nhanh

Yêu cầu: Node 22.23+ (hoặc 24.22+), pnpm 9+.

```bash
cd web
pnpm install
cp .env.example .env      # điền PAYLOAD_SECRET (openssl rand -hex 32) và SEED_ADMIN_PASSWORD
pnpm seed                 # dữ liệu mẫu: 6 danh mục, 18 sản phẩm, 6 dự án, mã GREEN5, tài khoản admin
pnpm dev                  # http://localhost:3000 · quản trị: http://localhost:3000/admin
```

- Khi chưa có khóa cổng thanh toán, VNPAY/MoMo/ZaloPay/thẻ dùng **cổng mô phỏng**, nên vẫn thử được trọn luồng mua hàng.
- Nếu chạy ở cổng khác 3000, đặt `NEXT_PUBLIC_SITE_URL` cho khớp, nếu không trang sẽ chuyển hướng sai sau khi đặt hàng.
- Prototype tĩnh: `python3 -m http.server 8000` ở thư mục gốc.

Hướng dẫn chi tiết về API bán hàng, cấu hình cổng thanh toán thật và triển khai Docker có trong [`web/README.md`](web/README.md).

## Công nghệ

Next.js 16.4 (App Router, Turbopack) · React 19 · Payload CMS 3.93 (admin tiếng Việt, REST/GraphQL) · SQLite cho dev/demo, PostgreSQL cho production (kế hoạch) · VNPAY, MoMo, ZaloPay, VietQR + SePay · Vitest, Playwright · Docker (Next standalone, dữ liệu bền trong volume `/data`).

## Tính năng hiện có

- Trang chủ kiểu tạp chí, mega menu, tìm kiếm tức thì, mua theo không gian.
- Danh sách sản phẩm có bộ lọc (không gian, màu, giá, bề mặt, xuất xứ), sắp xếp, phân trang.
- Trang chi tiết: chọn kích thước/bề mặt, **máy tính diện tích → số hộp**, đặt mẫu, báo giá số lượng lớn, thông số, tài liệu.
- Giỏ hàng (lưu trên trình duyệt) và checkout 1 trang: 3 cách giao hàng, 7 phương thức thanh toán, mã giảm giá, xuất VAT. Giá luôn được tính lại ở server.
- Trang đơn hàng có QR chuyển khoản, tiến trình đơn, tự cập nhật khi nhận tiền. Khách tra cứu đơn bằng mã đơn + số điện thoại.
- Quản trị: sản phẩm, danh mục, dự án, đơn hàng (lịch sử giao dịch), yêu cầu báo giá/đặt mẫu/đặt lịch (CRM mini), mã giảm giá, nhân viên, cài đặt website.

## Việc cần làm tiếp

Kết quả review và kiểm thử ngày 01/12/2026, chi tiết trong `.claude/skills/solution-architect`:

1. **Trước khi nhận tiền thật:** nâng `next` lên ≥ 16.4.5 và `sharp` lên ≥ 0.35.5 (lỗ hổng bảo mật) · sửa ghi nhận thanh toán (chống cộng trùng, kiểm tra số tiền) · kiểm tra và trừ tồn kho · phân quyền theo vai trò · giới hạn tần suất form · chuyển sang PostgreSQL + lưu ảnh trên R2/S3 · email xác nhận · backup và giám sát.
2. **Vận hành bán hàng:** biến thể sản phẩm có giá/tồn kho riêng, vùng vận chuyển, báo giá B2B chuyển thành đơn, thông báo Zalo ZNS, báo cáo doanh thu.
3. **Trải nghiệm:** tìm kiếm không dấu, nhập số lượng trong giỏ, thanh đặt hàng dính đáy trên mobile, bộ lọc lưu vào URL, trang yêu thích, trang chi tiết dự án.
4. **Ra mắt:** SEO, đo lường, thông báo website với Bộ Công Thương, chính sách chính thức.
5. **Tăng trưởng:** tài khoản nhà thầu + bảng giá riêng, xem vật liệu 3D, phòng mẫu, AR.

## Tài liệu cho từng vai trò (`.claude/skills/`)

| Skill | Dành cho |
|---|---|
| `greenhabitat-overview` | Mọi người: bối cảnh, bản đồ mã nguồn, quy ước. **Đọc đầu tiên** |
| `ux-product` | UX/UI, product owner: persona, design system, kết quả kiểm thử, backlog UX |
| `frontend` | Trang, component, CSS, SEO |
| `backend-cms` | Payload collections, phân quyền, hooks, migrations |
| `database` | Schema đầy đủ, dữ liệu giả, chuyển PostgreSQL |
| `sales-oms` | Giá, đơn hàng, tồn kho, coupon, báo giá B2B, báo cáo |
| `payments` | VNPAY, MoMo, ZaloPay, VietQR/SePay, checklist go-live |
| `product-3d` | Viewer 3D, phòng mẫu, AR, pipeline model |
| `solution-architect` | Kiến trúc, ADR, bảo mật, phi chức năng, lộ trình |
| `qa-testing` | Smoke test, kịch bản API, script kiểm thử UI bằng Chrome |
| `devops` | Môi trường, Docker, triển khai, nâng cấp, backup |
| `reports` | Ghi nhận kết quả sau mỗi yêu cầu |

## Kiểm thử

```bash
cd web
./node_modules/.bin/tsc --noEmit                                                     # typecheck
pnpm exec vitest run --config ./vitest.config.mts tests/int/payments.int.spec.ts     # chữ ký cổng thanh toán
node ../.claude/skills/qa-testing/ux-smoke.mjs /tmp/gh-shots http://localhost:3000   # kiểm thử UI (tạo đơn thật trong DB dev)
```

`pnpm lint` và bộ e2e Playwright hiện chưa chạy được. Cách sửa có trong skill `qa-testing`.

## Cần doanh nghiệp cung cấp

Logo, hotline/Zalo OA/email/mã số thuế, giờ mở cửa, danh sách thương hiệu phân phối, file Excel sản phẩm và ảnh, ảnh showroom và dự án, chính sách giao hàng/đổi trả/bảo hành, tài khoản ngân hàng nhận tiền, model 3D từ hãng (nếu có). Danh sách đầy đủ ở `docs/TINH-NANG.md §7`.
