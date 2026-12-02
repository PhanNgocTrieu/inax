# 004. Sổ cái thanh toán chỉ thêm, idempotent

- **Trạng thái:** Đã áp dụng
- **Ngày:** 12/2026

## Bối cảnh
Review mã nguồn 12/2026 phát hiện: số tiền đã trả được cộng dồn kiểu đọc–sửa–ghi trên đơn, nên khi IPN và trang return đến cùng lúc (hoặc cổng gửi lại IPN) đơn bị cộng trùng; trang return không kiểm số tiền.

## Quyết định
- Collection `payments` là **sổ cái chỉ thêm**: `update` và `delete` luôn bị từ chối, kể cả admin.
- Mỗi giao dịch có `dedupeKey = "<provider>:<transactionId>"` với **ràng buộc UNIQUE** ở DB.
- `recordPayment()` (`features/payments/ledger.ts`) là điểm ghi tiền **duy nhất**: ghi giao dịch → nếu trùng trả `duplicate` → `syncOrderPayments()` tính lại `paidAmount = Σ success − Σ refunded` từ sổ cái → chuyển trạng thái theo `statusAfterPayment()`.
- Có `expectedAmount` (bằng `amountDue`) thì giao dịch thành công lệch số tiền bị từ chối (`amount_mismatch`).
- IPN và return của VNPAY/MoMo/ZaloPay, webhook SePay, cổng mô phỏng đều đi qua `recordPayment()`.

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |
|---|---|---|
| **Sổ cái + UNIQUE + tính lại tổng (chọn)** | Đúng khi đồng thời, có lịch sử đối soát | Thêm một bảng |
| Khóa dòng đơn (`SELECT … FOR UPDATE`) | Ít bảng | SQLite không hỗ trợ; vẫn không có lịch sử |
| Kiểm tra "đã có giao dịch chưa" rồi mới ghi | Đơn giản | Race condition giữa kiểm tra và ghi |

## Hệ quả
- (+) Test integration: 5 webhook đồng thời cùng mã giao dịch ⇒ đúng 1 giao dịch.
- (+) Hoàn tiền sau này chỉ cần ghi dòng `refunded`, `paidAmount` tự giảm.
- (−) Sửa sai sót phải ghi bút toán bù, không sửa dòng cũ – đúng chuẩn kế toán.
