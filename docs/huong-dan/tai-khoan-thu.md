# Tài khoản thử BanStay

**Dữ liệu giả lập, chỉ dùng để chạy thử đồ án.** Các tài khoản bên dưới được tạo bằng `npm run db:seed` hoặc `npm run db:reset` trong `backend/`. Không dùng bộ seed hay mật khẩu này cho hệ thống thật.

| Vai trò | Email đăng nhập | Mật khẩu | Có thể thử |
|---|---|---|---|
| Khách | `guest1@example.test` | `Demo1234` | Đủ tình huống: kỳ đã ở, đã huỷ, sắp tới, đang chờ, một kỳ chờ viết đánh giá |
| Chủ homestay | `owner1@example.test` | `Demo1234` | Quản lý Nhà cổ Homestay Chú Thân, duyệt yêu cầu mới, trả lời tin nhắn, xem báo cáo |
| Quản trị | `admin@example.test` | `Demo1234` | Kiểm duyệt nhà, khóa hoặc mở khóa người dùng, xem thống kê |

Có 120 khách từ `guest1@example.test` đến `guest120@example.test`, 5 chủ từ `owner1@example.test` đến `owner5@example.test` và một quản trị viên. Tất cả dùng cùng mật khẩu thử trong bảng. Người dùng demo có `isDemo = 1`. Tên người dùng là tên hư cấu. Các tài khoản quản trị, chủ nhà và 15 khách đầu có salt riêng; khách từ số 16 trở đi dùng chung một kết quả băm để nạp nhanh. Tài khoản đăng ký mới dùng salt ngẫu nhiên.

## Thử theo hai vai trò

1. Đăng nhập bằng `guest1@example.test`, mở yêu cầu đang chờ xử lý và ghi lại mã yêu cầu cùng tên chủ nhà.
2. Đăng nhập bằng tài khoản của chủ nhà đó (`owner1` đến `owner5`), chấp nhận yêu cầu. Chủ nhà khác không thấy và không có quyền xử lý yêu cầu này.
3. Quay lại tài khoản khách số 1. Chi tiết yêu cầu có trường `contact`. Hủy yêu cầu rồi kiểm tra lại, trường này sẽ biến mất và phòng được trả về lịch trống.

Xem [API xác thực và đặt phòng](../api/api.md). Các email dùng miền `example.test`, số điện thoại được tạo giả. Không dùng chúng để liên hệ hay giao dịch.
