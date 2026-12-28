# BanStay · Backend

API tìm và đặt phòng homestay tại Hà Giang. Dự án dùng Node.js 26, Express 5, ESM và SQLite tích hợp qua `node:sqlite`. Các thư viện npm hiện có là Express, CORS và Morgan. Không cần máy chủ CSDL hay thư viện tải tệp bổ sung.

## Chạy lần đầu

Từ thư mục gốc của kho mã, chạy các lệnh sau. Chỉ sao chép cấu hình mẫu khi chưa có `.env`.

```sh
cd backend
npm ci
cp -n .env.example .env
npm run db:init
npm run db:seed
npm run dev
```

Dùng `npm start` để chạy không theo dõi thay đổi. Mặc định, kiểm tra bằng `curl http://localhost:5001/api/health`. Kết quả là `{"status":"ok"}`. Xem [tài khoản thử](../docs/huong-dan/tai-khoan-thu.md) và [hợp đồng REST](../docs/api/api.md).

Nếu đã có dữ liệu, bỏ qua `db:seed`. Ứng dụng tự khởi tạo lược đồ nếu thiếu, không tự thêm người dùng thử. Chỉ nạp dữ liệu giả lập trên môi trường thử nghiệm.

## Cấu hình

Các lệnh chạy máy chủ và quản lý DB nạp `.env` qua Node. Biến môi trường đã đặt trong shell được ưu tiên. `src/config/index.js` đọc và kiểm tra cấu hình.

| Biến | Mặc định | Cách dùng |
|---|---|---|
| `PORT` | `5001` | Cổng từ 1 đến 65535 |
| `CLIENT_URL` | `http://localhost:5173` | Origin trình duyệt được phép qua CORS |
| `DB_PATH` | `./data/banstay.sqlite` | Đường dẫn tuyệt đối hoặc tương đối với `backend/` |
| `SESSION_SECRET` | Ngẫu nhiên theo tiến trình khi phát triển | Đặt chuỗi bí mật riêng dài ít nhất 32 ký tự để giữ phiên qua lần khởi động. Bắt buộc khi `NODE_ENV=production`. Các tiến trình phục vụ chung DB phải dùng cùng giá trị. |
| `UPLOAD_MAX_MB` | `5` | Dung lượng tối đa mỗi ảnh, số nguyên từ 1 đến 50, mỗi đơn vị bằng 1.048.576 byte |
| `SCRYPT_LOG_N` | `15` | Độ nặng băm mật khẩu, N=2^giá trị, từ 1 đến 20. 15 tốn khoảng 32MB mỗi lần băm. Production tự nâng lên tối thiểu 15. Hash cũ vẫn kiểm được vì N lưu trong hash |

Chỉ lưu bí mật trong môi trường cục bộ. Git bỏ qua `.env`, `data/`, tệp SQLite và `uploads/`. Mật khẩu sử dụng `crypto.scrypt` với salt riêng. Phiên sống 7 ngày, DB chỉ lưu HMAC-SHA256 của token ngẫu nhiên. Đăng xuất thu hồi phiên hiện tại. Khóa tài khoản thu hồi toàn bộ phiên của người đó.

## Quản lý dữ liệu

Chạy trong `backend/`. Các lệnh thay thế DB cần **dừng máy chủ và đóng các kết nối đến tệp trước**.

| Lệnh | Tác dụng |
|---|---|
| `npm run db:init` | Áp dụng `db/schema.sql`, khởi tạo danh mục tiện nghi chung. Có thể chạy lại. |
| `npm run db:seed` | Dùng `db/seed.js` nạp bộ giả lập vào DB đã khởi tạo. Từ chối nếu đã có người dùng. |
| `npm run db:stats` | In số bản ghi từng bảng, vai trò, trạng thái, nhóm giá và tiện nghi |
| `npm run db:backup` | Dùng SQLite Backup API chụp bản sao nhất quán vào `backups/banstay-<mốc UTC>.sqlite` bên cạnh DB |
| `npm run db:restore -- ./data/backups/<tên-tệp>.sqlite` | Phục hồi từ đường dẫn được chỉ định. Kiểm tra tính toàn vẹn, khóa ngoại, phiên bản và danh sách đối tượng SQLite trước khi thay thế. |
| `npm run demo:snapshot` | Xuất dữ liệu giả lập trong DB sang `frontend/src/lib/demoSnapshot.json` cho bản demo tĩnh. Không xuất mật khẩu, phiên, IP; dừng nếu DB có dữ liệu không phải giả lập |
| `npm run db:reset` | **Thay toàn bộ DB** bằng lược đồ mới và dữ liệu giả lập |

Khi đã có DB, reset và restore sao lưu bản hiện hành với tiền tố `before-reset-` hoặc `before-restore-` kèm mốc UTC. DB mới được tạo qua tệp tạm và không giữ phiên đăng nhập cũ. Chỉ khôi phục bản sao tin cậy. Bản sao SQLite chứa cả dữ liệu riêng và đường dẫn ảnh. Sao lưu thư mục `backend/uploads/` riêng nếu cần phục hồi cả tệp ảnh.

## Lược đồ và nghiệp vụ

- `users.role` nhận `guest`, `owner`, `admin`. Bảng `sessions` tham chiếu người dùng. Mỗi homestay thuộc một chủ, có nhiều `room_types`, `images` và nối nhiều-nhiều với `amenities` qua `homestay_amenities`. Chủ chỉ sửa nhà của mình. Thay đổi thông tin, loại phòng, tiện nghi hoặc ảnh đều đưa nhà về `pending`.
- `booking_requests` liên kết khách với loại phòng. `booking_status_history` ghi người thao tác, trạng thái trước và sau cùng thời gian. Ràng buộc CHECK và trigger bảo vệ ngày, sức chứa, số lượng, chuyển trạng thái và dữ liệu đã có khách.
- Tồn phòng tính từ các yêu cầu `accepted` và ngày chủ nhà chặn, lọc theo loại phòng và kỳ trước khi cộng dồn (`src/availability.js` và các trigger) nên dùng được index. View `availability` chỉ còn để đối chiếu, thống kê. Ngày trả không chiếm phòng. Khi không có lượt chiếm chỗ, số phòng trống bằng số lượng gốc. Tìm kiếm lấy số phòng trống thấp nhất trong kỳ. Khi duyệt, `BEGIN IMMEDIATE` lấy quyền ghi trước lúc đọc lại trạng thái và kiểm tra phòng trống. Cập nhật và ghi lịch sử cùng thành công hoặc cùng hoàn tác. Trigger cũng chặn xác nhận vượt số lượng ở tầng DB.
- `conversations` xác định khách, nhà và đúng chủ qua khóa ngoại ghép. `messages` chỉ cho phép người tham gia gửi. Chỉ hai thành viên được đọc tin nhắn.
- Chỉ dữ liệu điểm đến, trải nghiệm, tour và danh mục khu vực còn đọc từ JSON khi phục vụ. `src/data/homestays.json` là đầu vào seed. Ảnh có sẵn dùng đường dẫn tĩnh của giao diện. Ảnh do chủ tải lên được phục vụ tại `/uploads/`.

## Kiểm tra

```sh
npm run build
npm test
npm run bench:search
```

ESM chạy trực tiếp. Bước build kiểm tra cú pháp JavaScript, nạp ứng dụng và khởi tạo lược đồ trong bộ nhớ. Test và benchmark dùng DB riêng trong thư mục tạm, được dọn sau khi chạy. Bộ test dùng `node:test` và `fetch` tới cổng ngẫu nhiên trên `127.0.0.1`. Khi môi trường từ chối mở cổng với `EPERM` hoặc `EACCES`, bộ test chuyển sang HTTP trong bộ nhớ qua hai luồng ghép đôi và in chế độ thực tế. Ca tranh chấp chạy hai worker có kết nối SQLite riêng cùng trỏ đến một tệp.

Xem [ma trận kiểm thử](../docs/kiem-thu/ma-tran-kiem-thu.md) và [thống kê cùng kết quả đo tìm kiếm](../docs/kiem-thu/thong-ke-du-lieu.md).
