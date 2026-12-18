# Nhiệm vụ: vẽ LẠI trang chủ theo bố cục SÀN THƯƠNG MẠI (mockup HTML tĩnh, KHÔNG sửa code web)

Bản trước (`docs/thiet-ke/mockups/landing-01-desktop.html`, `landing-02-mobile.html`, ảnh `../mockups/png/landing-01-desktop.png`) bị chủ dự án chê: "bố cục vẫn như giao diện cũ". Lý do: vẫn là các mục lớn xếp dọc trên nền kem, tiêu đề chữ có chân to kiểu tạp chí, khoảng trắng rộng, thẻ to. Lần này phải đổi HẲN cấu trúc sang kiểu sàn thương mại (tham khảo cách bố trí của Shopee: dày đặc, khung trắng trên nền xám, nhiều mục nhỏ). Chỉ học BỐ CỤC — không dùng màu cam, logo, tên, icon hay hình của Shopee. Giữ nhận diện HaGiang Stay: logo, màu xanh lá đậm làm màu chính (vàng làm điểm nhấn), font sans đang dùng (bỏ font serif tiêu đề to).

Dự án: /Users/admin/Desktop/BanStay — đồ án tìm & kết nối homestay Hà Giang, dữ liệu giả lập, KHÔNG thanh toán online. KHÔNG sửa `frontend/`, `backend/`. KHÔNG đọc .env. KHÔNG commit. Tạo mới trong `docs/thiet-ke/mockups/`: `landing-03-san-desktop.html` (1440), `landing-04-san-mobile.html` (390), `landing-san.css`. Thêm link vào `index.html`. Dữ liệu thật từ `backend/src/data/homestays.json`, đánh giá giả lập từ `backend/db/seed.js`, lượt yêu thích thật (như bản trước đã làm), ảnh thật trong `frontend/public/images` (đường dẫn tương đối, mở bằng file://). Không bịa số. Ghi "dữ liệu giả lập".

## Bố cục desktop (nền trang xám nhạt #f3f4f2, nội dung rộng ~1200px, mọi mục là KHUNG TRẮNG bo nhẹ, khoảng cách giữa khung ~12–16px, chữ nhỏ gọn 13–14px)
1. Thanh mảnh trên cùng (nền xanh đậm, chữ nhỏ): "Kênh chủ homestay" (→ đăng ký chủ nhà), "Tải về/Hỗ trợ" KHÔNG cần; bên phải: Thông báo, Hỗ trợ, Đăng ký | Đăng nhập.
2. Header xanh: logo trái; Ô TÌM KIẾM RẤT RỘNG ở giữa (placeholder "Tìm homestay, khu vực, tiện nghi…") nút tìm vuông màu vàng/xanh đậm dính liền; DƯỚI ô tìm là hàng từ khoá gợi ý nhỏ (Đồng Văn · Lũng Cú · Du Già · Có bữa sáng · Phòng gia đình · Dưới 200k); bên phải icon Yêu thích (có số) và Tin nhắn.
3. Khối banner: trái 2/3 là băng chuyền ảnh lớn (chấm chuyển trang, mũi tên) — banner nội dung thật: "Mùa hoa tam giác mạch T10–12", "Đèo Mã Pí Lèng", "Homestay xác nhận tức thì"; phải 1/3 là 2 banner nhỏ xếp chồng. Dưới khối banner: hàng 5 cam kết nhỏ có icon (Xác nhận tức thì · Nhắn tin trực tiếp chủ nhà · Không cần thanh toán trước · Đánh giá từ khách đã ở · Hơn 13 homestay ở 6 khu vực).
4. Khung "DANH MỤC": tiêu đề nhỏ in hoa trái; lưới 2 hàng × 8–10 ô vuông nhỏ (icon tròn + nhãn 2 dòng), gồm cả khu vực và tiện nghi/loại: Đồng Văn, Mèo Vạc, Lũng Cú, Du Già, Yên Minh, TP Hà Giang, Xác nhận tức thì, Dưới 200k, Phòng gia đình, Bữa sáng, Thuê xe máy, Nhà cổ, Gần đèo, Tiệc nướng BBQ, Wifi, Phòng riêng… (chỉ tiêu chí có trong dữ liệu).
5. Khung "XÁC NHẬN TỨC THÌ" (thay cho flash sale, KHÔNG đếm ngược, KHÔNG giảm giá): thanh tiêu đề có icon tia sét + "Xem tất cả >", hàng ngang các thẻ nhỏ homestay bật instantBook (ảnh vuông, giá, thanh "Còn phòng" nếu có thể suy ra; nếu không thì bỏ).
6. Khung "KHU VỰC NỔI BẬT" kiểu Mall: trái 1 ảnh dọc lớn (giới thiệu khu vực), phải lưới 2×3 ô khu vực (ảnh + tên + "Từ …đ").
7. Khung "ĐƯỢC YÊU THÍCH NHẤT" (kiểu Tìm kiếm hàng đầu): hàng ngang 6 thẻ có nhãn "TOP" góc trái, ảnh vuông, tên, "N lượt yêu thích" (chỉ homestay ≥1 lượt).
8. Thanh tab DÍNH (sticky) "GỢI Ý HÔM NAY" màu xanh gạch chân, kèm các tab nhỏ: Tất cả · Xác nhận tức thì · Giá tốt · Đánh giá cao. Dưới là LƯỚI 6 CỘT thẻ nhỏ dày đặc (ảnh vuông, tên 2 dòng, nhãn nhỏ "Xác nhận tức thì", sao + số đánh giá, khu vực nhỏ màu xám, giá xanh đậm), hover viền xanh. Đủ 12 thẻ (13 homestay có thật — dùng hết, không nhân bản giả). Nút "Xem thêm" rộng ở dưới.
9. Dải nhỏ "Cẩm nang Hà Giang" (điểm đến & trải nghiệm & theo mùa) gói thành 1 khung hàng ngang thẻ nhỏ.
10. Footer nhiều cột chữ nhỏ (Về HaGiang Stay · Khách hàng · Chủ homestay · Khu vực), dòng "Bản demo – dữ liệu giả lập, không thu tiền".

## Mobile (390)
Header xanh chỉ có ô tìm + icon tin nhắn/yêu thích; hàng từ khoá cuộn ngang; banner băng chuyền full rộng; lưới DANH MỤC cuộn ngang 2 hàng; khung Xác nhận tức thì cuộn ngang; ĐƯỢC YÊU THÍCH NHẤT cuộn ngang; GỢI Ý HÔM NAY lưới 2 cột thẻ nhỏ; thanh điều hướng đáy 5 mục (Trang chủ / Danh mục / Yêu thích / Tin nhắn / Tài khoản).

KHÔNG: flash sale, voucher, xu, đếm ngược, "đã bán", giá gạch, % giảm, banner quảng cáo hãng, font serif tiêu đề to, dải chữ chạy.
Chất lượng: trông như sàn thật, căn thẳng hàng, mật độ cao nhưng đọc rõ, tiếng Việt đúng dấu. Kết thúc: tóm tắt tiếng Việt ngắn.
