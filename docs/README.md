# Tài liệu GreenHabitat

Tài liệu đi theo trình tự **yêu cầu → kiến trúc giải pháp (SA) → quyết định (ADR) → thiết kế phần mềm (SDD) → vận hành**. Mỗi tầng trả lời một câu hỏi khác nhau và liên kết sang tầng kế tiếp.

```mermaid
flowchart LR
    F["features.md<br/>Cần làm gì?"] --> SA["sa/<br/>Xây thế nào, vì sao?"]
    SA --> ADR["adr/<br/>Đã chọn gì, bỏ gì?"]
    SA --> SDD["sdd/<br/>Hiện thực chi tiết ra sao?"]
    ADR --> SDD
    SDD --> D["deployment.md<br/>Chạy và vận hành thế nào?"]
```

| # | Tài liệu | Dành cho | Nội dung |
|---|---|---|---|
| 1 | [features.md](features.md) | Khách hàng, product owner | Đặc tả UI/UX, sitemap, tính năng, mô hình dữ liệu ban đầu, lộ trình, thông tin cần doanh nghiệp cung cấp |
| 2 | [sa/solution-architecture.md](sa/solution-architecture.md) | Chủ doanh nghiệp, kiến trúc sư, trưởng nhóm | Bối cảnh, phạm vi, ràng buộc, sơ đồ ngữ cảnh & container, tích hợp, triển khai hiện tại/mục tiêu, bảo mật, yêu cầu phi chức năng, rủi ro, lộ trình |
| 3 | [adr/](adr/README.md) | Kiến trúc sư, lập trình viên | 11 quyết định kiến trúc: bối cảnh, phương án đã cân nhắc, hệ quả |
| 4 | [sdd/](sdd/README.md) | Lập trình viên, tester | Thiết kế chi tiết, gồm 5 phần: |
| | ↳ [01 – Module](sdd/01-module-design.md) | | Cấu trúc `src/`, hàm công khai từng module, quy tắc phụ thuộc, trang & chế độ render |
| | ↳ [02 – Dữ liệu](sdd/02-data-design.md) | | ERD, từ điển dữ liệu từng collection, phân quyền, hook, index, migration |
| | ↳ [03 – API](sdd/03-api-design.md) | | Hợp đồng `/api/shop/*`: request, response, mã lỗi, giới hạn tần suất |
| | ↳ [04 – Luồng xử lý](sdd/04-flows.md) | | Sequence diagram đặt hàng, thanh toán, chuyển khoản, báo giá, cron; máy trạng thái |
| | ↳ [05 – Xuyên suốt](sdd/05-cross-cutting.md) | | Thuật toán tính giá, bảo mật, xử lý lỗi, cấu hình, cache, log, kiểm thử, quy ước |
| 5 | [deployment.md](deployment.md) | Lập trình viên, vận hành | Chạy dev, biến môi trường, cổng thanh toán thật, email, cron, Docker, kiểm thử |

**Đọc nhanh theo vai trò**
- *Khách hàng / chủ doanh nghiệp:* features.md → SA mục 1–3, 6, 8–10.
- *Lập trình viên mới:* README gốc → SA mục 2 → SDD 01 → SDD 04 → SDD 02.
- *Review bảo mật / thanh toán:* SA mục 5, 7 → ADR 003, 004, 010 → SDD 03 mục 3.7–3.9 → SDD 05 mục 2.

Hướng dẫn chạy nhanh nằm ở [README gốc](../README.md). Tài liệu theo vai trò dành cho agent (UX, frontend, backend, thanh toán, 3D, QA, DevOps…) nằm trong `.claude/skills/`.

Sơ đồ viết bằng [Mermaid](https://mermaid.js.org/) – GitHub và VS Code (tiện ích Markdown Preview Mermaid) hiển thị trực tiếp.
