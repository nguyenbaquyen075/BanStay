# Danh sách chức năng theo màn hình — BanStay

Hệ thống hỗ trợ tìm kiếm và kết nối khách hàng với các cơ sở homestay tại Hà Giang.
Tài liệu dùng để thiết kế giao diện. Mỗi màn hình ghi: mục đích, dữ liệu hiển thị, thao tác, kiểm tra dữ liệu và thông báo, các trạng thái cần vẽ, API tương ứng.

**Trạng thái API:** ✅ đã có · 🔶 có một phần · ⬜ chưa có (sẽ làm ở đợt 2).

**Quy ước chung cho mọi màn hình:**
- Mỗi danh sách cần vẽ đủ 4 trạng thái: đang tải (khung xám), có dữ liệu, rỗng (kèm hướng dẫn hoặc nút hành động), lỗi (kèm nút "Thử lại").
- Thao tác không hoàn tác được (huỷ, từ chối, xoá, khoá, ẩn) phải có hộp thoại xác nhận.
- Lưu thành công thì hiện thông báo ngắn (toast) góc màn hình. Lỗi nhập liệu hiện ngay dưới ô nhập.
- Hiển thị tốt trên 3 kích thước: điện thoại (390px), máy tính bảng (900px), máy tính (1440px).
- Mọi dữ liệu mẫu gắn nhãn "Dữ liệu giả lập".

**Màu trạng thái yêu cầu đặt chỗ** (dùng thống nhất cho cả 3 vai trò):

| Trạng thái | Màu | Ý nghĩa hiển thị |
|---|---|---|
| Chờ xử lý | vàng | "Đang chờ chủ homestay xác nhận, chưa phải đặt chỗ thành công" |
| Đã chấp nhận | xanh lá | Chủ nhà hoặc hệ thống đã nhận yêu cầu. Khách xem được thông tin liên hệ. |
| Bị từ chối | đỏ | Hiện lý do từ chối |
| Đã huỷ | xám | Hiện ai huỷ và lý do |

**Xác nhận tức thì** vẫn dùng bốn trạng thái trên. Khi khách gửi yêu cầu hợp lệ và đủ phòng cho mọi đêm, lịch sử ghi “Chờ xử lý” → “Đã chấp nhận” kèm ghi chú “Tự động xác nhận”. Cả hai bên nhận thông báo. Khách có thể liên hệ chủ nhà và huỷ yêu cầu. Chủ nhà không cần duyệt lại. Nếu thiếu phòng, hệ thống báo lỗi và không tạo yêu cầu.

---

## 1. Thành phần dùng chung

### 1.1 Thanh menu (header)
- **Khách vãng lai:** logo, Trang chủ, Homestay, Điểm đến, Trải nghiệm, nút Đăng nhập.
- **Đã đăng nhập:** thêm biểu tượng Tin nhắn (số chưa đọc), **chuông Thông báo** (số chưa đọc), Yêu thích, menu tên người dùng.
- **Menu tên người dùng:** Hồ sơ, Yêu cầu của tôi (khách), Trang quản lý (chủ), Quản trị (admin), Đăng xuất.
- Trên điện thoại: thu gọn vào nút ☰.

### 1.2 Chuông thông báo ✅
- Thả xuống tối đa 10 thông báo mới nhất: biểu tượng theo loại, nội dung, thời gian ("5 phút trước"), chấm xanh nếu chưa đọc.
- Bấm một thông báo → đánh dấu đã đọc và chuyển tới trang liên quan.
- Nút "Đánh dấu tất cả đã đọc", liên kết "Xem tất cả" → trang Thông báo.
- Các loại: yêu cầu đặt chỗ, tin nhắn, kiểm duyệt, đánh giá, bảo mật.
- Tự làm mới mỗi 30 giây.
- API: `GET /api/me/notifications`, `PATCH /api/me/notifications/:id/read`, `POST /api/me/notifications/read-all`.

### 1.3 Hộp thoại báo cáo vi phạm ✅
- Mở từ nút "Báo cáo" ở: trang homestay, từng đánh giá, từng tin nhắn của người kia.
- Chọn lý do: Spam, Sai thông tin, Ngôn từ không phù hợp, Lừa đảo, Khác.
- Ô mô tả (tối đa 1000 ký tự), bắt buộc khi chọn "Khác".
- Lỗi cần hiển thị: "Bạn đã báo cáo nội dung này, quản trị viên đang xử lý."
- API: `POST /api/me/reports`.

---

## 2. Khách vãng lai và khách hàng

### 2.1 Trang chủ `/` ✅
- Banner, ô tìm kiếm nhanh: khu vực, ngày nhận, ngày trả, số khách, khoảng giá.
- Danh sách homestay: ảnh, tên, khu vực, giá từ, tiện nghi nổi bật, **điểm đánh giá trung bình và số đánh giá**, nút tim yêu thích.
- Bản đồ vệ tinh có ghim tên homestay; bấm ghim → thẻ tóm tắt.
- Khối phụ: Khám phá theo khu vực, Điểm đến nổi bật, Hà Giang theo mùa, Trải nghiệm.

### 2.2 Tìm kiếm homestay `/homestay` ✅
- **Bộ lọc:** khu vực (nhiều lựa chọn, kèm số lượng), ngày nhận và trả, số khách, số phòng, giá tối thiểu và tối đa, tiện nghi và ô “Xác nhận tức thì”. Ô này chỉ lọc những nhà đang nhận yêu cầu và bật tự xác nhận.
- **Sắp xếp:** mặc định, giá tăng, giá giảm, đánh giá cao.
- **Kết quả:** số kết quả, dạng lưới hoặc danh sách, phân trang. Nhãn “Xác nhận tức thì” xuất hiện trên thẻ và trang chi tiết khi nhà bật tính năng và đang nhận yêu cầu.
- **Kiểm tra:** ngày trả phải sau ngày nhận; giá tối đa không nhỏ hơn giá tối thiểu.
- **Không có kết quả:** gợi ý nới bộ lọc, nút "Xoá bộ lọc".
- API: `GET /api/homestays?area=&checkIn=&checkOut=&guests=&rooms=&minPrice=&maxPrice=&amenities=&instantBook=true&sort=&page=&limit=`.

### 2.3 Chi tiết homestay `/homestays/:slug` ✅
- Thư viện ảnh, tên, địa chỉ, khu vực, mô tả, tiện nghi.
- **Loại phòng:** tên, sức chứa, giá tham khảo mỗi đêm, số phòng còn trống theo ngày đã chọn. Chọn loại phòng để gửi yêu cầu.
- **Chính sách:** giờ nhận và trả phòng, chính sách huỷ. Chủ nhà chỉnh sửa ở tab Chính sách.
- **Đánh giá:** điểm trung bình, số đánh giá, danh sách (sao, nhận xét, tên khách, ngày, phản hồi của chủ nhà), nút "Báo cáo" từng đánh giá. API: `GET /api/reviews/homestay/:homestayId`.
- **Thông tin liên hệ riêng:** khách xem trong chi tiết yêu cầu đã chấp nhận, kể cả yêu cầu được tự động xác nhận.
- Bản đồ vị trí.
- **Khung bên phải: Gửi yêu cầu đặt chỗ.** Chọn loại phòng, ngày, số khách, số phòng; hiện tạm tính (giá tham khảo × số đêm). Hiện “Yêu cầu sẽ được xác nhận ngay nếu còn phòng” khi bật hoặc “Chủ nhà sẽ phản hồi yêu cầu của bạn” khi tắt. Nhà tạm ngừng có thông báo riêng và nút gửi bị vô hiệu hoá. Không có thanh toán trực tuyến.
- **Nút phụ:** Nhắn tin cho chủ nhà, Yêu thích, Báo cáo homestay.
- API: `GET /api/homestays/:slug`.

### 2.4 Gửi yêu cầu đặt chỗ `/dat-cho` ✅
Gồm 3 bước có thanh tiến trình:
1. **Thông tin:** họ tên (điền sẵn), **số điện thoại** (10 số, bắt đầu bằng 0), **ghi chú hoặc yêu cầu đặc biệt** (tối đa 1000 ký tự).
2. **Xem lại:** homestay, loại phòng, ngày, số đêm, số khách, tạm tính.
3. **Kết quả** mở chi tiết theo mã yêu cầu, hiển thị thông báo theo trạng thái thực tế “Chờ xử lý” hoặc “Đã chấp nhận”.

Lỗi cần vẽ:
- "Ngày nhận phòng không được ở quá khứ."
- "Ngày trả phòng phải sau ngày nhận phòng."
- "Số phòng hoặc số khách vượt sức chứa."
- "Không còn đủ phòng trong thời gian này."
- "Bạn đã có yêu cầu #… cho loại phòng này trong khoảng ngày giao nhau."
- Chưa đăng nhập: chuyển sang trang đăng nhập, xong quay lại đúng bước đang làm.

API: `POST /api/bookings`.

### 2.5 Yêu cầu của tôi `/yeu-cau` ✅
- **Thẻ lọc:** Tất cả, Chờ xử lý, Đã chấp nhận, Bị từ chối, Đã huỷ (kèm số lượng). Có ô tìm theo tên homestay hoặc mã.
- **Mỗi yêu cầu:** mã, homestay, loại phòng, ngày, số khách, trạng thái màu, ngày gửi.
- **Chi tiết yêu cầu:**
  - Dòng thời gian trạng thái: ai thực hiện, lúc nào, lý do.
  - Số điện thoại và ghi chú đã gửi.
  - Thông tin liên hệ chủ nhà, khi yêu cầu đã chấp nhận.
- **Thao tác theo trạng thái:**
  - Chờ xử lý → **Sửa yêu cầu** (ngày, số khách, loại phòng cùng homestay, ghi chú), **Huỷ**.
  - Đã chấp nhận → **Huỷ**. Sau ngày trả phòng → **Viết đánh giá**.
  - Bị từ chối hoặc đã huỷ → chỉ xem.
- **Hộp thoại huỷ:** chọn lý do (Đổi lịch trình, Tìm được chỗ khác, Lý do cá nhân, Khác) và ô ghi chú.
- **Liên kết:** "Nhắn tin với chủ nhà".
- **Lỗi cần vẽ:** "Chỉ sửa được yêu cầu đang chờ xử lý."
- API: `GET /api/bookings`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id`, `PATCH /api/bookings/:id/status`.

### 2.6 Viết và sửa đánh giá (hộp thoại) ✅
- Chọn 1–5 sao, ô nhận xét (bắt buộc, tối đa 2000 ký tự).
- Chỉ hiện nút khi yêu cầu đã chấp nhận và đã qua ngày trả phòng; mỗi yêu cầu được đánh giá 1 lần.
- Sửa được trong 7 ngày. Sau đó hiện "Chỉ sửa được đánh giá trong 7 ngày."
- API: `POST /api/bookings/:id/review`, `PATCH /api/reviews/:id`.

### 2.7 Tin nhắn `/tin-nhan` ✅
- **Cột trái:** danh sách hội thoại (homestay, người kia, tin cuối, số chưa đọc), ô tìm kiếm.
- **Cột phải:** khung chat, tin của mình nằm bên phải, có giờ gửi, dấu "Đã xem". Ô nhập tối đa 2000 ký tự, chặn gửi tin rỗng.
- **Mỗi tin của người kia:** nút "Báo cáo".
- **Trên điện thoại:** danh sách → bấm vào → khung chat, có nút quay lại.
- **Lỗi cần vẽ:** "Bạn gửi tin quá nhanh, vui lòng chờ một chút." (tối đa 10 tin mỗi phút).
- **Chủ nhà:** có thêm ⬜ mẫu trả lời nhanh (đợt 2).
- API: `GET/POST /api/conversations`, `GET/POST/PATCH /api/conversations/:id/messages`.

### 2.8 Yêu thích `/yeu-thich` ✅
- Lưới homestay đã thích, bỏ thích ngay trên thẻ. Homestay đã bị ẩn hiện thẻ mờ "Không còn hoạt động".
- Khi chưa đăng nhập thì lưu tạm trên trình duyệt; đăng nhập xong tự gộp vào tài khoản.
- API: `GET /api/me/favorites`, `PUT/DELETE /api/me/favorites/:homestayId`, `POST /api/me/favorites/merge`.

### 2.9 Thông báo `/thong-bao` ✅
- Danh sách đầy đủ, lọc Tất cả / Chưa đọc, đánh dấu đã đọc từng cái hoặc tất cả.

---

## 3. Tài khoản (mọi vai trò)

### 3.1 Đăng nhập `/dang-nhap` ✅
- Email, mật khẩu (nút hiện/ẩn), liên kết "Quên mật khẩu?", liên kết đăng ký.
- **Lỗi cần vẽ:**
  - "Email hoặc mật khẩu không đúng."
  - **Sai quá 5 lần:** "Đăng nhập sai quá 5 lần. Vui lòng thử lại sau N phút."
  - "Tài khoản đã bị khóa."
- API: `POST /api/auth/login`.

### 3.2 Đăng ký `/dang-ky` ✅
- Họ tên, email, mật khẩu, nhập lại mật khẩu, **chọn vai trò: Khách / Chủ homestay**.
- **Kiểm tra:** email đúng định dạng và chưa tồn tại; mật khẩu 8–128 ký tự, có cả chữ và số. Nên có thanh đo độ mạnh mật khẩu.
- API: `POST /api/auth/register`.

### 3.3 Quên mật khẩu `/quen-mat-khau` ✅
- Nhập email. Luôn hiện cùng một câu: "Nếu email có trong hệ thống, đường dẫn đặt lại mật khẩu đã được gửi."
- **Bản demo:** chưa gửi email thật, nên hiện thêm ô "Đường dẫn demo" để bấm thử.
- API: `POST /api/auth/forgot`.

### 3.4 Đặt lại mật khẩu `/dat-lai-mat-khau?token=` ✅
- Mật khẩu mới và nhập lại. Đường dẫn có hạn 30 phút và chỉ dùng được 1 lần.
- **Lỗi cần vẽ:** "Đường dẫn đặt lại đã hết hạn hoặc đã được dùng."
- API: `POST /api/auth/reset`.

### 3.5 Hồ sơ `/tai-khoan` ✅
Chia các thẻ:
- **Thông tin cá nhân:** ảnh đại diện (tải lên JPG, PNG hoặc WebP, tối đa 5MB), họ tên, email (chỉ xem), số điện thoại, vai trò, ngày tạo.
- **Đổi mật khẩu:** mật khẩu hiện tại, mật khẩu mới, nhập lại. Lỗi: "Mật khẩu hiện tại không đúng.", "Mật khẩu mới phải khác mật khẩu cũ." Đổi xong thì các thiết bị khác bị đăng xuất.
- **Lịch sử đăng nhập:** 20 lần gần nhất, gồm thời gian, địa chỉ IP, thành công hay thất bại.
- **Báo cáo đã gửi:** danh sách và trạng thái xử lý.

API: `GET/PATCH /api/auth/me`, `PUT /api/auth/me/avatar`, `PUT /api/auth/password`, `GET /api/auth/me/logins`, `GET /api/me/reports`.

---

## 4. Chủ homestay `/quan-ly` (bố cục: thanh bên trái + nội dung)

### 4.1 Tổng quan ✅
- **Thẻ số liệu:** số homestay, yêu cầu chờ xử lý, khách sắp đến, tin nhắn chưa đọc.
- **Việc cần làm:** yêu cầu chờ lâu nhất, homestay bị từ chối cần sửa.
- **Khách sắp đến:** 5 lượt gần nhất.

### 4.2 Homestay của tôi ✅
- **Danh sách:** ảnh, tên, khu vực, trạng thái kiểm duyệt (Chờ duyệt / Đã duyệt / Bị từ chối kèm lý do / Đã ẩn), số loại phòng.
- **Thêm và sửa homestay:**
  - Các trường: tên, khu vực, địa chỉ, mô tả, liên hệ riêng (số điện thoại, email), tiện nghi theo nhóm.
  - Lưu xong hiện "Homestay sẽ chờ quản trị viên duyệt lại".
- **Ảnh:** kéo thả để tải lên, thay ảnh, xoá ảnh. Lỗi: "Chỉ chấp nhận ảnh JPG, PNG hoặc WebP…".
- **Loại phòng:** bảng thêm, sửa, xoá; gồm tên, sức chứa, giá tham khảo, số lượng. Lỗi khi giảm số phòng dưới số đã nhận: "Thao tác xung đột với dữ liệu đặt phòng hiện tại."
- ✅ Tab **Chính sách** có công tắc nhận yêu cầu và **Xác nhận tức thì** cạnh nhau. Xác nhận tức thì mặc định tắt. Công tắc lưu ngay qua `PATCH /api/owner/homestays/:id/settings`, giữ nguyên trạng thái kiểm duyệt và các yêu cầu cũ. Tạm ngừng luôn chặn yêu cầu mới.
- Chủ nhà có thể sửa giờ nhận và trả phòng, quy định và chính sách huỷ rồi bấm “Lưu thay đổi”.
- API: `/api/owner/homestays…`, `/api/owner/room-types…`, `/api/owner/images…`.

### 4.3 Yêu cầu đặt chỗ ✅
- **Bảng:** mã, khách, homestay, loại phòng, ngày, số khách, trạng thái, ngày gửi. Có lọc theo trạng thái và homestay, tìm kiếm, sắp xếp, phân trang.
- **Chi tiết yêu cầu:**
  - Khách, **số điện thoại và ghi chú của khách**, dòng thời gian trạng thái.
  - **Khả dụng trong kỳ:** số phòng còn trống, cảnh báo các yêu cầu khác trùng ngày.
- **Thao tác:**
  - **Chấp nhận** (có xác nhận).
  - **Từ chối** (bắt buộc nhập lý do).
  - Hết phòng thì báo "Không còn đủ phòng trong thời gian này."
- ⬜ Từ chối nhiều yêu cầu cùng lúc, xuất CSV (đợt 2).

### 4.4 Lịch phòng ✅
- Chọn homestay và loại phòng, xem lịch tháng. Mỗi ngày ghi "đã nhận / tổng số" và tô màu theo mức kín phòng.
- ⬜ Chặn ngày, ví dụ khi bảo trì: chọn khoảng ngày và số phòng chặn (đợt 2).

### 4.5 Đánh giá của homestay ✅
- Danh sách đánh giá các homestay của mình: lọc theo homestay và số sao; nút **Phản hồi** hoặc **Sửa phản hồi**.
- API: `GET /api/reviews/mine`, `PUT /api/reviews/:id/reply`.

### 4.6 Báo cáo hoạt động ⬜ (đợt 2)
- Chọn khoảng thời gian, xem:
  - Số yêu cầu theo trạng thái, tỷ lệ chấp nhận.
  - Công suất phòng.
  - Doanh thu **tham khảo**, ghi rõ "không phải doanh thu thực vì hệ thống không thanh toán".
  - Thời gian phản hồi trung bình.
- Biểu đồ cột, nút xuất CSV.

---

## 5. Quản trị viên `/quan-tri`

### 5.1 Tổng quan ✅
- **Thẻ số liệu:** người dùng, homestay, chờ kiểm duyệt, yêu cầu đặt chỗ.
- **Biểu đồ cột:** người dùng theo vai trò, homestay theo trạng thái duyệt, yêu cầu theo trạng thái, homestay theo khu vực.
- ⬜ Chọn khoảng thời gian, top homestay, xuất CSV (đợt 2).

### 5.2 Homestay đối tác (quản lý và kiểm duyệt) ✅
- **Thêm homestay:** chọn chủ đã có tài khoản hoặc tạo đối tác mới, hệ thống cấp đường dẫn tự đặt mật khẩu.
- **Chỉnh sửa thay chủ nhà:** thông tin, tiện nghi, ảnh, loại phòng, chính sách; không phải duyệt lại.
- **Danh sách:** lọc Tất cả, Chờ duyệt, Đã duyệt, Bị từ chối, Đã ẩn.
- **Chi tiết:** ảnh, mô tả, loại phòng, tiện nghi, chủ sở hữu.
- **Thao tác:** **Duyệt**, **Từ chối** (bắt buộc lý do), **Ẩn** (lý do), **Hiện lại**. Mỗi thao tác tự gửi thông báo cho chủ nhà.

### 5.3 Người dùng ✅
- **Bảng:** tên, email, vai trò, trạng thái khoá, ngày tạo. Lọc theo vai trò, tìm kiếm.
- **Chi tiết:** homestay sở hữu, số yêu cầu, lịch sử khoá và mở khoá.
- **Thao tác:** Khoá / Mở khoá; không được tự khoá chính mình.
- ⬜ Đổi vai trò, buộc đăng xuất, xem lịch sử đăng nhập (đợt 2).

### 5.4 Yêu cầu đặt chỗ ✅
- Bảng toàn hệ thống, chỉ xem, có lọc theo trạng thái.

### 5.5 Quản lý đánh giá ✅
- **Danh sách:** homestay, khách, số sao, nội dung, trạng thái hiện hoặc ẩn.
- **Thao tác:** **Ẩn** (bắt buộc lý do), **Hiện lại**.
- API: `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:id`.

### 5.6 Báo cáo vi phạm 🔶 (đã có dữ liệu và chức năng gửi báo cáo; màn hình xử lý làm ở đợt 2)
- **Danh sách:** lọc Mới, Đang xử lý, Đã xử lý, Bác bỏ.
- **Chi tiết:** người báo cáo, nội dung bị báo cáo, lý do, mô tả.
- **Thao tác:** Ẩn nội dung, Khoá người dùng, Bác bỏ (kèm ghi chú). Báo cho người báo cáo biết kết quả.

### 5.7 Nhật ký ✅ / ⬜
- ✅ **Nhật ký kiểm duyệt:** ai duyệt hoặc từ chối, lúc nào, lý do.
- ⬜ **Nhật ký hoạt động hệ thống:** đổi mật khẩu, khoá, đổi vai trò, xoá; có lọc và xuất CSV (đợt 2).

### 5.8 Danh mục ⬜ (đợt 2)
- Khu vực, tiện nghi và nhóm tiện nghi: thêm, sửa, xoá. Không cho xoá mục đang được dùng.

### 5.10 Hoa hồng ✅
- Chọn tháng, xem hoa hồng theo homestay và theo từng phòng khách đặt, phần dự kiến, đã thu, còn phải thu; biểu đồ 6 tháng; xuất CSV.
- Đổi tỷ lệ chung (mặc định 10%), ghi nhận đã thu khi tháng kết thúc.
- Chỉ để đối chiếu, **không thanh toán trực tuyến**.

### 5.9 Sao lưu ⬜ (đợt 2)
- Tạo bản sao lưu, xem danh sách, tải về. Khôi phục làm qua lệnh `npm run db:restore`.

---

## 6. Tài khoản thử

Xem [Tài khoản thử](../huong-dan/tai-khoan-thu.md). Gồm 15 khách, 5 chủ homestay, 1 quản trị viên.
