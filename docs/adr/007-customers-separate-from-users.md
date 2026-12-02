# 007. Khách hàng tách khỏi tài khoản nhân viên

- **Trạng thái:** Một phần (collection `customers` ✅, đăng nhập OTP ⏳)
- **Ngày:** 12/2026

## Bối cảnh
`users` là tài khoản đăng nhập `/admin` có vai trò. Khách mua hàng chủ yếu không muốn tạo tài khoản, và được nhận diện bằng số điện thoại (thói quen Zalo).

## Quyết định
- Collection `customers` riêng, `phone` **unique**. `upsertCustomer()` gộp khách theo SĐT mỗi khi có đơn, lead hoặc báo giá; cập nhật `orderCount`, `totalSpent`.
- Khách xem đơn/báo giá qua link có **token ngẫu nhiên** (`/dat-hang/<mã>?t=…`, `/bao-gia/<mã>?t=…`), tra cứu đơn bằng mã + SĐT ở `/tai-khoan` (có rate-limit).
- (Giai đoạn 5) Đăng nhập khách bằng OTP qua Zalo ZNS/SMS, gắn vào `customers`, không dùng `users`.

## Hệ quả
- (+) Nhân viên thấy lịch sử đơn, lead, báo giá của một khách trong một màn hình (field `join`).
- (+) Không có mật khẩu khách để bảo vệ.
- (−) Ai có link chứa token sẽ xem được đơn – token đủ dài (32 ký tự hex) và không đoán được; không đặt token vào log.
