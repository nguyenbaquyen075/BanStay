# BanStay – Frontend

Về Bản là giao diện tìm chỗ ở dọc cung đường Hà Giang, dùng React, Vite, React Router và axios.

## Chạy

Khởi động backend trên cổng 5001, sau đó chạy frontend.

```bash
cd frontend
npm run dev      # http://localhost:5173
npm run build    # tạo bản build trong dist/
```

| Biến trong `.env` | Ý nghĩa |
|---|---|
| `VITE_API_URL` | Địa chỉ đầy đủ của API khi triển khai riêng, ví dụ `https://api.banstay.vn/api`. Mặc định là `/api`. |
| `VITE_PROXY_TARGET` | Đích proxy của Vite khi phát triển, mặc định `http://localhost:5001`. |

## Trang

| Đường dẫn | Nội dung |
|---|---|
| `/` | Tìm nhà theo điểm dừng, ngày, số khách, giá và tiện nghi. Dùng thanh cung đường hoặc sơ đồ để đổi điểm dừng. URL lưu lựa chọn tìm kiếm và bộ lọc. |
| `/homestays/:slug` | Chi tiết nhà |
| `/yeu-cau` | Trang mẫu Yêu cầu của tôi |
| `/tin-nhan` | Trang mẫu Tin nhắn |
| `/chu-nha` | Trang mẫu dành cho chủ nhà |

## Hình ảnh

- `public/images/veban/hero.webp` là tranh phong cảnh ở đầu trang. Tiêu đề và thanh tìm kiếm nằm trong `src/pages/Home.jsx` và `src/components/SearchBar.jsx`.
- `public/images/veban/route-background.webp` là tranh minh họa trong thẻ cung đường. Đường nét đứt SVG và các nút chọn điểm dừng nằm trong `src/components/RouteStops.jsx`.
- Để đổi ảnh nhà, đặt tệp trong `public/images/homes/` và cập nhật trường `image` của nhà trong `backend/src/data/homestays.json`. Backend đọc dữ liệu khi khởi động.
