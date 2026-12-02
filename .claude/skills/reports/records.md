# Prompt records

## 2026-12-01 01:16 +0700 — Review toàn bộ dự án (UX + kiến trúc), viết skill files theo vai trò và README (chưa sửa code)
- Status: success
- Changes:
  - `README.md` (mới): README gốc repo gồm giới thiệu, quick start, tính năng, việc cần làm, bảng skill, kiểm thử.
  - `.claude/skills/greenhabitat-overview/SKILLS.md` (mới): bối cảnh kinh doanh, stack, bản đồ mã nguồn, quy ước, bảng chọn skill.
  - `.claude/skills/ux-product/SKILLS.md` (mới): định hướng sản phẩm, persona, design system, 15 vấn đề UX từ kiểm thử, checklist review UI.
  - `.claude/skills/frontend/SKILLS.md` (mới): kiến trúc trang/state/component/CSS/SEO + backlog.
  - `.claude/skills/backend-cms/SKILLS.md` (mới): collections, vấn đề đã biết, RBAC đề xuất, quy trình migration, hooks.
  - `.claude/skills/database/SKILLS.md` (mới): ERD mục tiêu, index, ánh xạ Payload, kế hoạch bộ dữ liệu giả, lộ trình SQLite→PostgreSQL.
  - `.claude/skills/sales-oms/SKILLS.md` (mới): luồng bán hàng, quy tắc giá, máy trạng thái đơn, 9 lỗi/rủi ro S1–S9, tính năng cần xây.
  - `.claude/skills/payments/SKILLS.md` (mới): bản đồ cổng, env, việc phải sửa trước go-live, checklist go-live, test.
  - `.claude/skills/product-3d/SKILLS.md` (mới): kiến trúc 3D (procedural cho vật liệu, GLB/USDZ cho vật thể), room visualizer, pipeline, hiệu năng.
  - `.claude/skills/solution-architect/SKILLS.md` (mới): kiến trúc hiện tại/mục tiêu, ADR, bảng rủi ro review, NFR, lộ trình.
  - `.claude/skills/qa-testing/SKILLS.md` + `ux-smoke.mjs` (mới): smoke test, kịch bản API, script Playwright/Chrome, test cần viết.
  - `.claude/skills/devops/SKILLS.md` (mới): env, Docker, nâng cấp phụ thuộc, backup/giám sát, sự cố thường gặp.
  - Không thay đổi mã nguồn ứng dụng.
- Checks:
  - Smoke test 17 route trên dev server: tất cả 200, route không tồn tại trả 404.
  - Kịch bản API (price/checkout/mock-pay/tra-cuu/webhook/IPN/request): hoạt động đúng; tái hiện lỗi mua 0,01 m² được chấp nhận.
  - Kiểm thử UI bằng Chrome (Playwright) 1440×900 và 390×844: luồng chính chạy được; phát hiện tìm không dấu ra 0 kết quả, Esc không đóng tìm kiếm, redirect sau đặt hàng sai cổng do NEXT_PUBLIC_SITE_URL.
  - `tsc --noEmit`: sạch. Vitest payments: 3/3 pass. `eslint`: crash (thiếu @eslint/eslintrc). `pnpm audit --prod`: 16 cảnh báo (next 16.4.1, sharp 0.35.4 cần nâng).
  - DB dev được sao lưu trước khi test và khôi phục sau đó (3 đơn cũ, đã xác minh).
- Issues:
  - `.gitignore` đang bỏ qua `.claude/`, nên các skill file chưa được git theo dõi.
  - Claude Code chỉ tự nhận skill có tên file `SKILL.md`; các file được đặt tên `SKILLS.md` theo yêu cầu.
  - Lần chạy `pnpm dev` đầu tiên tự chạy `pnpm install` (pnpm 12) trước khi khởi động; node_modules có thể đã được cập nhật cục bộ.

## 2026-12-01 01:23 +0700 — Đổi tên skill files thành SKILL.md và bỏ .claude/ khỏi .gitignore
- Status: success
- Changes:
  - `.claude/skills/*/SKILLS.md` → `SKILL.md` (12 skill: backend-cms, database, devops, frontend, greenhabitat-overview, payments, product-3d, qa-testing, reports, sales-oms, solution-architect, ux-product).
  - `.claude/skills/qa-testing/ux-smoke.mjs`: sửa tham chiếu trong comment thành SKILL.md.
  - `.gitignore`: bỏ dòng `.claude/`, thêm `.claude/settings.local.json` (file cấu hình cá nhân, không nên commit).
- Checks: `git status` hiển thị 12 SKILL.md, records.md, ux-smoke.mjs và .claude/launch.json là untracked (sẵn sàng commit); Claude Code đã nhận diện 12 skill.
- Issues: `.claude/launch.json` giờ cũng hiện ra để commit nhưng chứa đường dẫn thư mục tạm cục bộ của một phiên cũ. Các mục SKILLS.md trong record trước được giữ nguyên (không sửa record cũ).

## 2026-12-01 01:25 +0700 — Bỏ qua launch.json, commit và push
- Status: success
- Changes:
  - `.gitignore`: thêm `.claude/launch.json`.
  - Tạo nhánh `docs/skills-and-readme` (đang ở main nên không commit thẳng), commit `c41781c` gồm README.md, .gitignore, 12 skill, ux-smoke.mjs, records.md; push lên origin.
- Checks: quét chuỗi bí mật trong file staged (không thấy); `git push` thành công, nhánh đã track origin.
- Issues: Record này được ghi sau khi push nên records.md có thay đổi chưa commit. Chưa tạo pull request.

## 2026-12-01 01:26 +0700 — Merge nhánh docs/skills-and-readme vào main và push
- Status: success
- Changes:
  - Commit `a63447a` trên nhánh `docs/skills-and-readme`: đưa record trước vào records.md, đã push nhánh.
  - Fast-forward `main` từ `6f06fcb` lên `a63447a` (16 file, +1039/−1), push `origin/main`.
- Checks: `git status` cho thấy main khớp origin/main.
- Issues: Record này được ghi sau khi push nên records.md có thay đổi chưa commit. Nhánh `docs/skills-and-readme` vẫn còn ở local và trên remote.

## 2026-12-01 01:27 +0700 — Tạo skill git: luôn commit dưới tên pntrieu, không ghi tên Claude
- Status: success
- Changes:
  - `.claude/skills/git/SKILL.md` (mới): commit đứng tên pntrieu theo git config; cấm trailer Co-Authored-By của Claude và chữ ký "Generated with Claude Code" trong PR; cách kiểm tra trước/sau commit; quy ước nhánh, commit message, file không được commit.
  - Memory `git-no-claude-attribution.md` + dòng trong MEMORY.md: lưu quy tắc để áp dụng ở các phiên sau.
- Checks: `git config user.name` = pntrieu. Ba commit hiện có đều do pntrieu là author/committer nhưng có trailer Co-Authored-By của Claude. Claude Code đã nhận diện skill `git`.
- Issues: Chưa commit skill mới. Ba commit đã push (6f06fcb, c41781c, a63447a) vẫn còn trailer Claude; xóa đi cần viết lại lịch sử và force push main, nên chưa làm.

## 2026-12-01 02:30 +0700 — Push main; tạo nhánh feat/hoan-thien-du-an; hoàn thiện dự án theo skills (tự dev, tự test, tự fix)
- Status: success (một số hạng mục để lại có lý do, xem Issues)
- Changes (12 commit trên nhánh `feat/hoan-thien-du-an`, tất cả đứng tên pntrieu, không trailer Claude):
  - `130ed43` (main, đã push): skill git + record.
  - `2fa425e`: next 16.4.6, sharp 0.35.6, eslint-config-next 16.4.6, sửa ESLint flat config.
  - `ad1b9ae`: sổ cái payments, tồn kho (inventory-movements), máy trạng thái đơn, coupon đếm khi chốt, RBAC 4 vai trò, customers, quotes B2B, rate-limit, cron, tìm không dấu, test int, migration có chuyển dữ liệu cũ.
  - `23cfda0`: UX (giỏ sửa số lượng, checkout mobile, lọc theo URL, Esc/mega menu, /yeu-thich, /du-an/[slug], /bao-gia/[code], favicon, JSON-LD), sửa lint React Compiler.
  - `0e69585`: seed:large tất định; lọc/phân trang server; texture qua /tex (trang nhẹ hơn ~90%, chống XSS SVG); sửa trùng mã báo giá.
  - `c766d31`: 3D (tấm mẫu, lát sàn thẳng/so le/xương cá, phòng mẫu, thiết bị vệ sinh, model-viewer + AR), migration 3D.
  - `d5f1e6b`: production không tạo đơn rác khi thiếu khóa cổng; ẩn cổng chưa dùng được.
  - `dddfa23`, `b4d05bc`: dashboard bán hàng trong admin.
  - `50c84d0`: email thông báo (SMTP), .env.example.
  - `771f86f`: e2e Playwright viết lại (desktop + mobile); sửa ngăn bộ lọc mobile không cuộn được.
  - `6805878`: overrides dompurify/happy-dom (audit 16 → 1 moderate).
  - `98b9eea`: cập nhật 11 skill, README gốc, web/README, docs/TINH-NANG.md.
- Checks: tsc sạch; eslint exit 0 (1 cảnh báo cũ texture.ts); vitest 35/35; Playwright e2e 18/18 (2 bỏ qua có chủ đích); pnpm build OK + chạy next start kiểm tra production; 40 kịch bản curl API; 5 webhook đồng thời ⇒ 1 giao dịch; RBAC qua REST; chuỗi migration trên DB trống + bản sao DB cũ; email qua SMTP sink; 3D trên Chrome; bộ lọc server khớp SQL 11/11; dữ liệu giả tất định.
- Issues:
  - Chưa làm (không có môi trường kiểm thử): PostgreSQL + R2, build Docker (Docker daemon tắt), GLB/USDZ thật cho AR.
  - Chưa làm (ngoài phạm vi đợt này): biến thể giá riêng, vùng vận chuyển, Zalo ZNS, đối soát/hoàn tiền cổng, OTP khách, GA4.
  - greenhabitat.db (DB dev cũ, schema cũ, tạo bằng push): lần chạy pnpm dev tới Payload sẽ đồng bộ schema mới, có thể hỏi xác nhận xóa bảng orders_payments cũ – nên sao lưu hoặc seed DB mới.
  - Nhánh feat/hoan-thien-du-an chưa push, chưa merge vào main.

## 2026-12-01 18:55 +0700 — Script chạy dự án run.sh
- Status: success
- Changes:
  - `run.sh` (mới, gốc repo): các lệnh dev (mặc định), prod, seed, seed-large, test, prototype, docker, help; tuỳ chọn -p, --db, --fresh, --large, -y. Tự kiểm tra Node ≥ 22 và pnpm (corepack), cài phụ thuộc, tạo web/.env với PAYLOAD_SECRET/SEED_ADMIN_PASSWORD ngẫu nhiên, phát hiện DB schema cũ (dừng lại hoặc sao lưu + seed lại với --fresh), tự chọn cổng trống. prod chạy migrate + build standalone + node server.js.
  - `.gitignore`: `*.db.bak-*`; `web/.gitignore`: `.next-build.log`.
  - README.md và skill devops: hướng dẫn dùng run.sh.
- Checks: help/tham số sai; DB cũ ⇒ dừng, không sửa (md5 không đổi); --fresh ⇒ bản sao lưu khớp md5, server 200; prod standalone (trang, static, favicon 200; cổng mô phỏng 404; chuyển hướng đúng cổng); prototype 200; ensure_env trong thư mục tạm. `./run.sh test`: tsc, eslint, vitest 35/35 OK; e2e 14 pass, 4 fail do quá thời gian chờ khi máy tải nặng (load > 4, có VM UTM), chạy lại riêng 4 test ⇒ 4/4 pass trong 20 giây.
- Issues: Chưa commit. Nhánh feat/hoan-thien-du-an vẫn chưa push/merge.

## 2026-12-01 22:15 +0700 — Định dạng lại mã nguồn: thụt lề 4 dấu cách, comment tiếng Anh
- Status: success
- Changes:
  - Cấu hình chung ở gốc repo: `.prettierrc.json` (tabWidth 4, chuyển từ web/), `.editorconfig` (indent_size 4), `.prettierignore` (bỏ qua payload-types.ts, importMap.js, migrations/*.json, lockfile, *.md), `.vscode/settings.json` (tabSize 4, tắt detectIndentation); `web/.vscode/settings.json` thêm tabSize 4.
  - Prettier 4 dấu cách cho 139 file TS/TSX/JS/MJS/CSS/SCSS/JSON/YAML/HTML (web/, prototype assets/, ux-smoke.mjs); run.sh thụt lề lại 2 → 4.
  - Dịch sang tiếng Anh 166 comment trong 66 file TS/JS (thay đúng vị trí theo AST, không đụng mã/chuỗi UI), cùng comment trong globals.css, custom.scss, Dockerfile, docker-compose.yml, .env.example, run.sh (kể cả phần help). Chuỗi hiển thị cho người dùng vẫn tiếng Việt.
  - Sửa vị trí `eslint-disable-next-line` ở dat-hang/[code]/page.tsx sau khi Prettier tách dòng.
  - Skill greenhabitat-overview: quy ước mới (comment tiếng Anh, thụt lề 4).
- Checks: quét lại AST: không còn comment tiếng Việt (trừ ví dụ "gạch" trong mô tả tìm kiếm); tsc sạch; eslint 1 cảnh báo cũ; vitest 35/35; bash -n run.sh + ./run.sh help OK; 15 route chính trên dev server đang chạy (cổng 3000) đều 200.
- Issues: Không chạy được e2e vì dev server của người dùng đang chạy trong web/ (Next chỉ cho 1 dev server mỗi thư mục). Chưa commit.

## 2026-12-02 — Commit & push lên main
- Status: success
- Changes: commit `53b04b1` (run.sh) và `96c5019` (format 4 dấu cách + comment tiếng Anh), đứng tên pntrieu, không trailer Claude. Push nhánh feat/hoan-thien-du-an; main fast-forward lên 96c5019 (gồm cả 13 commit đợt hoàn thiện) và đã push.
- Checks: không có .env/.db/log trong commit; main == origin/main.
- Issues: record này chưa commit.

## 2026-12-02 — Tái cấu trúc dự án theo chuẩn production
- Status: success
- Changes (nhánh `refactor/project-structure`, 4 commit, đứng tên pntrieu):
  - `510914f`: app Next.js từ web/ lên gốc repo; prototype → archive/prototype/; run.sh → scripts/run.sh; dữ liệu local (SQLite, media, backup, e2e.db) → data/ (gitignore, có data/README.md); gộp .gitignore/.vscode; .dockerignore loại archive, docs, tests, data; web/README.md → docs/deployment.md, TINH-NANG.md → docs/features.md. `.env` và DB của người dùng được chuyển theo (DATABASE_URL=file:./data/greenhabitat.db).
  - `1ca717c`: src/ theo nghiệp vụ: features/ (catalog, projects, cart, checkout, orders, payments, quotes, leads, customers, notifications, viewer-3d), payload/ (collections, globals, access, fields, admin, migrations, seed), components/{layout,ui}, lib/ (tiện ích chung), config/. Tách lib/shop.ts, data.ts, pricing.ts, constants.ts, _util.ts bằng codemod theo AST; bỏ hàm trùng. API → app/api/shop (URL không đổi). tests/int → tests/unit + tests/integration.
  - `8367bd4`: globals.css → src/styles/ (17 file, index.css giữ đúng thứ tự cascade).
  - Commit docs: README (cấu trúc mới), docs/README.md, docs/architecture.md (mới), cập nhật đường dẫn trong 12 skill.
- Checks: tsc sạch; eslint 1 cảnh báo cũ; vitest 35/35; migrate + seed trên DB tạm (3 migration, 18 SP); `./scripts/run.sh prod` build + chạy: 15 route 200, CSS đủ; Playwright e2e 18/18 (2 bỏ qua có chủ đích); DB dev không bị đụng.
- Issues: `pnpm build` trực tiếp trên DB dev (tạo bằng push) bị Payload hỏi xác nhận chạy migration – vốn có từ trước; build production nên dùng `./scripts/run.sh prod` hoặc Docker (DB riêng). Chưa push/merge nhánh.

## 2026-12-02 — Push/merge tái cấu trúc + viết tài liệu SA → SDD
- Status: success
- Changes:
  - Git: push nhánh `refactor/project-structure`; `main` fast-forward 96c5019 → 9e29c31 và đã push.
  - Nhánh mới `docs/sa-sdd`:
    - `docs/sa/solution-architecture.md` (mới): bối cảnh, mục tiêu, phạm vi, ràng buộc, C4 ngữ cảnh/container, công nghệ, tích hợp, triển khai hiện tại/mục tiêu, bảo mật, NFR, rủi ro, lộ trình.
    - `docs/adr/` (mới): README + mẫu, ADR 001–011.
    - `docs/sdd/` (mới): README (bất biến, truy vết yêu cầu → thiết kế → test, thuật ngữ), 01 module, 02 dữ liệu (ERD, từ điển dữ liệu, ma trận phân quyền, hook, index, migration), 03 API, 04 luồng + máy trạng thái, 05 xuyên suốt.
    - `docs/architecture.md` xóa (nội dung đã gộp vào SDD); `docs/README.md` viết lại thành mục lục theo trình tự; `docs/deployment.md` bỏ mục cấu trúc cũ (đường dẫn trước tái cấu trúc), trỏ sang SDD; `README.md` cập nhật liên kết.
    - Skill `greenhabitat-overview`, `solution-architect` (thêm ADR 011, trỏ docs/sa, docs/adr), `database` (sửa định dạng mã báo giá BGyymmddxxxx).
- Checks: đối chiếu nội dung với mã nguồn (collections, access, routes, ledger, status, pricing, effects); kiểm tra toàn bộ liên kết nội bộ và anchor trong 23 file markdown: không lỗi; quét ký tự dễ gây lỗi Mermaid.
- Issues: chưa parse thử 14 sơ đồ Mermaid bằng công cụ (cài mermaid vào thư mục tạm bị chặn); nhánh `docs/sa-sdd` chưa push/merge.

## 2026-12-02 — Push & merge tài liệu SA → SDD vào main
- Status: success
- Changes: push nhánh `docs/sa-sdd`; `main` fast-forward 9e29c31 → 4407c8e và đã push.
- Checks: main == origin/main; working tree sạch trước khi merge.
- Issues: record này chưa commit; sơ đồ Mermaid chưa kiểm tra cú pháp bằng công cụ.

## 2026-12-02 — Kiểm tra sơ đồ Mermaid + trạng thái src/app/(payload)
- Status: success
- Changes: None trong repo (chỉ cài mermaid@11 + jsdom@25 vào thư mục scratchpad để kiểm tra).
- Checks: mermaid.parse cho toàn bộ 16 sơ đồ trong docs/: 16 ok, 0 lỗi. `src/app/(payload)`: 8 file đã được git theo dõi, không có thay đổi, trùng origin/main (commit 1ca717c).
- Issues: records.md chưa commit.

## 2026-12-02 19:41 — Làm mới giao diện admin (nền chung, sidebar, bảng, dashboard)
- Status: success
- Changes:
  - `src/app/(payload)/custom.scss`: theme admin mới, gồm nền xám-xanh #f3f5f4, card trắng bo 12px có bóng nhẹ, màu nhấn xanh thương hiệu (nút primary, focus, checkbox), font Be Vietnam Pro, sidebar trắng có icon cho từng collection, mục đang mở tô xanh nhạt, nhãn nhóm viết hoa, nút "Đăng xuất" có chữ, topbar mờ, bảng danh sách đặt trong card (header xám, kẻ dòng, hover), pill bo tròn, tab active xanh, trang đăng nhập dạng card. Có biến thể cho dark mode.
  - `src/payload/admin/SalesDashboard.tsx`: thêm header (breadcrumb, tiêu đề, nút Xem website / + Sản phẩm / Tạo báo giá), KPI có icon màu, biểu đồ có lưới + trục ngày, thanh tỷ lệ theo phương thức thanh toán, danh sách việc cần xử lý có chấm màu, bảng có tiêu đề cột, chip tồn kho.
  - `src/payload/admin/Brand.tsx` (mới): logo GreenHabitat cho topbar, trang đăng nhập và đầu sidebar.
  - `src/payload/admin/AdminTheme.tsx` (mới): provider nạp font Be Vietnam Pro (next/font) cho admin.
  - `src/payload.config.ts`: đăng ký beforeNavLinks, graphics Icon/Logo, providers.
  - `src/app/(payload)/admin/importMap.js`: sinh lại bằng `pnpm generate:importmap`.
- Checks: `tsc --noEmit` sạch; `pnpm lint` 0 lỗi (1 cảnh báo cũ); prettier sạch; chụp màn hình bằng Playwright + Chrome trên dev server :3000 (login desktop/mobile, dashboard sáng/tối, danh sách sản phẩm/đơn hàng, form sản phẩm): không có lỗi console.
- Issues: chưa commit. Một số chữ trên giao diện vẫn là tiếng Anh ("Create New", "Search by…") do ngôn ngữ admin đang theo trình duyệt. Cột giá trong danh sách vẫn hiện số thô, cột boolean hiện "true", cần thêm cell component riêng.
