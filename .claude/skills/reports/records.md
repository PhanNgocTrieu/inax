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
