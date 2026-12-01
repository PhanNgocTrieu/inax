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

Yêu cầu: Node 22.23+ (hoặc 24.22+), pnpm 9+ (tự bật qua corepack nếu thiếu).

Cách nhanh nhất là dùng script `run.sh` ở thư mục gốc. Script tự kiểm tra công cụ, cài phụ thuộc, tạo `web/.env` với secret ngẫu nhiên và seed DB khi cần:

```bash
./run.sh                  # dev: http://localhost:3000 (tự đổi cổng nếu bận) · quản trị: /admin
./run.sh dev --large      # dev + dữ liệu giả cỡ lớn
./run.sh dev --fresh      # sao lưu DB cũ (*.db.bak-<thời gian>) rồi seed DB mới
./run.sh prod             # migrate + build standalone + chạy production (DB greenhabitat-prod.db)
./run.sh test             # tsc + eslint + vitest + Playwright e2e
./run.sh help             # mọi lệnh và tuỳ chọn (-p cổng, --db, -y, seed, seed-large, prototype, docker)
```

Nếu DB dev có schema cũ (chưa có bảng `payments`), script dừng lại và hướng dẫn chạy với `--fresh`; DB cũ không bị sửa.

Chạy thủ công:

```bash
cd web
pnpm install
cp .env.example .env      # điền PAYLOAD_SECRET (openssl rand -hex 32) và SEED_ADMIN_PASSWORD
pnpm seed                 # dữ liệu mẫu: 6 danh mục, 18 sản phẩm, 6 dự án, mã GREEN5, tài khoản admin
pnpm seed:large           # (tuỳ chọn) thêm dữ liệu giả cỡ lớn: 300 SP, 120 khách, 400 đơn, 250 lead, 80 báo giá
pnpm dev                  # http://localhost:3000 · quản trị: http://localhost:3000/admin
```

- Khi chưa có khóa cổng thanh toán, VNPAY/MoMo/ZaloPay/thẻ dùng **cổng mô phỏng**, nên vẫn thử được trọn luồng mua hàng.
- Nếu chạy ở cổng khác 3000, đặt `NEXT_PUBLIC_SITE_URL` cho khớp, nếu không trang sẽ chuyển hướng sai sau khi đặt hàng.
- Prototype tĩnh: `python3 -m http.server 8000` ở thư mục gốc.

Hướng dẫn chi tiết về API bán hàng, cấu hình cổng thanh toán thật và triển khai Docker có trong [`web/README.md`](web/README.md).

## Công nghệ

Next.js 16.4 (App Router, Turbopack) · React 19 · Payload CMS 3.93 (admin tiếng Việt, REST/GraphQL) · SQLite cho dev/demo, PostgreSQL cho production (kế hoạch) · VNPAY, MoMo, ZaloPay, VietQR + SePay · three.js / React Three Fiber / model-viewer (3D, AR) · email qua SMTP · Vitest, Playwright · Docker (Next standalone, dữ liệu bền trong volume `/data`).

## Tính năng hiện có

**Website khách hàng**
- Trang chủ kiểu tạp chí, mega menu sản phẩm và không gian, tìm kiếm tức thì **không cần gõ dấu** (theo tên, mã SP, thương hiệu, danh mục).
- Danh sách sản phẩm lọc theo không gian, màu, giá, bề mặt, xuất xứ; bộ lọc nằm trên URL (chia sẻ được, bấm Back vẫn giữ).
- Trang chi tiết: chọn kích thước/bề mặt, **máy tính diện tích → số hộp**, đặt mẫu, báo giá số lượng lớn, tab **3D**: xem tấm mẫu, lát 3×3 m theo kích thước thật (thẳng, so le, xương cá), phòng mẫu, thiết bị vệ sinh, AR khi có file 3D.
- Giỏ hàng: sửa số lượng trực tiếp (tự làm tròn theo hộp), tự cập nhật giá mới nhất. Checkout 1 trang, thanh đặt hàng dính đáy trên điện thoại, xuất VAT.
- Trang đơn hàng có QR chuyển khoản và tiến trình đơn. Tra cứu đơn bằng mã đơn + SĐT. Email xác nhận đơn và thanh toán.
- Trang yêu thích, chi tiết dự án (kèm vật liệu đã dùng), trang báo giá B2B cho khách chấp nhận và đặt cọc online.

**Quản lý bán hàng (/admin)**
- Bảng điều khiển: doanh thu 30 ngày, đơn đã chốt, lead mới, báo giá chờ khách, việc cần xử lý, sản phẩm bán chạy, tồn kho thấp.
- Đơn hàng: quy trình trạng thái có kiểm soát, lịch sử trạng thái, sổ giao dịch chống ghi trùng, tự trừ và trả kho, tự hủy đơn quá hạn thanh toán.
- Khách hàng tự gộp theo số điện thoại; yêu cầu báo giá/đặt mẫu/đặt lịch (CRM mini); báo giá B2B có giá riêng và chiết khấu, khách chấp nhận thì thành đơn.
- Phân quyền: quản trị, bán hàng, kho, biên tập nội dung. Email thông báo đơn mới, thanh toán và lead cho nhân viên.

## Việc cần làm tiếp

Đợt hoàn thiện 12/2026 đã xử lý các rủi ro chính (thanh toán, tồn kho, phân quyền, lỗ hổng phụ thuộc, hiệu năng, UX mobile). Còn lại:

1. **Hạ tầng trước khi nhận tiền thật:** chuyển PostgreSQL + lưu ảnh trên R2/S3 (cần môi trường để kiểm thử), backup tự động, Sentry, lên lịch gọi `/api/shop/cron`, đối soát giao dịch với cổng, khóa cổng thanh toán thật.
2. **Bán hàng:** biến thể sản phẩm có giá/tồn kho riêng, vùng vận chuyển, Zalo ZNS, hóa đơn điện tử, nhập sản phẩm từ Excel.
3. **Ra mắt:** GA4/Pixel (kèm đồng ý cookie), thông báo website với Bộ Công Thương, chính sách chính thức, ảnh và dữ liệu thật.
4. **Tăng trưởng:** tài khoản khách đăng nhập OTP + bảng giá nhà thầu, cảnh phòng mẫu 3D chi tiết, blog.

Chi tiết từng hạng mục ở `.claude/skills/solution-architect`.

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
| `git` | Quy tắc commit/PR (đứng tên pntrieu) |
| `reports` | Ghi nhận kết quả sau mỗi yêu cầu |

## Kiểm thử

```bash
cd web
./node_modules/.bin/tsc --noEmit && pnpm lint      # typecheck + lint
pnpm test:int                                     # 35 test: giá, đơn hàng/thanh toán (DB tạm), chữ ký cổng, 3D
pnpm test:e2e                                     # 18 test Playwright desktop + mobile (tự chạy server riêng cổng 3301)
pnpm build                                        # build production
```

`pnpm test:e2e` dùng Chrome cài sẵn trên máy (đặt `PW_CHANNEL=chromium` nếu dùng trình duyệt của Playwright). Cần dừng `pnpm dev` khác trong cùng thư mục trước khi chạy.

## Cần doanh nghiệp cung cấp

Logo, hotline/Zalo OA/email/mã số thuế, giờ mở cửa, danh sách thương hiệu phân phối, file Excel sản phẩm và ảnh, ảnh showroom và dự án, chính sách giao hàng/đổi trả/bảo hành, tài khoản ngân hàng nhận tiền, model 3D từ hãng (nếu có). Danh sách đầy đủ ở `docs/TINH-NANG.md §7`.
