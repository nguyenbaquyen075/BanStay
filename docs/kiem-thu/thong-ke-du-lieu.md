# Thống kê dữ liệu giả lập BanStay

Có hai bộ dữ liệu dùng chung danh mục 39 homestay:

- **Bộ hoạt động** ([activity.js](../../backend/db/activity.js)): `npm run db:seed` và `db:reset` nạp bộ này, mô phỏng web đã chạy 9 tháng.
- **Bộ mẫu cố định** ([seed.js](../../backend/db/seed.js)): kiểm thử tự động và phép đo tốc độ dùng bộ này.

## Bộ hoạt động

Số liệu lần nạp ngày 26/12/2026. Hạt giống cố định, nhưng các mốc tính theo ngày nạp nên số lượng có thể lệch khi nạp ngày khác.

| Mục | Số lượng |
|---|---:|
| Người dùng | 126 (120 khách, 5 chủ nhà, 1 quản trị viên) |
| Yêu cầu đặt chỗ | 481 |
| Theo trạng thái | 382 chấp nhận, 49 huỷ, 34 từ chối, 16 chờ xử lý |
| Đánh giá | 199, từ 3 đến 5 sao |
| Hội thoại / tin nhắn | 232 / 761 |
| Yêu thích | 213 |
| Lượt xem gần đây | 628 |
| Homestay chờ duyệt | 2 nhà hư cấu, tên có chữ "(mẫu)", không hiện công khai |

Phân bố giả định: đông hơn vào cuối tuần và tháng 9 đến 11; không lấy từ thống kê du lịch thật. Tên người, tin nhắn và đánh giá đều hư cấu, không phải ý kiến của khách thật. Bản ghi mang cờ `is_demo = 1`, và trang chi tiết ghi rõ đánh giá là giả lập. [Kiểm thử](../../backend/test/activity.test.js) xác nhận không vượt số phòng, đánh giá chỉ có sau kỳ ở và không có mốc thời gian ở tương lai.

## Bộ mẫu cố định

Kết quả thống kê ngày 26/12/2026 trên DB mới, trước khi đăng nhập. [Lược đồ](../../backend/db/schema.sql) và [script seed](../../backend/db/seed.js) dùng dữ liệu cố định cùng hạt giống ngẫu nhiên `20261217`. Dữ liệu phục vụ thử nghiệm đồ án, không phản ánh giao dịch hay tình trạng phòng thực tế.

### Số bản ghi

| Bảng | Số lượng | Diễn giải |
|---|---:|---|
| users | 21 | 15 khách, 5 chủ nhà, 1 quản trị viên |
| homestays | 39 | 39 approved, 0 pending, 0 rejected, 0 hidden |
| room_types | 66 | Hạng phòng theo nguồn; 2 nhà nguồn không tả hạng phòng thì dùng phòng đôi và phòng gia đình |
| amenities | 9 | 3 nhóm tiện nghi |
| homestay_amenities | 108 | Liên kết nhà với tiện nghi |
| images | 52 | 13 nhà có ảnh riêng; 26 nhà còn lại dùng ảnh khu vực, có ghi nhãn |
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
| Dưới 300.000 đồng | 25 |
| 300.000 đến 700.000 đồng, gồm hai đầu mút | 19 |
| Trên 700.000 đồng | 22 |

| Nhóm tiện nghi | Số tiện nghi |
|---|---:|
| Dịch vụ | 3 |
| Sinh hoạt | 4 |
| Ẩm thực | 2 |

### Phần thật và phần giả lập

| Phần | Nguồn |
|---|---|
| Tên, địa chỉ, khu vực, tiện nghi, giờ nhận/trả phòng, khoảng giá | Bài viết công khai trên MIA.vn, mỗi nhà lưu một liên kết ở trường `source`, đọc ngày 26/12/2026 |
| Toạ độ | 13 nhà cũ giữ toạ độ đã có. Nhà mới lấy từ © OpenStreetMap contributors (ODbL); `coordsApprox` là vị trí cấp thôn hoặc đường. 4 nhà không tìm được toạ độ nên không hiện trên bản đồ |
| Hạng phòng và giá từng hạng | Theo nguồn. Nguồn chỉ ghi khoảng giá thì gán giá thấp nhất và cao nhất cho hạng thấp nhất và cao nhất |
| Sức chứa | Theo nguồn, hoặc suy từ loại giường: giường tập thể 1 khách, giường đôi 2 khách |
| Số phòng nguồn không ghi, liên hệ, tài khoản, yêu cầu, tin nhắn, đánh giá, báo cáo | Giả lập |

Giá là giá tham khảo tại thời điểm bài viết (2023 đến 2026), chưa được cơ sở xác nhận. Không lấy số điện thoại, email hay đánh giá thật. Số điện thoại được tạo bằng dãy số bắt đầu bằng nhiều số 0. Email dùng miền `example.test`. Nhà, người dùng, yêu cầu và hội thoại mang cờ `is_demo = 1`. Trang chi tiết ghi rõ phần nào lấy từ nguồn công khai và phần nào giả lập.

## Đối soát sau sao lưu và khôi phục

Đã chạy lần lượt `db:backup`, `db:reset` và `db:restore` từ bản sao trên tệp thử riêng. Kết quả `PRAGMA integrity_check` là `ok`, `PRAGMA foreign_key_check` không có dòng lỗi. Đối soát cho thấy không có khoảng lưu trú âm số phòng trống, không có yêu cầu vượt sức chứa hoặc số phòng, không có người gửi ngoài hội thoại và không có yêu cầu lệch với trạng thái cuối trong lịch sử. Giá trị thấp nhất của `available` là 0.

## Thời gian phản hồi tìm kiếm

Chạy `npm run bench:search` trong `backend/` với Node.js v26.5.0, SQLite 3.53.3 trên macOS arm64. [Script đo](../../backend/scripts/benchmark.js) tạo DB tạm với cùng bộ seed, làm nóng 10 lượt rồi đo 100 lượt tuần tự bằng `performance.now()`, bắt đầu trước `fetch` và dừng sau khi đọc JSON. Mỗi lượt kiểm tra HTTP 200 và đúng 2 homestay.

```http
GET /api/homestays?area=dong-van&minPrice=100000&maxPrice=700000&guests=2&rooms=1&checkIn=2027-01-01&checkOut=2027-01-03
```

| Chỉ số | Thời gian |
|---|---:|
| Trung bình | 2,240 ms |
| Trung vị (p50) | 2,251 ms |
| Phân vị 95 (p95) | 2,697 ms |
| Cao nhất | 2,963 ms |

Đo qua HTTP trên `127.0.0.1` ngày 26/12/2026 với 39 homestay, gồm xử lý HTTP, Express, SQLite và đọc phản hồi JSON. Kết quả chưa bao gồm độ trễ mạng, không đại diện cho tải đồng thời hay tốc độ triển khai thực tế.
