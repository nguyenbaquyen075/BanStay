# BanStay — Hệ thống tìm kiếm và đặt homestay tại Hà Giang

[![CI](https://github.com/nguyenbaquyen075/BanStay/actions/workflows/ci.yml/badge.svg)](https://github.com/nguyenbaquyen075/BanStay/actions/workflows/ci.yml)

BanStay là đồ án tốt nghiệp về kết nối du khách với chủ homestay tại Hà Giang. Trên giao diện **HaGiang Stay**, khách có thể chọn điểm đến, tìm phòng trống trên bản đồ và theo dõi yêu cầu đặt chỗ đến khi chủ nhà xác nhận.

[Trải nghiệm bản demo](https://hagiang-stay-demo.netlify.app) · [Mục lục tài liệu](docs/README.md) · [Tài khoản thử](docs/huong-dan/tai-khoan-thu.md)

## Tính năng theo vai trò

| Vai trò | Thao tác chính |
| --- | --- |
| Khách du lịch | Lọc phòng theo ngày, giá và tiện nghi, tìm trong bán kính 5 km quanh điểm đến, so sánh và lưu homestay. Gửi yêu cầu, nhận xác nhận tức thì nếu cơ sở cho phép, nhắn tin và đánh giá sau chuyến đi. |
| Chủ homestay | Quản lý thông tin cơ sở, ảnh, loại phòng và lịch trống. Chặn ngày, xử lý yêu cầu, trả lời khách, theo dõi hoạt động và xuất báo cáo. |
| Quản trị viên | Kiểm duyệt homestay và đánh giá, xử lý báo cáo vi phạm, phân quyền người dùng, quản lý tiện nghi, đăng thông báo, tra cứu nhật ký và sao lưu dữ liệu. |

## Công nghệ

- **Giao diện** dùng React 19, React Router 7 và Vite 7. VietMap GL JS hỗ trợ hiển thị bản đồ.
- **Máy chủ** chạy Node.js 26 và Express 5, cung cấp [REST API](docs/api/api.md) và lưu dữ liệu bằng SQLite qua `node:sqlite`.
- **Bản tĩnh** dùng danh mục JSON và lưu thay đổi trong `localStorage` của trình duyệt. Bản này có bộ tài khoản riêng và không đồng bộ với máy chủ.

## Cấu trúc thư mục

```text
BanStay/
├── .github/workflows/   # Kiểm tra tự động trên GitHub Actions
├── backend/
│   ├── db/              # Lược đồ SQLite và dữ liệu mẫu
│   ├── scripts/         # Quản lý cơ sở dữ liệu và đo hiệu năng
│   ├── src/             # API, nghiệp vụ và danh mục JSON
│   └── test/            # Kiểm thử API và cơ sở dữ liệu
├── frontend/
│   ├── public/          # Ảnh, phông chữ và tài nguyên tĩnh
│   ├── src/             # Trang React, thành phần, dữ liệu và CSS
│   └── tests/           # Kiểm thử giao diện và nghiệp vụ
├── docs/
│   ├── api/             # Hợp đồng REST
│   ├── dac-ta/          # Chức năng và giao diện
│   ├── huong-dan/       # Tài khoản và kịch bản dùng thử
│   ├── kiem-thu/        # Ma trận kiểm thử và thống kê
│   └── thiet-ke/        # Ảnh, mockup HTML và prompt thiết kế
└── claude-sessions/     # Nhật ký phát triển theo ngày
```

## Chạy trên máy cá nhân

Cài **Node.js 26** và npm. Mở hai cửa sổ dòng lệnh tại thư mục gốc. Mỗi ứng dụng có tệp cấu hình riêng. Lệnh `cp -n` sao chép mẫu `.env.example` khi chưa có `.env` (macOS/Linux). Giữ khóa bản đồ và bí mật phiên trong cấu hình cục bộ.

### 1. Khởi động API trên cổng 5001

```sh
cd backend
npm ci
cp -n .env.example .env
npm run db:init
npm run db:seed
npm run dev
```

`db:init` tạo lược đồ. Chỉ chạy `db:seed` lần đầu khi chưa có người dùng. Kiểm tra [trạng thái API](http://localhost:5001/api/health). Để làm lại dữ liệu thử, dừng máy chủ rồi chạy `npm run db:reset` trong `backend/`. **Lệnh này thay toàn bộ cơ sở dữ liệu hiện tại bằng dữ liệu mẫu.** Xem [hướng dẫn cấu hình, sao lưu và phục hồi](backend/README.md).

### 2. Khởi động giao diện trên cổng 5173

```sh
cd frontend
npm ci
cp -n .env.example .env
npm run dev
```

Mở [localhost:5173](http://localhost:5173). Vite chuyển tiếp `/api` và `/uploads` tới cổng 5001. Xem [tài khoản thử theo vai trò](docs/huong-dan/tai-khoan-thu.md) để thử quy trình đặt phòng và phản hồi với hai tài khoản.

Để chạy bản tĩnh, dùng `VITE_STATIC_API=1 npm run dev` trong `frontend/`. Giữ thư mục `backend/` bên cạnh để Vite đọc danh mục JSON. Xem [hướng dẫn frontend](frontend/README.md) để cấu hình API và thử tài khoản của bản tĩnh.

## Kiểm thử

Chạy từ thư mục gốc sau khi cài phụ thuộc cho cả hai ứng dụng.

```sh
(cd backend && npm run build && npm test)
(cd frontend && npm test && npm run build && VITE_STATIC_API=1 npm run build)
```

[GitHub Actions](.github/workflows/ci.yml) chạy các bước này khi đẩy mã lên nhánh và khi mở hoặc cập nhật pull request vào `main`. [Ma trận kiểm thử](docs/kiem-thu/ma-tran-kiem-thu.md) mô tả các tình huống nghiệp vụ và kết quả đã ghi nhận.

## Dữ liệu và nguồn ảnh

Tên, địa chỉ, hạng phòng và giá tham khảo của 39 homestay lấy từ bài viết công khai trên MIA.vn, toạ độ nhà mới từ © OpenStreetMap contributors (ODbL), chưa được cơ sở xác nhận. Số phòng nguồn không ghi, thông tin liên hệ, đánh giá và giao dịch là dữ liệu giả lập. Xem [phần thật và phần giả lập](docs/kiem-thu/thong-ke-du-lieu.md#phần-thật-và-phần-giả-lập). Bản demo không thu tiền, đặt phòng thật hay gửi yêu cầu tới cơ sở lưu trú bên ngoài.

Dự án sử dụng ảnh do chủ dự án cung cấp và ảnh từ Wikimedia Commons. Xem tác giả, giấy phép và liên kết ảnh gốc trong [danh sách ảnh trình chiếu](frontend/src/components/heroSlides.js) và [dữ liệu điểm đến](backend/src/data/destinations.json) với các ảnh có ghi nguồn.
