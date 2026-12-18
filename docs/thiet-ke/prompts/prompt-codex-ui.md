# Nhiệm vụ: đưa bản thiết kế dashboard vào web thật (frontend React) — GIAI ĐOẠN 1

Dự án: /Users/admin/Desktop/BanStay (đồ án tốt nghiệp HaGiang Stay). Frontend: React 19 + Vite 7 + React Router 7 ở `frontend/`. Backend Express 5 + node:sqlite ở `backend/` (cổng 5001).

Chủ dự án đã DUYỆT bản thiết kế tĩnh ở `docs/thiet-ke/mockups/*.html` (+ `style.css`, ảnh `../mockups/png/`). Hãy dựng giao diện thật GIỐNG các mockup đó (bố cục, màu, khoảng cách, thành phần), nối dữ liệu thật qua API.

## Đọc trước
- `docs/thiet-ke/mockups/` (tất cả html + style.css), `docs/dac-ta/chuc-nang-giao-dien.md`, `docs/api/api.md`.
- Backend routes: `backend/src/routes/*.js` (có sẵn: auth `/auth/me` PATCH, `/auth/me/avatar` PUT, `/auth/me/logins`, `/auth/password` PUT, `/auth/forgot`, `/auth/reset`; bookings POST/PATCH `/:id`/status/`/:id/review`; `/reviews/homestay/:id`, `/reviews/mine`, `/reviews/:id` PATCH, `/reviews/:id/reply` PUT; `/me/favorites` (GET, PUT/DELETE `/:homestayId`, POST `/merge`), `/me/notifications` (+`/:id/read`, `/read-all`), `/me/reports` GET/POST; admin `/admin/reviews` GET/PATCH, `/admin/stats`, `/admin/users`, lock, moderation...). Đọc code route để biết chính xác body/response.
- Frontend: `src/App.jsx`, `src/lib/store.js` (chọn apiStore hoặc demoStore khi VITE_STATIC_API=1), `src/lib/apiStore.js`, `src/lib/demoStore.js`, `src/pages/management/*`, `src/pages/Requests.jsx`, `Messages.jsx`, `Auth.jsx`, `Checkout.jsx`, `src/components/Header.jsx`, `src/styles/management.css`.

## Việc cần làm
1. Khung dashboard dùng chung (header xanh 70px có ô tìm, chuông, avatar menu; sidebar 260px có badge và minh hoạ núi SVG dưới đáy; vùng nội dung #F6F8F7) theo mockup. Tạo CSS riêng (vd `src/styles/dashboard.css`), chuyển token màu từ mockup style.css. Responsive: <900px sidebar thành ngăn kéo/tab ngang.
2. CHỦ HOMESTAY `/quan-ly/*`: tong-quan (mặc định), yeu-cau, lich-phong, homestay (danh sách + thêm/sửa với tab Thông tin/Tiện nghi/Ảnh/Loại phòng/Chính sách), tin-nhan, danh-gia, bao-cao, tai-khoan. Thay thế UI cũ trong pages/management bằng UI mới, giữ nguyên các chức năng đã chạy (chấp nhận/từ chối có lý do, kiểm tra phòng trống, sửa homestay, ảnh, loại phòng, lịch).
3. QUẢN TRỊ `/quan-tri/*`: tong-quan, kiem-duyet, nguoi-dung, yeu-cau (chỉ xem), danh-gia (ẩn/hiện có lý do), bao-cao-vi-pham, danh-muc, nhat-ky, sao-luu, tai-khoan.
4. KHÁCH `/tai-khoan/*`: tong-quan, yeu-cau (sửa yêu cầu khi pending, huỷ có lý do, viết đánh giá khi đã ở xong), tin-nhan (báo cáo tin nhắn), danh-gia, yeu-thich (yêu thích lưu server khi đăng nhập; khi đăng nhập thì merge danh sách localStorage cũ lên server), thong-bao, bao-cao, ho-so (đổi ảnh, tên, SĐT), bao-mat (đổi mật khẩu, lịch sử đăng nhập). Chuyển hướng cũ: `/yeu-cau` → `/tai-khoan/yeu-cau`, `/tin-nhan` → `/tai-khoan/tin-nhan` (chủ/qt thì về trang tin nhắn của họ).
5. Trang công khai: `/quen-mat-khau`, `/dat-lai-mat-khau?token=...` (hiện demoLink nếu backend trả về); link "Quên mật khẩu?" ở đăng nhập; trang Checkout gửi kèm SĐT + ghi chú; header công khai có chuông thông báo (dropdown 10 mục) và menu tài khoản trỏ vào khu tương ứng vai trò; chi tiết homestay hiện đánh giá thật từ `/reviews/homestay/:id` và nút "Báo cáo" (hộp thoại báo cáo dùng chung).
6. Store: thêm hàm cho mọi endpoint trên vào apiStore; demoStore phải có hàm cùng tên chạy được bằng localStorage (bản demo tĩnh VITE_STATIC_API=1 không được vỡ).
7. Chức năng CHƯA có API backend (chặn ngày, mẫu trả lời nhanh, báo cáo hoạt động chủ + CSV, từ chối hàng loạt, danh mục CRUD, đổi vai trò, buộc đăng xuất, nhật ký hoạt động hệ thống, sao lưu từ UI, báo cáo vi phạm phía admin xử lý): vẫn dựng UI theo mockup, nhưng:
   - Những gì tính được từ dữ liệu sẵn có thì tính thật ở frontend (vd thống kê báo cáo hoạt động, xuất CSV phía trình duyệt từ danh sách yêu cầu, từ chối hàng loạt = gọi tuần tự API từ chối từng cái, nhật ký kiểm duyệt từ `/admin/moderation`).
   - Những gì cần backend mới thì nút ở trạng thái disabled với tooltip/nhãn nhỏ "Sắp có" — KHÔNG giả vờ thành công, KHÔNG dữ liệu bịa. Liệt kê chúng trong báo cáo cuối.

## Quy tắc bắt buộc
- KHÔNG tiền cọc/hoa hồng/đối soát/"Tạo đơn"/thanh toán. Gọi "Yêu cầu đặt chỗ". 4 trạng thái: Chờ xử lý (vàng), Đã chấp nhận (xanh), Bị từ chối (đỏ), Đã huỷ (xám). Giá = "giá tham khảo".
- Mọi số liệu trên UI lấy từ API/dữ liệu thật, không hardcode số của mockup. Tỷ lệ phải tính đúng.
- Mỗi danh sách có trạng thái đang tải / rỗng / lỗi (nút Thử lại). Hộp thoại xác nhận cho thao tác quan trọng. Toast khi lưu. Lỗi từ API hiện đúng message tiếng Việt của backend.
- Quyền: route bảo vệ theo vai trò (đã có `Protected` trong App.jsx).
- Không sửa backend trừ khi bắt buộc để sửa lỗi; nếu sửa thì chạy `cd backend && npm test` phải pass.
- KHÔNG đọc/in/sửa `frontend/.env` hay bất kỳ `.env`. KHÔNG git commit/push. KHÔNG xoá `docs/thiet-ke/mockups`.
- Không thêm dependency mới nếu không thật cần.

## Kiểm tra trước khi xong
- `cd frontend && npm test` pass (sửa/thêm test cho store mới nếu có test liên quan), `npm run build` pass, `VITE_STATIC_API=1 npm run build` pass.
- `cd backend && npm test` pass.
- Báo cáo cuối: file đã tạo/sửa, route mới, chức năng nào chạy thật, chức năng nào "Sắp có", cách kiểm tra.
