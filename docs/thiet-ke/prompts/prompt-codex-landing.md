# Nhiệm vụ: vẽ bản thiết kế trang chủ mới (CHỈ mockup HTML tĩnh, KHÔNG sửa code web)

Dự án /Users/admin/Desktop/BanStay — đồ án "hệ thống hỗ trợ tìm kiếm và kết nối khách hàng với homestay tại Hà Giang" (dữ liệu giả lập, KHÔNG thanh toán online, yêu cầu đặt chỗ 4 trạng thái). Chủ dự án muốn trang chủ giống một SÀN tìm homestay (cảm giác như Shopee: tìm nhanh, lọc nhanh, nhiều homestay để chọn), nhưng giữ nhận diện HaGiang Stay hiện có (màu xanh lá đậm, nền kem, font và logo đang dùng trong `frontend/src/styles/global.css`, `frontend/public/fonts`).

KHÔNG sửa bất cứ file nào trong `frontend/` hay `backend/`. KHÔNG đọc/in .env. KHÔNG commit. Chỉ tạo file trong `docs/thiet-ke/mockups/`:
- `landing-01-desktop.html` (rộng 1440px) và `landing-02-mobile.html` (rộng 390px), dùng chung `landing.css` mới (có thể @import font từ ../../../frontend/public/fonts). Ảnh dùng file thật trong `frontend/public/images` (đường dẫn tương đối ../../../frontend/public/images/...). Dữ liệu homestay lấy THẬT từ `backend/src/data/homestays.json` (tên, khu vực, giá, tiện nghi, instantBook); điểm sao/số đánh giá lấy từ seed đánh giá giả lập (`backend/db/seed.js`) hoặc để "Chưa có đánh giá" — KHÔNG bịa số. Ghi nhãn "dữ liệu giả lập" như trang hiện tại.
- Thêm 2 thẻ link tới 2 file mới vào `docs/thiet-ke/mockups/index.html` (nếu có danh sách).

## Bố cục trang chủ mới (trên xuống)
1. Header gọn: logo, ô tìm kiếm homestay ngay trên header (khu vực/tên), Yêu thích, Tin nhắn, Đăng nhập. Ghi chú nhỏ trong mockup: "Header dính khi cuộn, luôn có ô tìm".
2. Hero thấp hơn hiện nay: ảnh Hà Giang + khung tìm kiếm đầy đủ (Khu vực, Nhận phòng, Trả phòng, Số khách, Khoảng giá, nút Tìm homestay).
3. Hàng lối tắt lọc nhanh dạng icon tròn + nhãn (kiểu hàng danh mục Shopee): Xác nhận tức thì, Dưới 200k, Phòng gia đình, Thuê xe máy, Bữa sáng, Nhà cổ/bản làng, Gần Mã Pí Lèng, Tất cả. Chỉ dùng tiêu chí có trong dữ liệu.
4. "Gợi ý cho bạn": lưới thẻ homestay 4 cột (desktop) / 2 cột (mobile), 8 thẻ + nút "Xem thêm homestay". Thẻ: ảnh, tim yêu thích, nhãn "Xác nhận tức thì" nếu có, tên, khu vực, sao + số đánh giá (giả lập), 2 chip tiện nghi, giá "Từ …đ/đêm". Thẻ cao đều nhau.
5. "Khám phá theo khu vực": dải 6 khu vực nhỏ gọn (ảnh tròn/ô nhỏ + số homestay + giá từ), cuộn ngang trên mobile.
6. "Được quan tâm nhiều": hàng ngang 4–5 homestay xếp theo lượt yêu thích (ghi chú nguồn: lượt yêu thích thật trong CSDL).
7. "Hà Giang theo mùa" rút gọn còn 1 khối (4 mùa + gợi ý homestay theo mùa).
8. "Điểm đến & trải nghiệm" gộp 1 hàng cuộn ngang ngắn.
9. Khối "Gửi yêu cầu trong 3 bước" (không thanh toán) + footer (không có link Tour).
Mobile thêm thanh điều hướng dưới đáy: Trang chủ / Tìm / Yêu thích / Tin nhắn / Tài khoản.

KHÔNG có: flash sale, voucher, xu, đếm ngược, "đã bán", banner quảng cáo, giá gạch.
Bỏ dải chữ chạy ngang.

Yêu cầu chất lượng: trông như sản phẩm thật, gọn, cân đối, chữ tiếng Việt đúng dấu, độ tương phản tốt, khoảng cách đều. Mở được trực tiếp bằng file:// (không cần server). Kết thúc: viết tóm tắt tiếng Việt ngắn (file đã tạo, nguồn dữ liệu đã dùng).
