# Tài khoản thử BanStay

**Dữ liệu giả lập, chỉ dùng để chạy thử đồ án.** Các tài khoản bên dưới được tạo bằng `npm run db:seed` hoặc `npm run db:reset` trong `backend/`. Không dùng bộ seed hay mật khẩu này cho hệ thống thật.

| Vai trò | Email đăng nhập | Mật khẩu | Có thể thử |
|---|---|---|---|
| Khách | `guest1@example.test` | `Demo1234` | Xem yêu cầu đã nhận, liên hệ và hội thoại số 1 |
| Chủ homestay | `owner1@example.test` | `Demo1234` | Quản lý Nhà cổ Homestay Chú Thân, xem yêu cầu và trả lời hội thoại số 1 |
| Quản trị | `admin@example.test` | `Demo1234` | Kiểm duyệt nhà, khóa hoặc mở khóa người dùng, xem thống kê |

Có 15 khách từ `guest1@example.test` đến `guest15@example.test`, 5 chủ từ `owner1@example.test` đến `owner5@example.test` và một quản trị viên. Tất cả dùng cùng mật khẩu thử trong bảng. Người dùng demo có `isDemo = 1`. Salt riêng theo tài khoản giúp kết quả băm khác nhau. Tài khoản đăng ký mới dùng salt ngẫu nhiên.

## Thử theo hai vai trò

1. Dùng `guest2@example.test` để mở yêu cầu số 2. Ngay sau seed, yêu cầu đang `pending` cho loại phòng số 3 tại homestay số 2.
2. Đăng nhập bằng `owner2@example.test`, duyệt yêu cầu số 2 thành `accepted`. Chủ số 1 không có quyền thực hiện thao tác này.
3. Quay lại tài khoản khách số 2. Chi tiết yêu cầu có trường `contact`. Hủy yêu cầu rồi kiểm tra lại, trường này sẽ biến mất và phòng được trả về lịch trống.

Xem [API xác thực và đặt phòng](../api/api.md). Các email dùng miền `example.test`, số điện thoại được tạo giả. Không dùng chúng để liên hệ hay giao dịch.
