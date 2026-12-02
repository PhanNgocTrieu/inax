# 009. Lọc/phân trang danh mục phía server theo URL; texture qua file cache

- **Trạng thái:** Đã áp dụng
- **Ngày:** 12/2026

## Bối cảnh
Trang danh sách từng tải 500 sản phẩm về trình duyệt kèm texture SVG nhúng dạng data-URI, rồi lọc bằng JavaScript – trang nặng, không chia sẻ được link đã lọc, Google không thấy trang con.

## Quyết định
- Bộ lọc nằm trên URL (`?cat=&room=&q=&mau=&gia=&be-mat=&xuat-xu=&sap-xep=&trang=`); `parseCatalogQuery()` → `getCatalogPage()` (`features/catalog/queries.ts`) truy vấn DB, 12 sản phẩm/trang.
- Tìm kiếm không dấu qua trường `searchText` (sinh bằng hook khi lưu sản phẩm).
- Texture SVG phục vụ tại `/tex/[key]`, `Cache-Control: public, max-age=31536000, immutable`.

## Hệ quả
- Trang nhẹ hơn khoảng 90 %; link lọc chia sẻ và index được.
- Mỗi lần đổi bộ lọc là một lần điều hướng server – chấp nhận được nhờ ISR và payload nhỏ.
