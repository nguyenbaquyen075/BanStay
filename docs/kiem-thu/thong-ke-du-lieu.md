# Thống kê dữ liệu giả lập BanStay

Kết quả `npm run db:stats` ngày 17/12/2026 trên DB mới sau `npm run db:init` và `npm run db:seed`, trước khi đăng nhập. [Lược đồ](../../backend/db/schema.sql) và [script seed](../../backend/db/seed.js) dùng dữ liệu cố định cùng hạt giống ngẫu nhiên `20261217`. Dữ liệu phục vụ thử nghiệm đồ án, không phản ánh giao dịch hay tình trạng phòng thực tế.

## Số bản ghi

| Bảng | Số lượng | Diễn giải |
|---|---:|---|
| users | 21 | 15 khách, 5 chủ nhà, 1 quản trị viên |
| homestays | 13 | 13 approved, 0 pending, 0 rejected, 0 hidden |
| room_types | 26 | Mỗi nhà có một loại phòng đôi và một loại phòng gia đình |
| amenities | 9 | 3 nhóm tiện nghi |
| homestay_amenities | 39 | Liên kết nhà với tiện nghi |
| images | 52 | 13 ảnh chính, 39 ảnh thư viện |
| booking_requests | 72 | 60 yêu cầu (mỗi trạng thái 15) và 12 kỳ ở đã kết thúc để có đánh giá: chấp nhận 27, chờ/từ chối/huỷ mỗi loại 15 |
| booking_status_history | 129 | Lần tạo và đổi trạng thái của 72 yêu cầu |
| conversations | 15 | Hội thoại của khách và đúng chủ nhà |
| messages | 60 | 4 tin mỗi hội thoại |
| sessions | 0 | Chưa đăng nhập |
| booking_contacts | 60 | SĐT và ghi chú khách gửi kèm yêu cầu |
| reviews | 10 | Đánh giá giả lập cho kỳ ở đã kết thúc, một số có phản hồi của chủ |
| favorites | 15 | Homestay yêu thích của 5 khách |
| notifications | 40 | 2 thông báo mỗi chủ nhà và mỗi khách |
| reports | 5 | Báo cáo vi phạm ở đủ 4 trạng thái |
| quick_replies | 10 | 2 mẫu trả lời nhanh mỗi chủ nhà |
| room_blocks | 2 | Ngày chặn phòng mẫu tháng 6/2027 của chủ nhà 1 |
| audit_log | 3 | Nhật ký hoạt động mẫu |

`availability` là view tính theo các khoảng từ ngày nhận đến trước ngày trả của các yêu cầu đã chấp nhận, cộng thêm các khoảng chủ nhà chặn phòng (`room_blocks`). Không ghi thêm một bản sao số phòng trống vào bảng riêng.

## Phân bố theo trạng thái, giá và tiện nghi

| Trạng thái yêu cầu | Số lượng | Tỷ lệ |
|---|---:|---:|
| pending | 15 | 25% |
| accepted | 15 | 25% |
| rejected | 15 | 25% |
| cancelled | 15 | 25% |

| Giá tham khảo mỗi phòng mỗi đêm | Số loại phòng |
|---|---:|
| Dưới 300.000 đồng | 10 |
| 300.000 đến 700.000 đồng, gồm hai đầu mút | 11 |
| Trên 700.000 đồng | 5 |

| Nhóm tiện nghi | Số tiện nghi |
|---|---:|
| Dịch vụ | 3 |
| Sinh hoạt | 4 |
| Ẩm thực | 2 |

Tên, khu vực và đường dẫn ảnh lấy từ 13 bản ghi trong `src/data/homestays.json`. Số điện thoại được tạo bằng dãy số bắt đầu bằng nhiều số 0. Email dùng miền `example.test`. Nhà, người dùng, yêu cầu và hội thoại mang cờ `is_demo = 1`. Mô tả nhà có tiền tố “Dữ liệu giả lập”.

## Đối soát sau sao lưu và khôi phục

Đã chạy lần lượt `db:backup`, `db:reset` và `db:restore` từ bản sao trên tệp thử riêng. Kết quả `PRAGMA integrity_check` là `ok`, `PRAGMA foreign_key_check` không có dòng lỗi. Đối soát cho thấy không có khoảng lưu trú âm số phòng trống, không có yêu cầu vượt sức chứa hoặc số phòng, không có người gửi ngoài hội thoại và không có yêu cầu lệch với trạng thái cuối trong lịch sử. Giá trị thấp nhất của `available` là 0.

## Thời gian phản hồi tìm kiếm

Chạy `npm run bench:search` trong `backend/` với Node.js v26.5.0, SQLite 3.53.3 trên macOS arm64. [Script đo](../../backend/scripts/benchmark.js) tạo DB tạm với cùng bộ seed, làm nóng 10 lượt rồi đo 100 lượt tuần tự bằng `performance.now()`, bắt đầu trước `fetch` và dừng sau khi đọc JSON. Mỗi lượt kiểm tra HTTP 200 và đúng 2 homestay.

```http
GET /api/homestays?area=dong-van&minPrice=100000&maxPrice=700000&guests=2&rooms=1&checkIn=2027-01-01&checkOut=2027-01-03
```

| Chỉ số | Thời gian |
|---|---:|
| Trung bình | 0,649 ms |
| Trung vị (p50) | 0,608 ms |
| Phân vị 95 (p95) | 0,807 ms |
| Cao nhất | 1,786 ms |

Môi trường chạy chặn mở cổng TCP với `EPERM`. Phép đo sử dụng HTTP trong bộ nhớ, gồm xử lý HTTP, Express, SQLite và đọc phản hồi JSON. Kết quả chưa bao gồm độ trễ mạng, không đại diện cho tải đồng thời hay tốc độ triển khai thực tế. Khi chạy trên máy cho phép mở cổng, script tự dùng HTTP qua `127.0.0.1` với cổng ngẫu nhiên và in chế độ đo.
