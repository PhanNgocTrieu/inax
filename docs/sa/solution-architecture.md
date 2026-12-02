# Tài liệu Kiến trúc Giải pháp (Solution Architecture Document)

| | |
|---|---|
| Hệ thống | GreenHabitat – website bán vật liệu xây dựng & trang quản trị bán hàng |
| Khách hàng | CÔNG TY TNHH THƯƠNG MẠI TNT THỊNH PHÁT |
| Phiên bản | 1.0 – 02/12/2026 |
| Trạng thái | Phản ánh hệ thống đang chạy trên nhánh `main` + kiến trúc mục tiêu khi lên production |
| Tài liệu liên quan | [Yêu cầu sản phẩm](../features.md) · [ADR](../adr/README.md) · [Thiết kế phần mềm (SDD)](../sdd/README.md) · [Triển khai](../deployment.md) |

Tài liệu này trả lời câu hỏi **"hệ thống được xây như thế nào và vì sao"** ở mức tổng thể: phạm vi, ràng buộc, các thành phần lớn, tích hợp bên ngoài, triển khai, bảo mật và yêu cầu phi chức năng. Chi tiết từng module, bảng dữ liệu và API nằm trong [SDD](../sdd/README.md).

---

## 1. Bối cảnh kinh doanh

GreenHabitat phân phối vật liệu hoàn thiện (gạch ốp lát, đá, sàn gỗ/SPC, thiết bị vệ sinh, tấm ốp, sơn) từ showroom tại Đà Nẵng. Website đóng vai trò **"showroom online"**:

- **B2C – chủ nhà:** xem mẫu, tính số hộp theo diện tích, đặt mẫu miễn phí, mua và thanh toán online, phần lớn trên điện thoại.
- **B2B – nhà thầu, kiến trúc sư:** gửi yêu cầu báo giá theo khối lượng, nhận báo giá riêng, đặt cọc, xuất hóa đơn VAT.
- **Nhân viên:** quản lý sản phẩm, đơn hàng, giao dịch, kho, khách hàng, báo giá và nội dung trong một trang quản trị tiếng Việt.

Thu lead (báo giá / đặt mẫu / đặt lịch) quan trọng ngang bán online, nên mọi trang sản phẩm đều có cả "Mua ngay" lẫn "Nhận báo giá".

### 1.1 Mục tiêu kiến trúc

| # | Mục tiêu | Cách đạt |
|---|---|---|
| G1 | Đưa lên mạng nhanh với chi phí vận hành thấp, phù hợp SME | Một ứng dụng duy nhất (monolith), một container, không cần đội vận hành riêng |
| G2 | Nhân viên tự quản lý dữ liệu mà không cần lập trình viên | Payload CMS sinh trang quản trị tiếng Việt từ cấu hình collection |
| G3 | Tiền và tồn kho luôn đúng, kể cả khi cổng thanh toán gọi lại nhiều lần | Giá tính lại ở server, sổ cái giao dịch chỉ thêm, máy trạng thái đơn, bút toán kho |
| G4 | Tốt cho SEO và nhanh trên 4G | Render phía server + ISR, URL tiếng Việt không dấu, 3D tải lười |
| G5 | Dễ nâng cấp khi doanh nghiệp lớn lên | Code chia module theo nghiệp vụ; đường chuyển sang PostgreSQL, lưu ảnh S3/R2, nhiều instance đã được vạch sẵn |

### 1.2 Phạm vi

**Trong phạm vi:** website khách (danh mục, sản phẩm, dự án, giỏ hàng, thanh toán, tra cứu đơn, báo giá B2B, yêu thích, xem vật liệu 3D/AR), API bán hàng, tích hợp VNPAY / MoMo / ZaloPay / VietQR + SePay, trang quản trị, email thông báo, việc định kỳ.

**Ngoài phạm vi giai đoạn hiện tại:** tài khoản khách hàng đăng nhập (OTP), bảng giá theo nhóm khách, biến thể sản phẩm có giá/tồn riêng, vùng vận chuyển theo tỉnh, hóa đơn điện tử, Zalo ZNS, tích hợp đơn vị vận chuyển. Các hạng mục này nằm trong [lộ trình](#10-lộ-trình-kỹ-thuật).

### 1.3 Bên liên quan

| Bên liên quan | Quan tâm chính |
|---|---|
| Chủ doanh nghiệp | Doanh thu, số lead, chi phí vận hành, tuân thủ pháp lý TMĐT |
| Nhân viên bán hàng | Xử lý đơn và lead nhanh, biết đơn nào đã trả tiền |
| Nhân viên kho | Tồn kho chính xác, lịch sử xuất/nhập |
| Biên tập nội dung | Cập nhật sản phẩm, ảnh, dự án không cần dev |
| Khách hàng B2C/B2B | Trang nhanh, giá rõ ràng, thanh toán quen thuộc, đơn được xác nhận ngay |
| Lập trình viên / vận hành | Mã dễ đọc, triển khai đơn giản, có test, có đường nâng cấp |
| Cổng thanh toán, ngân hàng | Chữ ký hợp lệ, IPN trả đúng mã, website có đủ chính sách |

### 1.4 Ràng buộc

| Loại | Ràng buộc |
|---|---|
| Pháp lý | Thông báo website TMĐT với Bộ Công Thương; Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân; hóa đơn VAT theo MST |
| Thanh toán | Chỉ cổng nội địa (VNPAY, MoMo, ZaloPay) + chuyển khoản; website không lưu thông tin thẻ |
| Ngôn ngữ | Giao diện và trang quản trị bằng tiếng Việt; tiền tệ VND, đã gồm VAT |
| Ngân sách | Một máy chủ nhỏ (≥ 2 vCPU / 4 GB), dịch vụ có gói miễn phí hoặc rẻ |
| Đội ngũ | 1–2 lập trình viên full-stack TypeScript |
| Công nghệ | Next.js 16 khác bản cũ đáng kể – phải đọc `node_modules/next/dist/docs/` trước khi code (xem `AGENTS.md`) |

---

## 2. Tổng quan giải pháp

### 2.1 Sơ đồ ngữ cảnh (C4 – mức 1)

```mermaid
flowchart LR
    kh["Khách hàng<br/>B2C / B2B<br/>(trình duyệt, mobile)"]
    nv["Nhân viên<br/>admin · sales · kho · biên tập"]
    gh(["Hệ thống GreenHabitat<br/>website + API bán hàng + quản trị"])
    vnp["VNPAY"]
    momo["MoMo"]
    zp["ZaloPay"]
    sepay["SePay<br/>(biến động số dư ngân hàng)"]
    vqr["img.vietqr.io<br/>(ảnh QR)"]
    smtp["Dịch vụ SMTP<br/>(Resend / SES …)"]
    cron["Bộ lập lịch<br/>(crontab / Cloudflare / GitHub Actions)"]
    maps["Google Maps embed"]

    kh -- "xem, mua, gửi yêu cầu" --> gh
    nv -- "/admin" --> gh
    gh -- "tạo giao dịch, chuyển hướng" --> vnp & momo & zp
    vnp & momo & zp -- "IPN / callback" --> gh
    sepay -- "webhook" --> gh
    kh -. "tải ảnh QR" .-> vqr
    kh -. "bản đồ showroom" .-> maps
    gh -- "email" --> smtp
    cron -- "mỗi 15 phút" --> gh
```

### 2.2 Sơ đồ container (C4 – mức 2)

```mermaid
flowchart TB
    subgraph browser["Trình duyệt"]
        ui["Website khách<br/>React 19 client components<br/>giỏ hàng trong localStorage"]
        admin["Trang quản trị Payload<br/>/admin"]
    end

    subgraph app["Ứng dụng Next.js 16 + Payload 3 (một tiến trình Node 22)"]
        pages["(frontend)<br/>Server Components + ISR 60s"]
        shop["api/shop/*<br/>route handler bán hàng, IPN, webhook, cron"]
        payloadapi["(payload)<br/>/admin, REST /api/*, GraphQL"]
        features["features/*<br/>nghiệp vụ: checkout, orders, payments,<br/>catalog, quotes, leads, customers…"]
        local["Payload Local API<br/>collections, access control, hooks"]
    end

    db[("SQLite<br/>data/greenhabitat.db<br/>→ PostgreSQL")]
    media[("Ảnh upload<br/>data/media<br/>→ S3 / R2")]

    ui -- "HTML (SSR)" --> pages
    ui -- "JSON" --> shop
    admin --> payloadapi
    pages --> features
    shop --> features
    features --> local
    payloadapi --> local
    local --> db
    local --> media
```

Điểm quan trọng: **website, API bán hàng và trang quản trị chạy chung một tiến trình**. Code nghiệp vụ gọi Payload qua Local API (gọi hàm trực tiếp, không qua HTTP), nên không có độ trễ mạng nội bộ và không cần xác thực giữa các dịch vụ.

### 2.3 Ngăn xếp công nghệ

| Lớp | Công nghệ | Lý do chọn |
|---|---|---|
| Web framework | Next.js 16.4 (App Router, Turbopack, `output: standalone`) | SSR/ISR cho SEO, route handler thay backend riêng, build ra một thư mục chạy độc lập |
| UI | React 19.2, CSS thuần (17 file partial) | Giữ nguyên giao diện prototype đã duyệt, không phụ thuộc thư viện UI |
| CMS / backend | Payload CMS 3.93 | Chạy trong Next.js, sinh admin + REST + GraphQL + migration + TypeScript types từ một cấu hình |
| Cơ sở dữ liệu | SQLite (libsql) qua `@payloadcms/db-sqlite` → PostgreSQL | Không cần máy chủ DB khi dev/demo; Payload đổi adapter khi lên production |
| Xử lý ảnh | sharp 0.35 | Payload tạo sẵn 3 cỡ ảnh (400 / 900 / 1800 px) |
| 3D | three 0.183, @react-three/fiber 9, drei 10, @google/model-viewer 4.4 | Vật liệu bề mặt vẽ procedural; model glTF/USDZ cho AR |
| Email | @payloadcms/email-nodemailer (SMTP) | Dùng được mọi nhà cung cấp có SMTP |
| Kiểm thử | Vitest (unit + integration trên SQLite tạm), Playwright (desktop + mobile) | Test luồng tiền thật trên DB thật, không mock |
| Đóng gói | Docker (node:22-alpine), volume `/data` | Một image, chạy được trên VPS, Railway, Render, Fly.io |

---

## 3. Khối chức năng

| Khối | Người dùng | Chức năng chính | Module mã nguồn |
|---|---|---|---|
| Danh mục & sản phẩm | Khách | Lọc/phân trang phía server theo URL, tìm kiếm không dấu, chi tiết, máy tính diện tích, xem 3D/AR | `features/catalog`, `features/viewer-3d` |
| Dự án tiêu biểu | Khách | Danh sách, chi tiết, liên kết sản phẩm đã dùng | `features/projects` |
| Giỏ hàng & thanh toán | Khách | Giỏ localStorage, tính giá server, coupon, phí ship, cọc, COD, chọn cổng | `features/cart`, `features/checkout` |
| Đơn hàng | Khách, sales, kho | Tạo đơn, trang đơn có token, máy trạng thái, trừ/trả kho, tự hủy đơn quá hạn | `features/orders` |
| Thanh toán | Hệ thống | Tạo giao dịch cổng, xác thực IPN/webhook, sổ cái, đối chiếu số tiền | `features/payments` |
| Lead & CRM | Khách, sales | Yêu cầu báo giá / mẫu / lịch / liên hệ / bản tin, gộp khách theo SĐT | `features/leads`, `features/customers` |
| Báo giá B2B | Sales, khách | Sales lập báo giá, khách xem qua link có token và chấp nhận ⇒ tạo đơn cọc | `features/quotes`, `payload/collections/Quotes.ts` |
| Thông báo | Hệ thống | Email xác nhận đơn/thanh toán cho khách; đơn & lead mới cho nhân viên | `features/notifications` |
| Quản trị | Nhân viên | CRUD dữ liệu, phân quyền 4 vai trò, bảng điều khiển doanh số, cài đặt website | `payload/*` |

---

## 4. Kiến trúc dữ liệu (mức khái niệm)

```mermaid
flowchart LR
    Category --> Product
    Product --> InventoryMovement
    Project -.-> Product
    Customer --> Order
    Customer --> Request
    Customer --> Quote
    Request --> Quote
    Quote --> Order
    Order --> Payment
    Order -.-> Coupon
    Order -.-> Product
```

| Nhóm | Thực thể | Nguyên tắc |
|---|---|---|
| Danh mục | Category, Product, Project, Media | Biên tập viên quản lý; khách chỉ đọc sản phẩm `published` |
| Bán hàng | Order (dòng hàng snapshot), Coupon | Dòng đơn lưu bản sao tên/đơn giá tại thời điểm bán, không tính lại từ sản phẩm |
| Tiền | Payment | **Sổ cái chỉ thêm**: không sửa, không xóa; `dedupeKey = provider:transactionId` là UNIQUE |
| Kho | InventoryMovement, `Product.stock` | Mọi thay đổi tồn kho đều có bút toán; `stock` là số tổng hợp |
| Khách hàng | Customer, Request, Quote | Khách được nhận diện bằng SĐT (unique); tách biệt khỏi tài khoản nhân viên |
| Hệ thống | User (nhân viên), Settings (global) | Cài đặt công ty, phí ship, COD, % cọc, phương thức thanh toán, tài khoản nhận tiền |

Quy ước tiền: **số nguyên VND, đã gồm VAT**. Mã nghiệp vụ dễ đọc: đơn `GHyymmddxxxx`, báo giá `BGyymmddxxxx`. Chi tiết từng trường: [SDD – Thiết kế dữ liệu](../sdd/02-data-design.md).

---

## 5. Kiến trúc tích hợp

| Đối tác | Hướng | Giao thức | Xác thực | Nguồn sự thật |
|---|---|---|---|---|
| VNPAY (ATM, QR, thẻ quốc tế) | Ra: URL chuyển hướng · Vào: IPN `GET` + return | HTTPS query string | HMAC-SHA512 | IPN |
| MoMo (ví) | Ra: API create · Vào: IPN `POST` + return | HTTPS JSON | HMAC-SHA256 | IPN |
| ZaloPay | Ra: API create · Vào: callback `POST` | HTTPS JSON | MAC key1 (tạo) / key2 (callback) | Callback |
| Chuyển khoản VietQR | Ra: ảnh QR từ `img.vietqr.io` | HTTPS | – | Webhook SePay |
| SePay | Vào: webhook biến động số dư | HTTPS JSON | Header `Authorization: Apikey …`, so constant-time | Webhook |
| SMTP | Ra | SMTP/TLS | Tài khoản SMTP | – |
| Bộ lập lịch | Vào: `GET /api/shop/cron` | HTTPS | `Authorization: Bearer $CRON_SECRET` | – |

Nguyên tắc tích hợp thanh toán:

1. **Server-to-server là nguồn sự thật.** Trang "return" chỉ để hiển thị cho khách; dù vậy cả return lẫn IPN đều kiểm tra chữ ký và số tiền, ghi chung một sổ cái.
2. **Idempotent.** Cổng gọi lại nhiều lần hoặc gọi đồng thời chỉ tạo đúng một giao dịch (ràng buộc UNIQUE ở DB, không dựa vào kiểm tra trước rồi ghi).
3. **Đối chiếu số tiền.** Giao dịch thành công có số tiền khác `amountDue` bị từ chối (`amount_mismatch`).
4. **Cổng thiếu khóa không được hiển thị** trên production; dev/demo dùng cổng mô phỏng `/thanh-toan/mo-phong`.

Các luồng chi tiết (sequence diagram): [SDD – Luồng xử lý](../sdd/04-flows.md).

---

## 6. Kiến trúc triển khai

### 6.1 Hiện tại (dev / demo)

```mermaid
flowchart LR
    user["Trình duyệt"] -- HTTPS --> c
    subgraph paas["Railway / Render / Fly.io hoặc VPS + Docker"]
        c["Container greenhabitat<br/>Next.js standalone :3000"]
        v[("Volume /data<br/>greenhabitat.db · media/")]
        c --- v
    end
```

- Image build nhiều tầng: cài phụ thuộc → migrate + seed DB tạm để prerender → `next build` → image chạy chỉ chứa `.next/standalone`.
- Khi khởi động, Payload **tự chạy migration** (`prodMigrations`); `SEED_ON_INIT=1` nạp dữ liệu mẫu nếu DB trống.
- Toàn bộ dữ liệu bền nằm trong volume `/data`. Không gắn volume ⇒ mất dữ liệu sau mỗi lần deploy.
- Chỉ chạy **một instance** (SQLite, rate-limit trong bộ nhớ, ảnh trên đĩa).

### 6.2 Mục tiêu (production)

```mermaid
flowchart LR
    user["Trình duyệt"] --> cf["Cloudflare<br/>DNS · WAF · CDN · rate-limit"]
    cf --> app1["App Next + Payload<br/>VPS/container VN hoặc Singapore<br/>≥ 2 vCPU / 4 GB"]
    app1 --> pg[("PostgreSQL managed<br/>backup hằng ngày")]
    app1 --> r2[("Cloudflare R2 / S3<br/>ảnh + model 3D")]
    cf -. "ảnh qua CDN" .-> r2
    app1 --> mail["Resend / SES"]
    app1 --> obs["Sentry · log JSON → Better Stack / Loki"]
    cron["Cloudflare Cron Trigger"] --> cf
```

| Hạng mục | Hiện tại | Mục tiêu | Điều kiện chuyển |
|---|---|---|---|
| Database | SQLite trên volume | PostgreSQL managed | Trước go-live (ADR-002) |
| Ảnh / model 3D | Đĩa của container | R2/S3 + CDN | Trước khi chạy > 1 instance (ADR-008) |
| Rate-limit | Bộ nhớ tiến trình | Cloudflare / Redis | Khi > 1 instance |
| Việc nền | `/api/shop/cron` gọi từ ngoài | Payload Jobs Queue | Khi có đối soát cổng, ZNS |
| Giám sát | Log ra stdout | Sentry + log tập trung + uptime check | Trước go-live |

---

## 7. Kiến trúc bảo mật

| Lớp | Biện pháp đã có | Còn thiếu (trước go-live) |
|---|---|---|
| Truy cập quản trị | Đăng nhập Payload; RBAC 4 vai trò (admin, sales, warehouse, editor) áp ở cấp collection và field | 2FA hoặc SSO cho admin; log truy cập admin |
| Dữ liệu đơn của khách | Khách không đăng nhập; trang đơn `/dat-hang/<mã>?t=<token>` và báo giá `/bao-gia/<mã>?t=<token>` cần token ngẫu nhiên (16 / 12 byte) | – |
| Toàn vẹn tiền | Giá tính lại server; chữ ký cổng so bằng `timingSafeEqual`; khóa rỗng ⇒ chữ ký luôn sai; đối chiếu số tiền; sổ cái UNIQUE | Đối soát hằng ngày với cổng (querydr / query / getstatus) |
| Lạm dụng | Rate-limit theo IP cho checkout, price, request, tra cứu, báo giá; honeypot ở form lead; giới hạn 100 dòng/giỏ, 100 000 đơn vị/dòng | Rate-limit dùng chung khi nhiều instance; CAPTCHA nếu bị spam |
| Bí mật | Chỉ trong biến môi trường; `.env` không commit | Kho bí mật của nền tảng hosting |
| Vận chuyển | HTTPS do nền tảng/Cloudflare cung cấp | HSTS, CSP (cho phép `img.vietqr.io`, Google Maps, domain cổng TT) |
| Phụ thuộc | Đã vá next, sharp, dompurify, happy-dom; `pnpm audit --prod` còn 1 mức moderate chỉ dùng lúc tạo migration | Dependabot/Renovate + audit trên CI |
| Riêng tư | Không lưu số thẻ; không log dữ liệu nhạy cảm trong `payments.raw` ngoài payload cổng gửi | Thông báo & đồng ý xử lý dữ liệu ở form, chính sách lưu trữ và xóa lead (NĐ 13/2023) |

Quy tắc cho lập trình viên: route handler dùng `overrideAccess: true` khi gọi Local API ⇒ **phải tự kiểm tra token/chữ ký/quyền** ngay trong handler.

---

## 8. Yêu cầu phi chức năng

| Thuộc tính | Mục tiêu | Cách đáp ứng / đo |
|---|---|---|
| Hiệu năng | LCP < 2,5 s trên 4G (trang chủ, sản phẩm); TTFB < 300 ms; JS trang SP < 200 KB gzip (không tính 3D) | ISR 60 s, lọc/phân trang server, texture SVG cache 1 năm qua `/tex/[key]`, 3D tải lười. Đo bằng Lighthouse / PageSpeed |
| Quy mô | Vài trăm – vài nghìn SP, < 100 đơn/ngày, ~4 tỷ đồng/tháng | Đã thử với `pnpm seed:large`: 300 SP, 400 đơn, 120 khách |
| Sẵn sàng | 99,5 %/tháng | Uptime check `/` và `/api/shop/price` |
| Khôi phục | RPO 24 h, RTO 4 h | Backup DB + media hằng ngày, giữ 14 bản, thử restore hằng tháng |
| Toàn vẹn dữ liệu | Không ghi trùng tiền, không trừ kho hai lần | UNIQUE `dedupeKey`, cờ `stockCommitted`/`couponCounted`, test đồng thời 5 webhook ⇒ 1 giao dịch |
| Bảo mật | OWASP ASVS mức 1 | Mục 7 |
| Khả năng bảo trì | Typecheck sạch, lint sạch, test tự động cho luồng tiền | 35 test Vitest + 18 test Playwright; quy tắc phụ thuộc module (SDD) |
| Khả dụng trên thiết bị | Mobile-first, chạy tốt trên Chrome/Safari mobile | Playwright chạy cả viewport desktop và mobile |
| Ngôn ngữ | Tiếng Việt toàn bộ giao diện và admin | i18n Payload `vi` mặc định |

---

## 9. Rủi ro kiến trúc

| Mức | Rủi ro | Ảnh hưởng | Giảm thiểu | Trạng thái |
|---|---|---|---|---|
| 🔴 | SQLite + ảnh trên đĩa một máy | Không mở rộng ngang; mất volume là mất dữ liệu | PostgreSQL + R2, backup tự động | Chưa làm – cần môi trường để kiểm thử |
| 🟠 | Chưa đối soát với cổng | IPN bị mất ⇒ đơn đã trả tiền vẫn "chờ thanh toán" | Job đối soát trong cron; trang return cũng ghi nhận | Một phần (return ghi nhận) |
| 🟠 | `NEXT_PUBLIC_SITE_URL` gắn lúc build | Đổi domain phải build lại; sai domain ⇒ IPN/return trỏ sai | Ghi rõ trong deployment; kiểm tra trong checklist go-live | Chấp nhận |
| 🟠 | Chạy `pnpm build` trên DB dev tạo bằng chế độ push | Payload hỏi chạy migration và cảnh báo mất dữ liệu | Build bằng `./scripts/run.sh prod` hoặc Docker (DB riêng) | Đã ghi trong tài liệu |
| 🟡 | Logic phí ship nhân bản ở client (`Checkout.tsx`) để hiện giá từng lựa chọn | Lệch hiển thị nếu sửa một nơi | Server luôn tính lại; checklist khi sửa `pricing.ts` | Chấp nhận |
| 🟡 | Chưa có biến thể có giá riêng | Size/bề mặt khác giá phải tách thành sản phẩm riêng | Collection `product-variants` (ADR-005) | Kế hoạch |
| ⚪ | Pháp lý TMĐT, chính sách chính thức | Không được cổng thanh toán duyệt | Chờ doanh nghiệp cung cấp | Chờ khách |

---

## 10. Lộ trình kỹ thuật

| Giai đoạn | Đã xong | Còn lại |
|---|---|---|
| 3a – Nền tảng an toàn | Vá phụ thuộc, sổ cái thanh toán, máy trạng thái, tồn kho, RBAC, rate-limit, email, lint/e2e | PostgreSQL + R2, Sentry, backup tự động |
| 3b – Vận hành bán hàng | Khách hàng, báo giá B2B → đơn, dashboard, cron hủy đơn treo | Biến thể, vùng vận chuyển, Zalo ZNS, đối soát cổng, import Excel |
| 4 – Ra mắt | SEO kỹ thuật (canonical, JSON-LD, sitemap) | GA4/Pixel + consent, Bộ Công Thương, load test, pentest, build Docker trên CI |
| 5 – Tăng trưởng | 3D/AR bản đầu | Tài khoản khách OTP + bảng giá, cảnh phòng GLB, blog, tải CAD/texture |

---

## 11. Quyết định kiến trúc

Các quyết định quan trọng được ghi thành ADR riêng trong [`docs/adr/`](../adr/README.md):

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [001](../adr/001-monolith-next-payload.md) | Next.js + Payload trong một ứng dụng | Đã áp dụng |
| [002](../adr/002-sqlite-to-postgresql.md) | SQLite cho dev/demo, PostgreSQL cho production | Đề xuất |
| [003](../adr/003-server-side-pricing.md) | Giá luôn tính lại ở server | Đã áp dụng |
| [004](../adr/004-payment-ledger.md) | Sổ cái thanh toán chỉ thêm, idempotent | Đã áp dụng |
| [005](../adr/005-inventory-movements.md) | Tồn kho theo bút toán; biến thể là collection riêng | Một phần |
| [006](../adr/006-3d-viewer.md) | 3D: model-viewer + R3F procedural, tải lười | Đã áp dụng |
| [007](../adr/007-customers-separate-from-users.md) | Khách hàng tách khỏi nhân viên; đăng nhập OTP | Một phần |
| [008](../adr/008-object-storage-media.md) | Ảnh/model trên R2 + CDN | Đề xuất |
| [009](../adr/009-server-side-catalog.md) | Lọc/phân trang server theo URL; texture qua file cache | Đã áp dụng |
| [010](../adr/010-validate-before-create.md) | Kiểm tra đủ trước khi tạo bản ghi | Đã áp dụng |
| [011](../adr/011-feature-based-structure.md) | Tổ chức mã nguồn theo nghiệp vụ | Đã áp dụng |
