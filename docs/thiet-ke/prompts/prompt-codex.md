# Nhiệm vụ: làm BẢN THIẾT KẾ (mockup tĩnh) giao diện quản lý HaGiang Stay

CHỈ làm mockup để chủ dự án duyệt. TUYỆT ĐỐI KHÔNG sửa code ứng dụng (frontend/src, backend/...). Chỉ tạo file trong thư mục `docs/thiet-ke/mockups/`.

## Đầu ra
- `docs/thiet-ke/mockups/style.css`: CSS dùng chung.
- Mỗi trang một file HTML tĩnh (không JS framework, không tải gì từ mạng ngoài trừ Google Fonts Be Vietnam Pro + Lora; icon vẽ bằng SVG inline nét mảnh). Kích thước thiết kế 1536×1024px (body width 1536px; trang có thể dài hơn 1024 nếu cần).
- Tên file:
  - Chủ homestay: `chu-01-tong-quan.html`, `chu-02-yeu-cau.html`, `chu-03-lich-phong.html`, `chu-04-homestay.html`, `chu-05-tin-nhan.html`, `chu-06-danh-gia.html`, `chu-07-bao-cao.html`
  - Quản trị: `qt-01-tong-quan.html`, `qt-02-kiem-duyet.html`, `qt-03-nguoi-dung.html`, `qt-04-yeu-cau.html`, `qt-05-danh-gia.html`, `qt-06-bao-cao-vi-pham.html`, `qt-07-danh-muc.html`, `qt-08-nhat-ky.html`, `qt-09-sao-luu.html`
  - Khách: `khach-01-tong-quan.html`, `khach-02-yeu-cau.html`, `khach-03-tin-nhan.html`, `khach-04-danh-gia.html`, `khach-05-yeu-thich.html`, `khach-06-thong-bao.html`, `khach-07-bao-cao.html`, `khach-08-ho-so.html`, `khach-09-bao-mat.html`
  - `index.html`: danh sách link tới tất cả trang.
- Panel chi tiết/hộp thoại mô tả trong từng trang: vẽ luôn ở trạng thái đang mở trên chính trang đó (ví dụ panel phải mở sẵn cho 1 hàng đang chọn). Hộp thoại phụ (huỷ, từ chối, chặn ngày...) vẽ thêm ở cuối trang trong một khung "Hộp thoại" để duyệt.
- Dữ liệu mẫu đầy đủ, chân thực, tiếng Việt có dấu, nhất quán giữa các trang.

## Hệ thiết kế (khối 0)
Thiết kế web app quản lý "HaGiang Stay" (đồ án tốt nghiệp: hệ thống hỗ trợ tìm kiếm và kết nối khách hàng với homestay tại Hà Giang). Dạng DASHBOARD ỨNG DỤNG, không phải landing page.

Bố cục cố định:
- Header xanh #0F5A32 cao 70px: logo núi + "HaGiang Stay", ô tìm kiếm bo tròn nền xanh nhạt, chuông thông báo có chấm vàng, avatar chữ cái + tên + vai trò + mũi tên.
- Sidebar trắng rộng 260px: menu icon nét mảnh; mục đang chọn nền xanh rất nhạt, chữ xanh đậm; badge số màu vàng #F5B301; đường kẻ chia nhóm; góc dưới minh hoạ núi, ruộng bậc thang, hoa đào Hà Giang (vẽ bằng SVG).
- Nội dung nền #F6F8F7: tiêu đề lớn đậm + ngày "Thứ Năm, 17 tháng 12, 2026" dưới; bên phải bộ chọn thời gian và nút chính xanh.
- Thẻ trắng bo 16px, bóng nhẹ, viền #E4EEEB; thẻ số liệu có icon trong ô vuông màu nhạt; bảng có hàng tiêu đề nền xám nhạt, mã màu xanh đậm, nhãn trạng thái dạng viên thuốc, nút ⋯ cuối hàng.
- Chữ đậm #10231B, chữ phụ #24465A. Font Be Vietnam Pro; tiêu đề lớn có thể dùng Be Vietnam Pro đậm.

Quy tắc nghiệp vụ BẮT BUỘC:
- KHÔNG thanh toán: không có tiền cọc, hoa hồng, đối soát, doanh thu thực, "Tạo đơn". Gọi là "Yêu cầu đặt chỗ", không gọi "đơn".
- Chỉ 4 trạng thái: Chờ xử lý (vàng), Đã chấp nhận (xanh lá), Bị từ chối (đỏ), Đã huỷ (xám).
- Giá chỉ là "giá tham khảo".
- Tên người/homestay ghi "(giả lập)" (có thể ghi một lần ở header/tiêu đề bảng "Dữ liệu giả lập" thay vì lặp mỗi ô), avatar chữ cái đầu, không ảnh người thật. Email dạng @example.test. Ảnh homestay: dùng khối gradient/minh hoạ SVG nhà sàn, không dùng ảnh thật từ mạng.
- Khu vực: TP Hà Giang, Yên Minh, Du Già, Đồng Văn, Lũng Cú, Mèo Vạc.

## A. Chủ homestay
Menu sidebar: Tổng quan · Yêu cầu đặt chỗ (badge 4) · Lịch phòng · Homestay của tôi · Tin nhắn (badge 8) · Đánh giá | Báo cáo hoạt động · Tài khoản

A1. Tổng quan — Header "Nguyễn Văn A (giả lập) · Chủ homestay". Nút chính "+ Thêm homestay".
1. 4 thẻ số: 3 Homestay của tôi | 4 Yêu cầu chờ xử lý | 4 Khách sắp đến (7 ngày) | 8 Tin nhắn chưa đọc.
2. Trái: "Lịch phòng" tuần 14–20/12/2026 dạng timeline (hàng = loại phòng, cột = T2…CN, hôm nay T5 17 tô xanh), thanh tên khách xanh lá = đã chấp nhận, vàng = chờ xử lý; nút ‹ ›; chú thích màu.
3. Phải: "Cần xử lý (12)": Yêu cầu chờ xử lý 4 ›, Khách nhận phòng hôm nay 2 ›, Khách trả phòng hôm nay 1 ›, Đánh giá chưa phản hồi 3 ›, Tin nhắn chưa đọc 8 ›; khung vàng "Yêu cầu #66 đã chờ 3 ngày".
4. Dưới: bảng "Yêu cầu gần đây" (Mã, Khách, Homestay / loại phòng, Ngày lưu trú, Số khách, Trạng thái, ⋯) + "Xem tất cả ›".

A2. Yêu cầu đặt chỗ
1. Tab có số: Tất cả 24 | Chờ xử lý 4 | Đã chấp nhận 12 | Bị từ chối 4 | Đã huỷ 4. Thanh lọc: homestay, khoảng ngày, ô tìm; nút "Xuất CSV".
2. Bảng có checkbox: Mã, Khách, SĐT, Homestay, Loại phòng × số phòng, Nhận – Trả (số đêm), Số khách, Ngày gửi, Trạng thái, ⋯. Có 3 hàng đang chọn và thanh "Đã chọn 3 · Từ chối đã chọn".
3. Panel phải 420px đang mở: thông tin khách + ghi chú; khung "Khả dụng trong kỳ: 2/2 phòng trống" (xanh) + cảnh báo vàng "Có 1 yêu cầu khác trùng ngày"; dòng thời gian trạng thái; nút xanh "Chấp nhận", nút viền đỏ "Từ chối", nút "Nhắn tin".
4. Phân trang. Hộp thoại: Từ chối (lý do bắt buộc + mẫu nhanh Hết phòng / Không phù hợp số khách / Khác).

A3. Lịch phòng — Trên: chọn homestay, chọn loại phòng, chuyển Tuần/Tháng, nút ‹ Hôm nay ›, nút "Chặn ngày". Lưới tháng 12/2026 (T2→CN): mỗi ô ngày + "1/2 phòng"; trắng = trống, xanh nhạt = có khách, đỏ nhạt = kín, sọc xám = bị chặn. Panel phải: khách ngày 17/12 + yêu cầu chờ xử lý. Hộp thoại "Chặn ngày": từ ngày, đến ngày, số phòng, lý do (Bảo trì / Dùng riêng / Khác).

A4. Homestay của tôi — Nút "+ Thêm homestay". Bảng: ảnh nhỏ + tên, khu vực, số loại phòng, giá tham khảo từ, ★ (số đánh giá), trạng thái kiểm duyệt (Chờ duyệt vàng / Đã duyệt xanh / Bị từ chối đỏ / Đã ẩn xám), công tắc "Nhận yêu cầu", nút Sửa. Hàng bị từ chối có dòng đỏ "Lý do: Ảnh chưa rõ, bổ sung ảnh phòng". Phần dưới: form sửa với tab Thông tin | Tiện nghi | Ảnh | Loại phòng | Chính sách (đang mở tab Loại phòng: bảng Tên, Sức chứa, Giá tham khảo, Số lượng, Sửa/Xoá + "+ Thêm loại phòng"); banner vàng "Thay đổi sẽ được quản trị viên duyệt lại".

A5. Tin nhắn — 3 cột: trái 320px (tìm, lọc homestay, hội thoại: avatar chữ, tên khách, homestay, tin cuối, giờ, badge); giữa khung chat (mình phải nền xanh nhạt, khách trái nền trắng, giờ + "Đã xem", ô nhập + "Mẫu trả lời nhanh" + gửi); phải 300px thẻ "Yêu cầu liên quan" #66 (ngày, loại phòng, trạng thái, Chấp nhận/Từ chối).

A6. Đánh giá — Thẻ số ★4.6 trung bình | 18 đánh giá | 3 chưa phản hồi; biểu đồ phân bố 5→1 sao. Lọc homestay, số sao, "Chưa phản hồi". Danh sách thẻ: khách, homestay, sao, nhận xét, ngày; khung phản hồi của chủ hoặc nút "Phản hồi" (1 thẻ đang mở ô trả lời); nhãn xám "Đã ẩn bởi quản trị"; ⋯ "Báo cáo đánh giá".

A7. Báo cáo hoạt động — Bộ chọn thời gian + "Xuất CSV". 4 thẻ: 24 Yêu cầu | 63% Tỷ lệ chấp nhận | 41% Công suất phòng | 5,2 giờ Phản hồi trung bình. Biểu đồ cột chồng theo tháng (4 trạng thái, SVG); biểu đồ tròn trạng thái. Bảng theo homestay: tên, số yêu cầu, chấp nhận, từ chối, huỷ, công suất, ★. Ghi chú "Giá chỉ để tham khảo, hệ thống không thanh toán."

## B. Quản trị viên
Menu sidebar: Tổng quan · Kiểm duyệt homestay (badge 3) · Người dùng · Yêu cầu đặt chỗ · Đánh giá · Báo cáo vi phạm (badge 2) | Danh mục · Nhật ký · Sao lưu · Tài khoản

B1. Tổng quan — Header "Quản trị viên (giả lập)". Bộ chọn thời gian + nút viền "Xuất CSV". 4 thẻ: 21 Người dùng (15 khách · 5 chủ · 1 QT) | 13 Homestay (3 chờ duyệt) | 72 Yêu cầu đặt chỗ | 2 Báo cáo vi phạm mới. Trái: biểu đồ "Yêu cầu theo trạng thái" (Chờ xử lý 15, Đã chấp nhận 27, Bị từ chối 15, Đã huỷ 15) và "Homestay theo khu vực". Phải: "Cần xử lý": Homestay chờ duyệt 3 ›, Báo cáo vi phạm mới 2 ›, Đánh giá bị báo cáo 1 ›, Tài khoản bị khoá 1 ›. Dưới: bảng "Homestay chờ kiểm duyệt" (ảnh+tên, chủ, khu vực, ngày gửi, "Xem & duyệt").

B2. Kiểm duyệt homestay — Tab Chờ duyệt 3 | Đã duyệt 10 | Bị từ chối 1 | Đã ẩn 0. Bảng: ảnh+tên, chủ, khu vực, số loại phòng, ngày gửi, trạng thái, "Xem". Phần chi tiết bên dưới: trái bản xem trước (ảnh, mô tả, tiện nghi, bảng loại phòng); phải thẻ "Thao tác" với "Duyệt" xanh, "Từ chối" đỏ (ô lý do bắt buộc), "Ẩn", và dòng thời gian lịch sử kiểm duyệt.

B3. Người dùng — Tab Tất cả 21 | Khách 15 | Chủ homestay 5 | Quản trị 1; tìm; lọc trạng thái. Bảng: avatar chữ + tên + email, vai trò, số homestay/yêu cầu, ngày tạo, đăng nhập cuối, trạng thái (Hoạt động/Đã khoá), ⋯ (Xem, Khoá/Mở khoá, Đổi vai trò, Buộc đăng xuất). Panel phải: thông tin, homestay sở hữu, lịch sử đăng nhập 5 dòng, lịch sử khoá. Hộp thoại khoá có ô lý do.

B4. Yêu cầu đặt chỗ (CHỈ XEM) — Tab 4 trạng thái có số; lọc homestay, khoảng ngày, tìm; "Xuất CSV". Bảng: Mã, Khách, Chủ homestay, Homestay, Loại phòng, Nhận–Trả, Số khách, Trạng thái, Ngày gửi. Panel chi tiết + dòng thời gian. Không có nút Chấp nhận/Từ chối.

B5. Đánh giá — Tab Tất cả | Bị báo cáo 1 | Đã ẩn 0; lọc homestay, số sao. Bảng: homestay, khách, sao, nội dung rút gọn, ngày, số báo cáo (badge đỏ), Hiện/Đã ẩn, nút "Ẩn" (lý do bắt buộc) / "Hiện lại".

B6. Báo cáo vi phạm — Tab Mới 2 | Đang xử lý 1 | Đã xử lý 1 | Bác bỏ 1. Bảng: loại (Homestay/Đánh giá/Tin nhắn), nội dung, người báo cáo, lý do (Spam, Sai thông tin, Ngôn từ, Lừa đảo, Khác), ngày, trạng thái. Panel phải: nội dung bị báo cáo trích nguyên, mô tả, báo cáo trùng; nút "Nhận xử lý", "Ẩn nội dung", "Khoá người dùng", "Bác bỏ" + ô ghi chú kết quả.

B7. Danh mục — 2 tab Khu vực | Tiện nghi; bảng (tên, nhóm, số homestay dùng, Sửa/Xoá) + "+ Thêm"; lỗi mẫu "Không thể xóa vì còn dữ liệu liên quan".
B8. Nhật ký — tab Kiểm duyệt | Hoạt động hệ thống; lọc người, hành động, thời gian; bảng (thời gian, người, hành động, đối tượng, lý do/IP); "Xuất CSV".
B9. Sao lưu — nút "Tạo bản sao lưu"; bảng (tên tệp, thời gian, dung lượng, "Tải về"); khung vàng "Khôi phục bằng lệnh npm run db:restore trên máy chủ".

## C. Khách hàng (khu Tài khoản)
Menu sidebar: nút xanh "Tìm homestay" ở đầu · Tổng quan · Yêu cầu đặt chỗ (badge 2) · Tin nhắn (badge 3) · Đánh giá của tôi · Yêu thích · Thông báo | Báo cáo đã gửi · Hồ sơ · Bảo mật
Header khách: "Trần Thị B (giả lập) · Khách hàng".

C1. Tổng quan — 4 thẻ: 2 Yêu cầu chờ xử lý | 1 Chuyến sắp tới | 3 Tin nhắn chưa đọc | 1 Chờ đánh giá. Thẻ lớn "Chuyến sắp tới": ảnh homestay, tên, 05–07/01/2027, loại phòng, Đã chấp nhận, liên hệ chủ nhà, "Nhắn tin", "Xem bản đồ". Bảng "Yêu cầu gần đây". Khung "Homestay yêu thích" 3 thẻ nhỏ.
C2. Yêu cầu đặt chỗ — Tab Tất cả 8 | Chờ xử lý 2 | Đã chấp nhận 3 | Bị từ chối 1 | Đã huỷ 2; tìm. Bảng: Mã, ảnh+homestay, loại phòng, Nhận–Trả (số đêm), số khách, ngày gửi, trạng thái, ⋯. Panel phải: thông tin, SĐT + ghi chú, dòng thời gian, nút theo trạng thái (Chờ xử lý → Sửa, Huỷ). Hộp thoại huỷ: lý do (Đổi lịch trình / Tìm được chỗ khác / Lý do cá nhân / Khác) + ghi chú; hộp thoại sửa (loại phòng cùng homestay, ngày, số khách, số phòng, ghi chú).
C3. Tin nhắn — trái hội thoại; giữa khung chat (⋯ "Báo cáo tin nhắn"); phải thẻ homestay + yêu cầu liên quan; ví dụ lỗi "Bạn gửi tin quá nhanh, vui lòng chờ một chút."
C4. Đánh giá của tôi — khung "Chờ đánh giá" + "Viết đánh giá"; bảng đã viết (homestay, sao, nhận xét, ngày, phản hồi chủ nhà, "Sửa" trong 7 ngày, nhãn "Đã ẩn"). Hộp thoại 1–5 sao (Rất tệ…Tuyệt vời) + nhận xét 0/2000.
C5. Yêu thích — lưới thẻ homestay (ảnh, tên, khu vực, giá tham khảo, ★, tim đỏ); 1 thẻ mờ "Không còn hoạt động".
C6. Thông báo — tab Tất cả | Chưa đọc; danh sách (icon loại, nội dung, thời gian, chấm xanh); "Đánh dấu tất cả đã đọc".
C7. Báo cáo đã gửi — bảng (loại, nội dung, lý do, ngày, trạng thái Mới/Đang xử lý/Đã xử lý/Bác bỏ, kết quả). Hộp thoại báo cáo dùng chung (lý do + mô tả).
C8. Hồ sơ — thẻ avatar + "Đổi ảnh" (JPG/PNG/WebP ≤5MB); form Họ tên, Email (khoá), SĐT, Vai trò, Ngày tạo; "Lưu thay đổi".
C9. Bảo mật — thẻ "Đổi mật khẩu" (hiện tại, mới + thanh độ mạnh, nhập lại; ghi chú các thiết bị khác sẽ bị đăng xuất); thẻ "Lịch sử đăng nhập" bảng (thời gian, IP, Thành công/Thất bại).

## Chất lượng
- Trông như sản phẩm thật, chỉn chu, mật độ thông tin vừa phải, căn lưới đều, không lỗi tràn chữ.
- Khi xong, liệt kê các file đã tạo trong câu trả lời cuối.
