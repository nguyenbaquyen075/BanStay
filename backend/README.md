# BanStay – Backend

API cho trang Về Bản, dùng Node.js và Express 5.

## Chạy

```bash
cd backend
npm run dev
# Hoặc chạy bằng npm start
```

| Biến trong `.env` | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `5001` | Cổng API |
| `CLIENT_URL` | `http://localhost:5173` | Địa chỉ frontend được phép gọi API qua CORS |

Các route trong `src/routes/` chuyển yêu cầu vào controller. Service đọc dữ liệu giả lập từ `src/data/stops.json` và `src/data/homestays.json`. Middleware xử lý lỗi và các đường dẫn chưa có.

## API

| Phương thức | Đường dẫn | Kết quả |
|---|---|---|
| GET | `/api/health` | `{ "status": "ok" }` |
| GET | `/api/stops?guests=4` | `{ data: [...] }` gồm năm điểm theo thứ tự trên cung đường và `homeCount` tại mỗi điểm. Bỏ `guests` để đếm tất cả nhà. |
| GET | `/api/homestays` | `{ data: [...], pagination: { page, limit, total } }` |
| GET | `/api/homestays/:slug` | `{ data: {...} }` gồm nhà và thông tin `stop`. Trả 404 khi không tìm thấy. |

Tham số tùy chọn của `/api/homestays`:

| Tham số | Giá trị |
|---|---|
| `stop` | Mã hoặc slug điểm dừng, ví dụ `dong-van` |
| `guests` | Số khách nguyên dương. Chỉ lấy nhà có sức chứa phù hợp. |
| `checkIn`, `checkOut` | Ngày dạng `YYYY-MM-DD`. Ngày trả phòng phải sau ngày nhận phòng. |
| `minPrice`, `maxPrice` | Giới hạn giá mỗi đêm theo đồng, gồm cả hai đầu mút |
| `amenities` | Tên tiện nghi cách nhau bằng dấu phẩy, ví dụ `Wi-Fi,Bữa sáng`. Nhà phải có đủ các tiện nghi đã chọn. |
| `sort` | `price_asc`, `price_desc` hoặc `rating` (điểm cao trước) |
| `page`, `limit` | Phân trang, mặc định trang 1 với tối đa 50 nhà mỗi trang |

Có 32 nhà tại TP Hà Giang, Quản Bạ, Yên Minh, Đồng Văn và Mèo Vạc. Số phòng là dữ liệu giả lập cố định cho các khoảng ngày hợp lệ. API trả lỗi 400 dưới dạng `{ message }` khi tham số sai định dạng.
