# Lệnh tạo giao diện từng trang — BanStay

Dùng với công cụ AI tạo giao diện (v0, Google Stitch, Claude, Lovable…).

**Cách dùng:**
1. Dán **Phần 0 (Hệ thiết kế chung)** vào đầu cuộc trò chuyện. Nếu công cụ không nhớ ngữ cảnh thì dán lại ở đầu mỗi lệnh.
2. Dán lệnh của từng trang. Mỗi lệnh tạo một trang.
3. Dữ liệu trong ví dụ là **giả lập**. Không dùng tên, số điện thoại thật.

Chi tiết từng chức năng xem thêm ở [Đặc tả chức năng và giao diện](../../dac-ta/chuc-nang-giao-dien.md).

---

## Phần 0 — Hệ thiết kế chung (dán trước)

```
Bạn là nhà thiết kế UI cho "HaGiang Stay" — hệ thống web hỗ trợ tìm kiếm và kết nối khách hàng với các cơ sở homestay tại Hà Giang (đồ án tốt nghiệp). Toàn bộ chữ trên giao diện bằng tiếng Việt.

Ba vai trò: Khách hàng, Chủ homestay, Quản trị viên. Hệ thống KHÔNG thanh toán trực tuyến: khách chỉ "gửi yêu cầu đặt chỗ", chủ homestay chấp nhận hoặc từ chối. Không bao giờ dùng chữ "Thanh toán", "Đặt thành công" cho yêu cầu đang chờ.

Phong cách "cẩm nang du lịch":
- Nền trang TRẮNG #FFFFFF (không dùng nền trắng/be), vùng phụ xám rất nhạt #F6F8F7; thẻ nội dung nền trắng có viền #E4EEEB, bo góc 16px, đổ bóng rất nhẹ. Hoạ tiết đường đồng mức chỉ dùng mờ ở banner.
- Màu chính xanh rừng đậm #0F5A32 (header, nút chính), chữ đậm #10231B, chữ phụ #24465A, viền #E4EEEB.
- Màu nhấn vàng #F5B301 (gạch chân kiểu nét cọ dưới tiêu đề, nút Đăng nhập, mục menu đang chọn), vàng nhạt #FFE08A.
- Tiêu đề font serif Lora đậm; nội dung font sans-serif (Be Vietnam Pro hoặc Inter).
- Chi tiết trang trí tiết chế: tem tròn "HÀ GIANG", polaroid dán băng dính, nhành hoa đào, hoạ tiết thổ cẩm nhỏ cạnh nhãn mục. Trang quản lý thì gọn, ít trang trí.
- Header xanh đậm cao 56px, cố định khi cuộn: logo "HaGiang Stay" + dòng nhỏ "Bản demo – dữ liệu giả lập"; menu Trang chủ, Homestay, Điểm đến, Trải nghiệm; bên phải: Tin nhắn (số chưa đọc), chuông Thông báo (số chưa đọc), tim Yêu thích, nút vàng "Đăng nhập" hoặc menu tên người dùng.

Màu trạng thái yêu cầu đặt chỗ (dùng thống nhất mọi nơi):
- Chờ xử lý: nhãn vàng.
- Đã chấp nhận: nhãn xanh lá.
- Bị từ chối: nhãn đỏ.
- Đã huỷ: nhãn xám.

Quy tắc chung:
- Mỗi danh sách có 4 trạng thái: đang tải (khung xám), có dữ liệu, rỗng (kèm hướng dẫn hoặc nút hành động), lỗi (kèm nút "Thử lại").
- Lỗi nhập liệu hiện ngay dưới ô. Thao tác không hoàn tác được thì mở hộp thoại xác nhận. Lưu thành công thì hiện toast góc màn hình.
- Responsive: điện thoại 390px, máy tính bảng 900px, máy tính 1440px. Nút bấm tối thiểu 44px, tương phản đạt WCAG AA, có trạng thái focus rõ.
- Dữ liệu mẫu ghi rõ "(giả lập)", email dạng @example.test.
```

---

## A. Khách hàng

### A1. Trang chủ `/`
```
Tạo TRANG CHỦ.
1) Banner: bên trái nhãn "HAGIANG STAY", tiêu đề lớn "Tìm homestay tại" + chữ viết tay "Hà Giang" có nét cọ vàng; bên phải ảnh đèo núi Hà Giang với mép giấy xé, polaroid phòng ngủ dán băng dính, tem tròn "HÀ GIANG", nhãn nhỏ "Đang mùa · Hoa tam giác mạch".
2) Thanh tìm kiếm nổi đè lên mép banner: Khu vực (select), Nhận phòng, Trả phòng, Số khách, Khoảng giá/đêm (từ–đến), nút xanh "Tìm homestay".
3) Dải số liệu: "13 homestay | 6 khu vực | Từ 70.000đ/đêm".
4) Bố cục 3 cột: trái bộ lọc (khu vực có số đếm, tiện nghi checkbox); giữa danh sách thẻ homestay (ảnh, tên, khu vực, 3 tiện nghi dạng chip, ★4.5 (12 đánh giá), "Từ 300.000đ/đêm", tim yêu thích, nút "Xem chi tiết") và phân trang; phải bản đồ vệ tinh có ghim tên homestay.
5) Bên dưới: "Khám phá theo khu vực" (6 thẻ), "Hà Giang theo mùa" (thanh 12 tháng + thẻ mùa đang chọn), "Trải nghiệm Hà Giang" (băng chuyền thẻ).
```

### A2. Tìm kiếm homestay `/homestay`
```
Tạo trang TÌM KIẾM HOMESTAY.
- Đầu trang: tiêu đề "13 homestay tại Hà Giang", nút đổi dạng lưới/danh sách, select sắp xếp (Mặc định, Giá tăng dần, Giá giảm dần, Đánh giá cao).
- Cột lọc trái (trên điện thoại thành nút "Bộ lọc" mở bottom-sheet): Khu vực (TP Hà Giang, Yên Minh, Du Già, Đồng Văn, Lũng Cú, Mèo Vạc — mỗi mục có số lượng), Ngày nhận/trả, Số khách, Số phòng, Giá tối thiểu/tối đa, Tiện nghi (Bữa sáng, Wifi, Nước nóng, Bãi đỗ xe, Thuê xe máy, BBQ…), nút "Xoá bộ lọc".
- Chip bộ lọc đang áp dụng có dấu x.
- Thẻ kết quả như trang chủ; phân trang.
- Vẽ thêm: trạng thái KHÔNG CÓ KẾT QUẢ ("Không tìm thấy homestay phù hợp" + gợi ý nới khoảng giá/ngày + nút Xoá bộ lọc), trạng thái lỗi ngày ("Ngày trả phòng phải sau ngày nhận phòng").
```

### A3. Chi tiết homestay `/homestays/:slug`
```
Tạo trang CHI TIẾT HOMESTAY "Nhà cổ Chú Thân (giả lập)" tại Đồng Văn.
- Breadcrumb, tên, ★4.6 · 8 đánh giá, địa chỉ, nút Yêu thích, Chia sẻ, "Báo cáo".
- Thư viện ảnh: 1 ảnh lớn + 4 ảnh nhỏ, nút "Xem tất cả ảnh".
- Cột trái: Giới thiệu; Tiện nghi (lưới icon); "Loại phòng" — bảng thẻ: Phòng đôi (2 khách, 300.000đ/đêm, còn 2 phòng), Phòng gia đình (6 khách, 650.000đ/đêm, còn 1 phòng), nút "Chọn"; Chính sách (nhận phòng 14:00, trả 12:00, chính sách huỷ); Vị trí (bản đồ); Đánh giá: điểm trung bình lớn, phân bố 5→1 sao, danh sách đánh giá (sao, nhận xét, tên khách, ngày, khung phản hồi của chủ nhà, nút "Báo cáo"); khung "Thông tin liên hệ hiển thị sau khi chủ nhà chấp nhận yêu cầu".
- Cột phải dính khi cuộn: thẻ "Gửi yêu cầu đặt chỗ" — loại phòng, ngày nhận/trả, số khách, số phòng, tạm tính "2 đêm × 300.000đ = 600.000đ (giá tham khảo)", nút xanh "Gửi yêu cầu đặt chỗ", dòng nhỏ "Chưa thanh toán. Yêu cầu chờ chủ homestay xác nhận.", nút viền "Nhắn tin cho chủ nhà".
- Trên điện thoại: thanh dưới cố định có giá + nút "Gửi yêu cầu".
```

### A4. Gửi yêu cầu đặt chỗ `/dat-cho`
```
Tạo trang GỬI YÊU CẦU ĐẶT CHỖ gồm 3 bước có thanh tiến trình: 1 Thông tin → 2 Xem lại → 3 Đã gửi.
- Bước 1: Họ tên (điền sẵn), Số điện thoại (10 số, bắt đầu bằng 0), Ghi chú/yêu cầu đặc biệt (đếm ký tự 0/1000). Cột phải tóm tắt: ảnh, homestay, loại phòng, ngày, số đêm, số khách, tạm tính.
- Bước 2: xem lại toàn bộ, nút "Sửa" từng phần, nút "Gửi yêu cầu".
- Bước 3: biểu tượng đồng hồ cát (không dùng dấu tích "thành công"), "Yêu cầu #74 đã được gửi", nhãn vàng "Chờ xử lý", giải thích "Chủ homestay sẽ xác nhận. Bạn sẽ nhận thông báo khi có kết quả.", nút "Xem yêu cầu của tôi", "Nhắn tin cho chủ nhà".
- Vẽ các lỗi: "Ngày nhận phòng không được ở quá khứ", "Số phòng hoặc số khách vượt sức chứa", "Không còn đủ phòng trong thời gian này", "Bạn đã có yêu cầu #12 cho loại phòng này trong khoảng ngày giao nhau".
- Có banner nhỏ: "Bản demo — không thu tiền".
```

### A5. Yêu cầu của tôi `/yeu-cau`
```
Tạo trang YÊU CẦU CỦA TÔI cho khách.
- Tab lọc có số đếm: Tất cả (8), Chờ xử lý (2), Đã chấp nhận (3), Bị từ chối (1), Đã huỷ (2); ô tìm theo mã/homestay.
- Danh sách thẻ: mã #, ảnh nhỏ, homestay, loại phòng, ngày 05/01–07/01/2027 (2 đêm), 2 khách, nhãn trạng thái màu, ngày gửi.
- Bấm thẻ mở panel chi tiết: dòng thời gian trạng thái (Gửi yêu cầu → Khách sửa yêu cầu → Đã chấp nhận, mỗi mốc có người, giờ, lý do), SĐT và ghi chú đã gửi, khung liên hệ chủ nhà (chỉ khi đã chấp nhận), nút theo trạng thái:
  • Chờ xử lý: "Sửa yêu cầu", "Huỷ yêu cầu"
  • Đã chấp nhận: "Huỷ yêu cầu"; nếu đã qua ngày trả phòng: "Viết đánh giá"
  • Bị từ chối: hiện lý do từ chối
- Hộp thoại huỷ: radio lý do (Đổi lịch trình, Tìm được chỗ khác, Lý do cá nhân, Khác) + ô ghi chú + nút đỏ "Huỷ yêu cầu".
- Hộp thoại sửa: loại phòng (cùng homestay), ngày, số khách, ghi chú.
- Trạng thái rỗng: "Bạn chưa có yêu cầu nào" + nút "Tìm homestay".
```

### A6. Viết đánh giá (hộp thoại)
```
Tạo HỘP THOẠI VIẾT ĐÁNH GIÁ: tên homestay + ngày lưu trú, chọn 1–5 sao lớn (có chữ mô tả: Rất tệ/Tệ/Bình thường/Tốt/Tuyệt vời), ô nhận xét bắt buộc (0/2000), nút "Gửi đánh giá". Ghi chú nhỏ: "Bạn có thể sửa đánh giá trong 7 ngày." Vẽ thêm trạng thái lỗi "Bạn đã đánh giá yêu cầu này."
```

### A7. Tin nhắn `/tin-nhan`
```
Tạo trang TIN NHẮN 2 cột.
- Trái: ô tìm kiếm, danh sách hội thoại (avatar, tên người kia, tên homestay, tin cuối, giờ, chấm số chưa đọc).
- Phải: đầu khung chat có tên + homestay + link "Xem homestay"; bong bóng tin (của mình bên phải nền xanh nhạt, của người kia bên trái nền trắng), giờ gửi, "Đã xem"; menu ⋯ trên tin của người kia có "Báo cáo tin nhắn"; ô nhập + nút gửi; với chủ homestay có thêm nút "Mẫu trả lời nhanh".
- Vẽ lỗi "Bạn gửi tin quá nhanh, vui lòng chờ một chút."
- Điện thoại: màn danh sách → màn chat có nút quay lại.
```

### A8. Yêu thích `/yeu-thich` và A9. Thông báo `/thong-bao`
```
Tạo trang YÊU THÍCH: lưới thẻ homestay đã lưu (nút tim đỏ để bỏ thích), thẻ mờ "Không còn hoạt động" cho homestay đã bị ẩn, trạng thái rỗng "Chưa có homestay yêu thích" + nút khám phá.

Tạo trang THÔNG BÁO và dropdown chuông trên header: tab Tất cả / Chưa đọc, mỗi dòng có icon theo loại (yêu cầu đặt chỗ, tin nhắn, kiểm duyệt, đánh giá, bảo mật), nội dung, "5 phút trước", chấm xanh chưa đọc; nút "Đánh dấu tất cả đã đọc". Dropdown chuông tối đa 10 dòng + link "Xem tất cả".
```

---

## B. Tài khoản

### B1. Đăng nhập, Đăng ký
```
Tạo trang ĐĂNG NHẬP và ĐĂNG KÝ dạng thẻ giữa màn hình trên nền trắng.
- Đăng nhập: Email, Mật khẩu (nút hiện/ẩn), link "Quên mật khẩu?", nút xanh "Đăng nhập", link "Chưa có tài khoản? Đăng ký", dòng nhỏ "Bản demo – chỉ dùng tài khoản thử". Vẽ 3 lỗi: "Email hoặc mật khẩu không đúng", "Đăng nhập sai quá 5 lần. Vui lòng thử lại sau 12 phút" (khung cảnh báo vàng), "Tài khoản đã bị khóa" (khung đỏ).
- Đăng ký: chọn vai trò bằng 2 thẻ lớn (Khách — "Tìm và gửi yêu cầu đặt chỗ" / Chủ homestay — "Đăng homestay và nhận yêu cầu"), Họ tên, Email, Mật khẩu + thanh đo độ mạnh (8–128 ký tự, có chữ và số), Nhập lại mật khẩu, nút "Tạo tài khoản".
```

### B2. Quên mật khẩu, Đặt lại mật khẩu
```
Tạo 2 trang:
1) QUÊN MẬT KHẨU: ô email, nút "Gửi đường dẫn". Sau khi gửi luôn hiện: "Nếu email có trong hệ thống, đường dẫn đặt lại mật khẩu đã được gửi." Kèm khung vàng "Bản demo: chưa gửi email thật — bấm đường dẫn demo" chứa link.
2) ĐẶT LẠI MẬT KHẨU: Mật khẩu mới + thanh độ mạnh, Nhập lại, nút "Đặt lại mật khẩu", ghi chú "Đường dẫn có hạn 30 phút và chỉ dùng 1 lần". Vẽ trạng thái lỗi "Đường dẫn đặt lại đã hết hạn hoặc đã được dùng" + nút "Gửi lại đường dẫn", và trạng thái thành công + nút "Đăng nhập".
```

### B3. Hồ sơ `/tai-khoan`
```
Tạo trang HỒ SƠ TÀI KHOẢN, menu tab dọc bên trái (trên điện thoại là tab ngang):
1) Thông tin cá nhân: ảnh đại diện tròn + nút "Đổi ảnh" (JPG/PNG/WebP ≤ 5MB), Họ tên, Email (chỉ xem), Số điện thoại, Vai trò (nhãn), Ngày tạo tài khoản, nút "Lưu thay đổi".
2) Đổi mật khẩu: Mật khẩu hiện tại, Mật khẩu mới, Nhập lại; ghi chú "Sau khi đổi, các thiết bị khác sẽ bị đăng xuất". Lỗi: "Mật khẩu hiện tại không đúng", "Mật khẩu mới phải khác mật khẩu cũ".
3) Lịch sử đăng nhập: bảng 20 dòng — thời gian, địa chỉ IP, kết quả (Thành công xanh / Thất bại đỏ).
4) Báo cáo đã gửi: bảng — nội dung bị báo cáo, lý do, ngày gửi, trạng thái (Mới, Đang xử lý, Đã xử lý, Bác bỏ), kết quả.
```

---

## C. Chủ homestay `/quan-ly`

Bố cục chung: header xanh, thanh bên trái nhãn "CHỦ HOMESTAY" với các mục Tổng quan, Homestay của tôi, Yêu cầu đặt chỗ, Lịch phòng, Đánh giá, Báo cáo, Tin nhắn. Nội dung bên phải nền trắng. Phong cách gọn, dễ quét, ít trang trí.

### C1. Tổng quan
```
Tạo trang TỔNG QUAN CHỦ HOMESTAY: tiêu đề + ngày hôm nay; 4 thẻ số (3 Homestay của tôi, 4 Yêu cầu chờ xử lý, 4 Đã nhận sắp đến, 8 Tin nhắn chưa đọc); khung "Việc cần làm" (yêu cầu chờ lâu nhất: "Khách 6 (giả lập) · Auberge de Mèo Vạc — Chờ từ 6/10, nhận phòng 05/01/2027" có mũi tên; homestay bị từ chối cần sửa); khung "Khách sắp đến" 5 dòng (ngày, khách, homestay, loại phòng, số khách); nút "+ Thêm homestay".
```

### C2. Homestay của tôi (danh sách + biểu mẫu)
```
Tạo trang HOMESTAY CỦA TÔI:
- Danh sách thẻ: ảnh, tên, khu vực, nhãn kiểm duyệt (Chờ duyệt vàng / Đã duyệt xanh / Bị từ chối đỏ kèm lý do / Đã ẩn xám), số loại phòng, công tắc "Nhận yêu cầu" (tạm ngừng), nút Sửa.
- Trang sửa chia tab: Thông tin (tên, khu vực, địa chỉ, mô tả, liên hệ riêng: SĐT + email, ghi chú "chỉ hiện cho khách đã được chấp nhận"); Tiện nghi (checkbox theo nhóm Dịch vụ / Sinh hoạt / Ẩm thực); Ảnh (vùng kéo thả, lưới ảnh có nút thay/xoá, lỗi "Chỉ chấp nhận ảnh JPG, PNG hoặc WebP"); Loại phòng (bảng: tên, sức chứa, giá tham khảo, số lượng, nút sửa/xoá, nút "+ Thêm loại phòng"); Chính sách (giờ nhận/trả, quy định, chính sách huỷ).
- Banner trên cùng khi lưu: "Thay đổi sẽ được quản trị viên duyệt lại trước khi hiển thị."
```

### C3. Yêu cầu đặt chỗ (bảng + chi tiết)
```
Tạo trang YÊU CẦU ĐẶT CHỖ của chủ:
- Bảng: mã, khách, homestay, loại phòng, ngày nhận–trả, số khách, trạng thái, ngày gửi; lọc theo trạng thái + homestay, ô tìm, sắp xếp, phân trang; checkbox chọn nhiều + nút "Từ chối đã chọn"; nút "Xuất CSV".
- Trang chi tiết "Yêu cầu #6": thông tin khách (tên, SĐT, ghi chú), ngày, loại phòng × số phòng, số khách, số đêm; khung "Khả dụng trong kỳ: 2/2 phòng trống" + cảnh báo vàng nếu có yêu cầu khác trùng ngày; nút xanh "Chấp nhận", nút viền đỏ "Từ chối"; dòng thời gian trạng thái.
- Hộp thoại từ chối: ô lý do bắt buộc. Hộp thoại chấp nhận: xác nhận. Lỗi: "Không còn đủ phòng trong thời gian này".
```

### C4. Lịch phòng
```
Tạo trang LỊCH PHÒNG: chọn homestay + loại phòng; lịch tháng (T2→CN), mỗi ô ghi ngày và "1/2" (đã nhận/tổng), tô màu: trống trắng, có khách xanh nhạt, kín phòng đỏ nhạt, ngày bị chặn sọc xám; nút ← Hôm nay →; chú thích màu; nút "Chặn ngày" mở hộp thoại (khoảng ngày, số phòng chặn, lý do: Bảo trì / Dùng riêng / Khác).
```

### C5. Đánh giá và C6. Báo cáo hoạt động
```
Tạo trang ĐÁNH GIÁ của chủ: điểm trung bình mỗi homestay; danh sách đánh giá (sao, nhận xét, khách, ngày, homestay) lọc theo homestay/số sao; nút "Phản hồi" mở ô trả lời; đánh giá đã bị quản trị ẩn có nhãn xám "Đã ẩn".

Tạo trang BÁO CÁO HOẠT ĐỘNG: chọn khoảng thời gian (7 ngày, 30 ngày, tháng này, tuỳ chọn); thẻ số: tổng yêu cầu, tỷ lệ chấp nhận, công suất phòng, doanh thu tham khảo (ghi chú "ước tính theo giá tham khảo, hệ thống không thanh toán"), thời gian phản hồi trung bình; biểu đồ cột yêu cầu theo trạng thái và theo tháng; bảng theo homestay; nút "Xuất CSV".
```

---

## D. Quản trị viên `/quan-tri`

Thanh bên trái nhãn "QUẢN TRỊ VIÊN" với các mục Tổng quan, Kiểm duyệt, Người dùng, Yêu cầu đặt chỗ, Đánh giá, Báo cáo vi phạm, Danh mục, Nhật ký, Sao lưu.

### D1. Tổng quan
```
Tạo trang TỔNG QUAN QUẢN TRỊ: 4 thẻ số (21 Người dùng, 13 Homestay, 0 Chờ kiểm duyệt, 72 Yêu cầu); "Việc cần làm" (homestay chờ duyệt, báo cáo vi phạm mới); 4 biểu đồ thanh ngang: Người dùng theo vai trò, Kiểm duyệt homestay, Trạng thái yêu cầu, Homestay theo khu vực; bộ chọn khoảng thời gian + nút "Xuất CSV"; bảng top 5 homestay theo số yêu cầu.
```

### D2. Kiểm duyệt homestay
```
Tạo trang KIỂM DUYỆT: tab Chờ duyệt / Đã duyệt / Bị từ chối / Đã ẩn; bảng homestay (ảnh, tên, chủ, khu vực, ngày gửi); trang chi tiết xem trước như khách thấy (ảnh, mô tả, loại phòng, tiện nghi) + cột thao tác: "Duyệt", "Từ chối" (lý do bắt buộc), "Ẩn" (lý do), "Hiện lại"; lịch sử kiểm duyệt của homestay đó.
```

### D3. Người dùng
```
Tạo trang NGƯỜI DÙNG: bảng (tên, email, vai trò, trạng thái Hoạt động/Đã khoá, ngày tạo), lọc vai trò, tìm kiếm, phân trang. Trang chi tiết: thông tin, homestay sở hữu, số yêu cầu, lịch sử đăng nhập, lịch sử khoá/mở khoá; nút "Khoá tài khoản"/"Mở khoá", "Đổi vai trò" (không tự hạ quyền mình, phải còn ít nhất 1 quản trị viên), "Buộc đăng xuất". Hộp thoại xác nhận cho mọi thao tác.
```

### D4. Yêu cầu đặt chỗ, D5. Đánh giá
```
Tạo trang YÊU CẦU ĐẶT CHỖ (quản trị, chỉ xem): bảng toàn hệ thống lọc trạng thái/homestay/khoảng ngày, xem chi tiết + dòng thời gian, không có nút thao tác.

Tạo trang QUẢN LÝ ĐÁNH GIÁ: bảng (homestay, khách, sao, nội dung rút gọn, ngày, trạng thái Hiện/Đã ẩn, số báo cáo); nút "Ẩn" (lý do bắt buộc) / "Hiện lại".
```

### D6. Báo cáo vi phạm
```
Tạo trang BÁO CÁO VI PHẠM: tab Mới / Đang xử lý / Đã xử lý / Bác bỏ; bảng (loại nội dung: Homestay/Đánh giá/Tin nhắn, người báo cáo, lý do, ngày); trang chi tiết hiển thị nội dung bị báo cáo, mô tả của người báo cáo, các báo cáo khác cùng nội dung; thao tác: "Nhận xử lý", "Ẩn nội dung", "Khoá người dùng", "Bác bỏ" — mỗi thao tác có ô ghi chú kết quả; người báo cáo nhận thông báo kết quả.
```

### D7. Danh mục, D8. Nhật ký, D9. Sao lưu
```
Tạo trang DANH MỤC: 2 tab Khu vực và Tiện nghi (theo nhóm); bảng có thêm/sửa/xoá inline; khi xoá mục đang dùng hiện lỗi "Không thể xóa vì còn dữ liệu liên quan".

Tạo trang NHẬT KÝ: tab "Kiểm duyệt" (người duyệt, homestay, hành động, lý do, thời gian) và "Hoạt động hệ thống" (người thực hiện, hành động: đổi mật khẩu/khoá/đổi vai trò/xoá…, đối tượng, IP, thời gian); lọc theo người, hành động, khoảng thời gian; nút "Xuất CSV".

Tạo trang SAO LƯU: nút "Tạo bản sao lưu", bảng bản sao lưu (tên tệp, thời gian, dung lượng, nút Tải về); khung cảnh báo "Khôi phục dữ liệu thực hiện bằng lệnh npm run db:restore trên máy chủ".
```

---

## E. Trang khác
```
Tạo trang 404 "Không tìm thấy trang" (hình minh hoạ đèo núi vẽ tay, nút về trang chủ) và trang 403 "Bạn không có quyền truy cập trang này" (nút quay lại, nút đăng nhập bằng tài khoản khác), cùng phong cách cẩm nang.
```
