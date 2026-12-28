# BanStay – Frontend

HaGiang Stay hỗ trợ khách tìm homestay tại Hà Giang, nhắn tin và theo dõi yêu cầu đặt chỗ.

**Bản demo – dữ liệu giả lập.** Giá, loại phòng, lịch phòng và thông tin cơ sở chỉ dùng để minh hoạ. Ứng dụng không thu tiền, giữ chỗ thực tế hoặc gửi tin cho cơ sở bên ngoài.

## Chạy và kiểm tra

Dùng Node.js 22.12 trở lên và chạy từ thư mục `frontend/`.

```sh
npm ci
npm run dev                    # dùng REST API và SQLite
VITE_STATIC_API=1 npm run dev  # chạy độc lập, dùng JSON và localStorage
npm test
npm run build
VITE_STATIC_API=1 npm run build
```

Chế độ thường cần [khởi tạo, seed và chạy backend](../backend/README.md) bằng Node.js 26. Vite chuyển tiếp `/api` và `/uploads` tới `http://localhost:5001`. Có thể cấu hình `VITE_PROXY_TARGET` cho proxy phát triển hoặc `VITE_API_URL` khi dùng API riêng. Chế độ tĩnh cần các tệp danh mục của thư mục `../backend` khi build.

## Tài khoản thử

Chế độ mặc định dùng [tài khoản seed của backend](../docs/huong-dan/tai-khoan-thu.md). Thử `guest1@example.test` để xem bốn trạng thái, thông tin liên hệ ở yêu cầu đã nhận và hội thoại với `owner1@example.test`.

### Bản tĩnh (`VITE_STATIC_API=1`)

Mở [src/lib/demoFixture.js](src/lib/demoFixture.js) để xem biến `demoPassword` dùng chung và danh sách `accounts`. Chỉ dùng dữ liệu thử. Đăng ký tài khoản mới cần HTTPS hoặc localhost để trình duyệt băm mật khẩu.

| Email | Dùng để kiểm tra |
|---|---|
| `khach1@banstay.example` | Đủ bốn trạng thái, lịch sử, huỷ và liên hệ mẫu khi được chấp nhận |
| `khach2@banstay.example` | Yêu cầu và hội thoại riêng của khách khác |
| `khach3@banstay.example` | Trạng thái trống và gửi yêu cầu đầu tiên |
| `chu1@banstay.example` đến `chu5@banstay.example` | Quản lý homestay, phòng, lịch, yêu cầu và hộp thư của từng chủ |
| `admin@banstay.example` | Kiểm duyệt, thống kê, quản lý tài khoản và xem yêu cầu toàn hệ thống |

Để thử nhắn tin hai chiều, đăng nhập bằng tài khoản khách thứ nhất, gửi tin từ yêu cầu tại Nhà cổ Homestay Chú Thân rồi đăng xuất. Đăng nhập bằng tài khoản chủ thứ nhất trên cùng trình duyệt và mở Tin nhắn để phản hồi.

## Các màn hình

| Đường dẫn | Chức năng |
|---|---|
| `/`, `/homestay` | Tìm theo khu vực, giá mỗi đêm, số khách, ngày lưu trú và tiện nghi |
| `/homestays/:slug` | Xem ảnh, chọn loại phòng, ngày và số khách, liên hệ chủ nhà |
| `/dang-nhap`, `/dang-ky` | Đăng nhập hoặc tạo tài khoản khách hay chủ homestay |
| `/dat-cho` | Xem lại thông tin và gửi yêu cầu chờ duyệt hoặc được xác nhận tức thì |
| `/tai-khoan/yeu-cau` | Lọc yêu cầu cá nhân, xem lịch sử, huỷ hoặc nhắn tin |
| `/tai-khoan/da-xem`, `/so-sanh` | Xem lại và so sánh các homestay |
| `/tai-khoan/tin-nhan`, `/quan-ly/tin-nhan` | Hội thoại theo khách và homestay |
| `/quan-ly` | Tổng quan, việc cần làm và khách sắp đến của chủ homestay |
| `/quan-ly/homestay`, `/quan-ly/homestay/tao`, `/quan-ly/homestay/:id` | Danh sách, tạo nhà, chỉnh sửa thông tin, tiện nghi, ảnh và loại phòng |
| `/quan-ly/yeu-cau`, `/quan-ly/yeu-cau/:id`, `/quan-ly/lich-phong` | Kiểm tra số phòng trống, xử lý yêu cầu, xem lịch tháng |
| `/quan-tri`, `/quan-tri/kiem-duyet`, `/quan-tri/kiem-duyet/:id`, `/quan-tri/nhat-ky` | Thống kê, kiểm duyệt và nhật ký |
| `/quan-tri/nguoi-dung`, `/quan-tri/nguoi-dung/:id` | Tra cứu tài khoản, khoá và mở khoá |
| `/quan-tri/yeu-cau`, `/quan-tri/yeu-cau/:id` | Xem yêu cầu toàn hệ thống và lịch sử trạng thái |
| `/diem-den`, `/trai-nghiem` | Cẩm nang Hà Giang |

## Dữ liệu và giới hạn

[store.js](src/lib/store.js) chọn một nguồn cho toàn bộ ứng dụng.

- Mặc định, [apiStore.js](src/lib/apiStore.js) gọi [REST API](../docs/api/api.md). Mỗi tab lưu token trong sessionStorage và gửi bằng header Authorization Bearer. Khi phiên hết hạn, đăng nhập lại sẽ đưa bạn về đường dẫn trước đó, gồm cả bộ lọc và lựa chọn phòng trong URL.
- Khi tạo yêu cầu, máy chủ xác định khách từ phiên. Biểu mẫu gửi loại phòng, hai ngày lưu trú, số khách, số phòng, số điện thoại và ghi chú. Tổng tham khảo dựa trên giá phòng đang công khai.
- Bản tĩnh dùng [demoStore.js](src/lib/demoStore.js) và danh mục JSON. Các tab cùng nguồn chia sẻ phiên qua localStorage. Người có quyền truy cập trình duyệt có thể đọc hoặc sửa dữ liệu này.

Chủ thay đổi nội dung, phòng, tiện nghi hoặc ảnh sẽ đưa cơ sở về chờ duyệt. Chỉ nhà đã duyệt và có loại phòng phù hợp mới xuất hiện trong tìm kiếm. Trên bản tĩnh, ảnh được lưu trong localStorage nên trình duyệt có thể hết dung lượng trước giới hạn 5 MiB mỗi tệp.

Biểu mẫu hiện gửi yêu cầu cho một phòng. Chỉ yêu cầu **Đã chấp nhận** được tính vào số phòng đã dùng, từ ngày nhận đến trước ngày trả. Yêu cầu **Chờ xử lý** chưa được xác nhận. Khi huỷ, liên hệ mẫu của chủ sẽ được ẩn và phòng đã tính sẽ được trả lại.

Để tạo lại dữ liệu mẫu của bản tĩnh, xoá riêng mục `banstay.demo.v2` trong localStorage của trang rồi tải lại. Thao tác này xoá các tài khoản tự đăng ký, yêu cầu và tin nhắn đã tạo trong bản demo.
