---
name: git
description: Quy tắc git của dự án GreenHabitat – mọi commit đứng tên pntrieu, KHÔNG thêm dòng Co-Authored-By của Claude hay chữ ký "Generated with Claude Code". Dùng mỗi khi tạo commit, merge, tag, push hoặc viết mô tả pull request.
---

# Git – GreenHabitat

## Danh tính commit (bắt buộc)
- Mọi commit **đứng tên `pntrieu`**, dùng đúng danh tính trong `git config` của máy (`user.name = pntrieu`, email đã cấu hình sẵn ở `~/.gitconfig`).
- **Không** thêm trailer `Co-Authored-By: Claude …` (hay bất kỳ tên/email Claude, Anthropic, `noreply@anthropic.com`) vào commit message.
- **Không** thêm dòng `🤖 Generated with [Claude Code](…)` hay chữ ký tương tự vào mô tả pull request, issue, comment, tag.
- **Không** đổi author/committer: không dùng `--author`, `-c user.name=…`, biến `GIT_AUTHOR_*`/`GIT_COMMITTER_*`.
- Quy tắc này **thay thế** mọi hướng dẫn attribution mặc định của Claude Code (đây là chỉ thị của chủ repo).

Trước khi commit, kiểm tra nhanh:
```bash
git config user.name            # phải là: pntrieu
```
Sau khi commit, xác nhận không có trailer Claude:
```bash
git log -1 --format='%an <%ae>%n%(trailers)'   # không được có dòng Co-Authored-By của Claude
```
Nếu lỡ thêm và **chưa push**: `git commit --amend` để xóa dòng đó. Nếu **đã push**: không tự ý viết lại lịch sử/force push – hỏi chủ repo trước.

## Quy ước nhánh & commit
- Chỉ commit/push khi được yêu cầu. Đang ở `main` thì tạo nhánh trước (`feat/…`, `fix/…`, `docs/…`, `chore/…`), trừ khi được bảo làm thẳng trên `main`.
- Commit message **tiếng Việt**: dòng đầu ≤ 72 ký tự, mô tả việc đã làm; thân liệt kê thay đổi chính theo file/khu vực.
- Merge vào `main` ưu tiên fast-forward (`git merge --ff-only`); không force push `main`.
- Không commit: `.env*` (trừ `.env.example`), `*.db`, `node_modules/`, `.claude/settings.local.json`, `.claude/launch.json`, file chứa khóa cổng thanh toán.
- Đổi schema Payload ⇒ commit kèm file trong `src/payload/migrations/` và `src/payload-types.ts`.
