# Ma trận kiểm thử backend BanStay

Ngày chạy 18/12/2026, Node.js v26.5.0, SQLite 3.53.3, macOS arm64. Chạy `npm test` trong `backend/`. Kết quả toàn bộ backend **62/62 ca đạt**, không bỏ qua ca nào.

Các ca TC nằm trong [api.test.js](../../backend/test/api.test.js) và [database.test.js](../../backend/test/database.test.js). Mỗi lần chạy tạo DB riêng từ lược đồ và seed. Các ca API dùng `node:test` và `fetch` qua máy chủ Express. [Bộ chạy HTTP](../../backend/test/http.js) ưu tiên cổng ngẫu nhiên trên `127.0.0.1`. Máy chạy lần này từ chối mở cổng với `EPERM`, nên các yêu cầu đi qua bộ phân tích HTTP của Node bằng luồng trong bộ nhớ. Chưa đo được kết nối TCP thực trong môi trường này.

Trong bảng, các số nhà, loại phòng, hội thoại và yêu cầu là ID trong DB thử. Mã HTTP ghi ở cột kết quả là mã do API trả về.

| Mã ca | Mô tả | Đầu vào hoặc thao tác | Kết quả mong đợi | Kết quả thực tế |
|---|---|---|---|---|
| TC01 | Toàn vẹn seed | Đọc thống kê, kiểm tra khóa ngoại, số phòng và người gửi | Đủ dữ liệu, đúng quan hệ, không âm phòng | Đạt. 21 người, 13 nhà, 26 loại phòng, 60 yêu cầu, 15 hội thoại, 60 tin. Không có lỗi khóa ngoại hay người gửi sai. |
| TC02 | Tìm không có kết quả | `minPrice=99999999` | 200, danh sách rỗng | Đạt. Nhận `[]`. |
| TC03 | Ngày lưu trú sai | 30/02/2030, thiếu ngày trả, hai ngày bằng nhau, trả trước nhận | Từ chối cả tìm kiếm và tạo yêu cầu sai | Đạt. Cả bốn trường hợp trả 400. |
| TC04 | Vượt sức chứa hoặc số lượng | Loại 2 có 1 phòng cho 4 khách. Gửi 5 khách, 2 phòng hoặc 0 khách. Thử chèn 6 khách bằng SQL. | 400, DB cũng chặn vượt sức chứa | Đạt. Ba lỗi 400, trigger báo `invalid_booking`. |
| TC05 | Hai yêu cầu giao ngày và biên ngày trả | Loại 2, nhận 01–04/01/2030, thử nhận 03–06/01 và 04–05/01 | Từ chối khoảng giao, cho nhận đúng ngày khách trước trả. Lịch sử không đổi khi lỗi. | Đạt. 200, 409, 200. Trigger chặn ghi trực tiếp. Yêu cầu lỗi còn một mốc lịch sử. |
| TC06 | Xác nhận đồng thời phòng cuối | Hai worker cùng nhận hai yêu cầu loại 2, 01–03/02/2030 | Chỉ một yêu cầu được nhận | Đạt. Một 200, một 409, DB có đúng một bản ghi accepted trong kỳ thử. |
| TC06b | Hai khách gửi đồng thời cho phòng cuối | Hai worker gửi POST tới cùng loại phòng và cùng kỳ ở nhà bật xác nhận tức thì | Chỉ nhận một khách | Đạt. Một 201 với `accepted`, một 409, DB chỉ có một yêu cầu trong kỳ ở loại phòng đó. |
| TC07 | Sai quyền quản lý | Khách sửa nhà, thiếu phiên, chủ 2 sửa phòng nhà 1, khách xem thống kê | Chặn truy cập | Đạt. Lần lượt 403, 401, 403, 403. |
| TC08 | Sai chủ duyệt yêu cầu | Chủ 1 nhận yêu cầu thuộc chủ 2. Chủ 2 từ chối, khách thử hủy. | Chỉ đúng chủ được xử lý, không hủy yêu cầu đã từ chối | Đạt. 403, 200, 409. |
| TC09 | Hội thoại riêng tư | Khách khác và admin đọc, chủ khác gửi, thành viên gửi, gửi tin trắng, mở lại hội thoại | Chỉ thành viên đọc/gửi, không trùng hội thoại | Đạt. Người ngoài nhận 403, thành viên gửi 201, tin trắng 400, mở lại trả đúng ID. |
| TC10 | Đăng nhập sai và tự cấp quyền | Sai mật khẩu, đăng ký vai trò admin | Từ chối cả hai | Đạt. 401 và 400. |
| TC11 | Bảo vệ mật khẩu | Kiểm tra hash trong DB và danh sách người dùng của admin | scrypt với salt riêng, không trả hash | Đạt. 21 salt khác nhau, tất cả hash đúng dạng, API không có trường mật khẩu. |
| TC12 | Upload không hợp lệ | TXT, nội dung giả JPEG, PNG lớn hơn 5 MiB một byte | 400, không đổi trạng thái nhà | Đạt. Cả ba trả 400, nhà vẫn approved. |
| TC13 | Hủy và giải phóng phòng | Khách khác hủy, khách đúng hủy accepted, tạo lại cùng kỳ và hủy pending | Chặn người khác, ghi lịch sử, trả phòng, không nhận lại sau hủy | Đạt. Sai khách 403, lịch sử pending → accepted → cancelled có đúng chủ, đặt lại 201, nhận sau hủy 409. |
| TC14 | Admin ẩn nhà | Đổi nhà 1 thành hidden rồi tìm, xem chi tiết và đặt | Nhà biến mất, không thể đặt | Đạt. Danh sách loại nhà 1, chi tiết và tạo yêu cầu trả 404. |
| TC15 | Quyền xem liên hệ | Xem nhà 3 qua danh sách và chi tiết trước khi nhận, sau khi nhận, sau hủy, với chủ và admin | Chỉ đúng chủ, admin và khách đã được nhận thấy liên hệ | Đạt. Hai trường hotline và email xuất hiện đúng quyền và bị gỡ sau hủy. |
| TC16 | Quản lý nội dung nhà | Tạo nhà, thêm/sửa phòng, thay tiện nghi, tải PNG, duyệt, sửa nhà rồi xóa dữ liệu | Kiểm tra chủ, hoàn tác khi lỗi, duyệt lại và dọn tệp | Đạt. Sai chủ 403, tiện nghi sai không làm mất dữ liệu, ảnh đọc đúng byte, sửa về pending, xóa thành công. |
| TC17 | Vòng đời tài khoản | Đăng ký hai lần, khóa, mở, đăng nhập và đăng xuất | Trùng email 409, thu hồi phiên, có thể đăng nhập lại sau mở khóa | Đạt. Đăng ký 201, trùng 409, phiên cũ 401, đăng nhập khi khóa 403, đăng xuất làm phiên mất hiệu lực. |
| TC18 | Bảo toàn yêu cầu | Giảm sức chứa loại 2, xóa loại phòng hoặc nhà đã có liên kết | Từ chối, giữ nguyên nhà | Đạt. Ba thao tác trả 409, nhà vẫn approved. |
| TC19 | API đọc và lọc kết hợp | Đọc các danh mục, lọc Đồng Văn, 100–200 nghìn, 4 khách, nước nóng. Thử query lặp và limit âm. | Giữ cấu trúc đọc, chỉ trả loại phòng phù hợp, từ chối tham số sai | Đạt. Các danh mục có dữ liệu, nhà 1 có đúng một loại phù hợp, hai lỗi 400. |
| TC20 | Công suất theo từng đêm | Loại 1 có 2 phòng. Nhận 01–02, 02–03 và 01–03/01/2031, sau đó đặt thêm. | Không cộng dồn sai hai lượt nối tiếp, từ chối lượt vượt giới hạn | Đạt. Ba lượt được nhận, lượt thêm trả 409. |
| TC21 | Nhiều phòng cùng loại | Nhận 2 phòng cho 4 khách, giảm số lượng xuống 1, tìm lại trước và sau hủy | Chặn giảm số lượng, trả đủ phòng sau hủy | Đạt. Sửa trả 409, nhà bị loại khi hết phòng, sau hủy có 2 phòng. |
| TC22 | Giả mạo chủ thể | Gửi thêm ownerId, guestId, senderId, status ban đầu. Admin tự khóa. | Không dùng ID hoặc trạng thái do người gửi áp đặt | Đạt. Bốn lỗi 400, tự khóa 403. |
| TC23 | Từ chối và kiểm duyệt lại | Admin từ chối rồi duyệt nhà 1, chủ đổi giá, admin duyệt lại | Chỉ hiển thị sau duyệt | Đạt. Khi rejected và pending trả 404, sau duyệt hiển thị 110.000 đồng. |
| TC24 | Liên hệ khi nhà bị ẩn | Thử nhận lúc ẩn, nhận sau duyệt, ẩn lần nữa, xem chi tiết yêu cầu rồi hủy | Chặn nhận khi ẩn, giữ liên hệ cho khách đã được nhận, gỡ sau hủy | Đạt. Nhận khi ẩn 409, người ngoài 403, đúng khách thấy contact và mất quyền sau hủy. |
| TC25 | Thay ảnh | Chủ khác thay/xóa, chủ đúng gửi sai MIME rồi thay ảnh hợp lệ và xóa | Bảo toàn ảnh khi lỗi, giữ ID, dọn tệp cũ | Đạt. 403, 403, 400. Ảnh mới cùng ID, đường dẫn khác, URL cũ trả 404, nhà về pending. |
| TC26 | Kiểm tra đầu vào | Sai sort, điểm, khoảng giá, số phòng, trang, ID, trạng thái, slug trắng, kiểu số, JSON lỗi và token sai | Phân biệt mã lỗi | Đạt. Dữ liệu sai 400, ID hợp lệ nhưng không tồn tại 404, token sai 401. |
| TC27 | Vòng đời tệp SQLite | Init hai lần, seed hai lần, stats, sửa dữ liệu, backup, reset, restore, thử tệp hỏng và DB thiếu bảng | Không nhân đôi dữ liệu, có bản sao trước thay thế, phục hồi đúng và bỏ phiên cũ, từ chối bản lỗi | Đạt. Có 9 tiện nghi sau init, lần seed thứ hai bị chặn, dữ liệu phục hồi đúng, 0 phiên, integrity_check trả ok, hai tệp lỗi không thay DB. |
| TC28 | Quản lý tiện nghi theo nhà | Chủ khác sửa, gửi mã trùng, thêm một mã, gỡ hết, khôi phục danh sách | Chỉ chủ được đổi, mỗi lần đổi chờ duyệt, danh mục chung giữ nguyên | Đạt. 403, 400, cập nhật thành công, danh sách rỗng khi gỡ hết, danh mục không đổi. |

## Kiểm thử chức năng mở rộng (D1, D2, D3)

Chạy bằng `npm test` trong `backend/` (tệp `test/d1.test.js`, `test/d2.test.js` và [d3.test.js](../../backend/test/d3.test.js)).

| Mã | Chức năng | Thao tác | Kỳ vọng | Kết quả |
|---|---|---|---|---|
| D1-01 | Hồ sơ cá nhân | Sửa tên, SĐT có dấu cách; SĐT sai; gửi trường role | Chuẩn hoá SĐT, chặn trường lạ | Đạt. SĐT lưu 0912345678, SĐT sai và role trả 400. |
| D1-02 | Đổi mật khẩu | Sai mật khẩu cũ, mật khẩu yếu, đổi đúng | Đăng xuất thiết bị khác | Đạt. 400, 400, đổi xong phiên cũ trả 401. |
| D1-03 | Quên mật khẩu | Gửi email có/không tồn tại, dùng link 2 lần, link hết hạn | Cùng thông báo, link dùng một lần | Đạt. Thông báo giống nhau, lần 2 và hết hạn bị từ chối. |
| D1-04 | Chống dò mật khẩu | Đăng nhập sai 5 lần | Khoá tạm 15 phút, ghi lịch sử | Đạt. Lần 6 trả 429, lịch sử có thất bại. |
| D1-05 | Sửa yêu cầu | Gửi kèm SĐT/ghi chú, sửa khi chờ, sửa sau khi chấp nhận, gửi trùng ngày | Chỉ sửa khi chờ, chặn trùng | Đạt. Sửa khi chờ 200, sau chấp nhận 409, trùng 409. |
| D1-06 | Đánh giá | Đánh giá trước/sau kỳ ở, đánh giá 2 lần, chủ phản hồi, admin ẩn | Một lần sau kỳ ở, ẩn khỏi trang công khai | Đạt. 403, 201, 409; phản hồi hiện; đánh giá ẩn không còn công khai. |
| D1-07 | Thông báo | Đọc thông báo của người khác, đánh dấu đã đọc | Chỉ chủ thông báo thao tác được | Đạt. Người khác 404, unread giảm. |
| D1-08 | Yêu thích | Thêm, bỏ, gộp danh sách từ trình duyệt | Lưu trên máy chủ, không trùng | Đạt. |
| D1-09 | Báo cáo vi phạm | Báo cáo trùng, báo cáo tin của chính mình, tin của hội thoại khác | Chống trùng, chỉ thành viên hội thoại | Đạt. 400, 404, 404. |
| D1-10 | Giới hạn gửi tin | Gửi 11 tin trong 1 phút | Chặn spam | Đạt. Tin thứ 11 trả 429. |
| D2-01 | Chặn ngày phòng | Chủ khác chặn, chặn quá số phòng, chặn chồng ngày đã kín, khách đặt ngày bị chặn, bỏ chặn | Ngày chặn tính như đã có khách | Đạt. 403, 400, 409; khách đặt 409; bỏ chặn xong đặt được 201. |
| D2-02 | Tạm ngừng nhận yêu cầu | Bật tạm ngừng, sửa chính sách, khách gửi yêu cầu, giờ sai, chủ khác | Không về chờ duyệt, chặn yêu cầu mới | Đạt. Vẫn approved; khách 409; giờ sai 400; chủ khác 403. |
| D2-03 | Mẫu trả lời nhanh | Thêm, sửa, chủ khác sửa, khách xem | Chỉ của chủ đã tạo | Đạt. Chủ khác 404, khách 403. |
| D2-04 | Đổi vai trò, buộc đăng xuất | Tự đổi vai trò, hạ chủ còn nhà, vai trò lạ, buộc khách đăng xuất | Giữ ràng buộc, thu hồi phiên | Đạt. 403, 409, 400; phiên khách trả 401. |
| D2-05 | Nhật ký hoạt động | Đăng nhập đúng/sai, khoá tài khoản, lọc theo hành động, limit sai | Ghi đủ, lọc được, chỉ admin | Đạt. Có auth.login_failed, user.lock; limit 999 trả 400; chủ nhà 403. |
| D2-06 | Xử lý báo cáo | Ẩn không ghi kết quả, bác bỏ kèm ẩn, ẩn đánh giá, xử lý lại | Bắt buộc kết quả, báo người gửi | Đạt. 400, 400, đánh giá bị ẩn, xử lý lại 400, người gửi có thông báo. |
| D2-07 | Ẩn tin nhắn vi phạm | Khách báo cáo tin, admin ẩn | Hai bên không thấy nội dung gốc | Đạt. Tin trả hidden=1 và câu thông báo đã ẩn. |
| D2-08 | Danh mục tiện nghi | Thêm, trùng tên (khác hoa thường), nhóm sai, sửa, xoá mục đang dùng | Tên duy nhất, không xoá khi đang dùng | Đạt. 201, 409, 400, 200, 409. |
| D2-09 | Sao lưu | Tạo, liệt kê, tải về, tên tệp có ../, chủ nhà, chưa đăng nhập | Tệp đúng dung lượng, chặn truy cập trái phép | Đạt. Tải đủ byte; 400, 403, 401. |
| D2-10 | Thống kê báo cáo | Đọc /admin/stats | Có số báo cáo theo trạng thái | Đạt. |
| D2-11 | Quyền và cài đặt xác nhận tức thì | Chủ khác sửa, gửi chuỗi, chủ đúng bật rồi tạm ngừng | Chỉ nhận boolean và đúng chủ, không duyệt lại, tạm ngừng chặn đặt | Đạt. 403, 400, vẫn `approved`. Danh sách và chi tiết có cờ mới, tạm ngừng bị loại khỏi bộ lọc và trả 409 khi đặt. |
| D2-12 | Xác nhận tức thì khi đủ phòng | Tạo yêu cầu, đọc lịch sử và thông báo, chủ thử nhận lần nữa | Mở liên hệ và báo hai bên đúng một lần | Đạt. 201, `pending → accepted`, ghi “Tự động xác nhận”, có email và hotline. Duyệt lần nữa trả 409. |
| D2-13 | Hết phòng giữa kỳ | Đặt bao trùm kỳ đã kín, sau đó đặt từ ngày khách trước trả | Không tạo yêu cầu khi thiếu phòng, cho phép nối kỳ | Đạt. 409 và số bản ghi không đổi, nối kỳ trả 201 với `accepted`. |
| D2-14 | Tắt rồi bật lại | Tắt trước khi gửi, bật lại sau khi gửi | Yêu cầu cũ vẫn chờ | Đạt. `pending`, một mốc lịch sử, không có liên hệ. |
| D3-01 | Quyền thông báo | GET và POST khi chưa đăng nhập, đăng nhập khách hoặc chủ | Chỉ admin được đọc và gửi | Đạt. Trả 401 hoặc 403, lịch sử rỗng. |
| D3-02 | Kiểm tra đầu vào | Tiêu đề trống, sai kiểu, 201 ký tự, sai đối tượng, giả người gửi, đường dẫn ngoài | Từ chối toàn bộ | Đạt. Trả 400, không thêm lịch sử. |
| D3-03 | Gửi và lưu lịch sử | Khoá một khách, gửi tiêu đề 200 ký tự cho từng nhóm all, guest, owner | Đúng từng người nhận, có thời gian, người gửi và nhật ký | Đạt. ID người nhận khớp tài khoản chưa khoá, số lượng và liên kết đúng, có announcement.create. |
| D3-04 | Tính nguyên tử | Giả lập lỗi ghi audit khi gửi | Hoàn tác mọi bản ghi của lượt gửi | Đạt. Không có thông báo hoặc lịch sử thừa. |
| D3-05 | Nhắn tin từ yêu cầu | Khách, chủ khác và đúng chủ mở hội thoại hai lần | Đúng quyền, đúng khách và nhà, không tạo trùng | Đạt. 403, 404, đúng chủ nhận cùng ID. |
| TC27 (v5) | Nâng lược đồ | Khôi phục bản sao v1 và v4, chạy lại khởi tạo | Giữ dữ liệu cũ và tạo bảng announcements | Đạt. user_version bằng 5, kiểm tra toàn vẹn thành công. |

Sau `npm run db:reset` và `npm run db:stats` trên SQLite tạm, seed có 13 homestay, trong đó 3 nhà bật xác nhận tức thì. Có 27 yêu cầu đã chấp nhận, 15 chờ xử lý, 15 bị từ chối và 15 đã huỷ.

## Kiểm thử giao diện

Chạy `npm test` trong `frontend/` ngày 18/12/2026, toàn bộ **55/55 ca đạt**. Cả `npm run build` và `VITE_STATIC_API=1 npm run build` đều thành công. Xem [kiểm thử danh sách](../../frontend/tests/stayLists.test.js) và [kiểm thử React với jsdom](../../frontend/tests/management.test.js).

| Chức năng | Thao tác | Kết quả thực tế |
|---|---|---|
| Phản hồi [apiStore](../../frontend/tests/apiStore.test.js) | Tìm nhà bật cờ, xem chi tiết và mô phỏng POST thành công | Đạt. Giữ bộ lọc, trạng thái thực tế, cả hai mốc lịch sử và liên hệ trong phản hồi 201. |
| Xác nhận tức thì trong [demoStore](../../frontend/tests/booking.test.js) | Thử sai chủ, sai kiểu, bật và tắt, chặn một phần phòng giữa kỳ rồi huỷ | Đạt. Lọc đúng nhà, trả đúng trạng thái, ghi lịch sử, báo hai bên, chỉ mở liên hệ khi đã nhận, thiếu phòng trả 409 và huỷ giải phóng phòng. |
| Luồng React | Bật công tắc, chuyển tab rồi quay lại, lọc danh sách, xem chi tiết và gửi yêu cầu | Đạt. Nhãn đúng trên thẻ và chi tiết, hiển thị xác nhận thành công, liên hệ và ghi chú lịch sử. Không có nút sửa. |
| So sánh | Chọn bốn nhà, tải lại, bỏ một nhà và bấm gửi yêu cầu | Đạt. Giữ tối đa ba nhà, mở đúng luồng đăng nhập để gửi yêu cầu. |
| Đã xem | Xem 14 nhà, xem lại một nhà, đổi tài khoản và xoá lịch sử | Đạt. Giữ 12 nhà gần nhất, không trùng, tách khách vãng lai và từng tài khoản. |
| Chủ nhà và tìm kiếm | Mở lịch sử khách, nhắn tin, thu gọn menu, tải lại, gõ và dùng ↑ ↓ Esc Enter | Đạt. Đúng hội thoại và yêu cầu, giữ trạng thái menu. |
| Lọc khách và xuất CSV | Một khách gửi tới hai nhà, chỉ kèm số ở nhà thứ hai. Lọc nhà thứ nhất rồi tải CSV | Đạt. Tổng số yêu cầu và số chấp nhận thay đổi đúng, CSV không chứa tên nhà và số điện thoại ngoài bộ lọc. |
| Thông báo demo | Nhập liên kết ngoài, gửi cho khách sau khi khoá một tài khoản, đọc nhật ký | Đạt. Chặn liên kết ngoài, đúng hai người nhận và có nhật ký. |

## Cách kiểm tra tranh chấp

TC06 và TC06b dùng [hai worker](../../backend/test/accept-worker.js), mỗi worker mở một kết nối SQLite và một ứng dụng Express riêng. Cả hai báo sẵn sàng rồi chờ cùng một tín hiệu `Atomics.notify` để gửi hai yêu cầu PATCH ở TC06 hoặc hai yêu cầu POST ở TC06b. Sau khi nhận phản hồi, ca kiểm thử truy vấn lại tệp SQLite từ kết nối chính. Cách này kiểm tra cả phản hồi HTTP và trạng thái đã ghi bền vững.

Xem [kết quả đo thời gian tìm kiếm](thong-ke-du-lieu.md).
