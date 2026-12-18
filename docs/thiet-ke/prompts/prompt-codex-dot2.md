# Nhiệm vụ: ĐỢT 2 — backend cho các chức năng "Sắp có" + bật chúng trên giao diện

Dự án /Users/admin/Desktop/BanStay (đồ án tốt nghiệp HaGiang Stay). Đợt 1 đã dựng giao diện dashboard (/quan-ly/*, /quan-tri/*, /tai-khoan/*) theo `docs/thiet-ke/mockups/`; các nút chưa có backend đang disabled "Sắp có". Đợt này làm backend + nối giao diện, xoá hết nhãn "Sắp có".

Đọc trước: `backend/db/schema.sql` (đang `PRAGMA user_version=3`, chạy mỗi lần khởi động, phải idempotent), `backend/db/seed.js`, `backend/src/routes/*.js`, `backend/src/notify.js`, `backend/src/validate.js`, `backend/scripts/db.js`, `backend/test/*.test.js` (+ `test/http.js`), `docs/api/api.md`, frontend `src/lib/apiStore.js`, `src/lib/demoStore.js` và các trang dashboard. Tìm mọi chỗ "Sắp có" trong `frontend/src`.

## Backend (schema v4, `PRAGMA user_version=4`)
1. Chặn ngày phòng (chủ): bảng `room_blocks(id, room_type_id, start_date, end_date, rooms, reason[bao_tri|dung_rieng|khac], note, created_by, created_at)`. Tính vào khả dụng: cập nhật view `availability` + trigger chống overbooking/insert sao cho phòng bị chặn không được nhận (DROP/CREATE lại an toàn). Không cho chặn vượt số phòng còn trống (409 tiếng Việt). API: `GET/POST /owner/room-types/:id/blocks`, `DELETE /owner/blocks/:id`. Lịch phòng và `/owner/room-types/:id/availability` phải phản ánh ngày chặn.
2. Tạm ngừng nhận yêu cầu: `PATCH /owner/homestays/:id/paused {paused:boolean}` (ghi `details.paused`, KHÔNG đưa homestay về chờ duyệt). Trang công khai hiện "Tạm ngừng nhận yêu cầu".
3. Mẫu trả lời nhanh: bảng `quick_replies(id, owner_id, title, body ≤1000, created_at)`; `GET/POST /owner/quick-replies`, `PATCH/DELETE /owner/quick-replies/:id` (chỉ của mình).
4. Từ chối hàng loạt: `POST /owner/bookings/reject {ids:[...≤50], reason}` trong 1 transaction; chỉ yêu cầu pending của homestay mình; trả về danh sách thành công/bỏ qua; ghi history + notify khách.
5. Báo cáo hoạt động chủ: `GET /owner/stats?from&to` (tổng yêu cầu theo trạng thái, theo tháng, tỷ lệ chấp nhận = accepted/(accepted+rejected), công suất phòng = đêm-phòng accepted / tổng đêm-phòng trong kỳ, thời gian phản hồi trung bình từ history, bảng theo homestay). `GET /owner/stats.csv` và `GET /admin/stats.csv`, `GET /admin/bookings.csv` (UTF-8 BOM, tiếng Việt).
6. Danh mục (admin): CRUD `POST/PATCH/DELETE /admin/areas[/:id]`, `/admin/amenities[/:id]`; tên trùng → 409 "Tên đã tồn tại"; xoá mục đang dùng → 409 "Không thể xóa vì còn dữ liệu liên quan". Kiểm tra cấu trúc bảng khu vực thực tế trong schema/catalog trước khi làm.
7. Người dùng (admin): `PATCH /admin/users/:id/role {role}` (không tự đổi vai trò mình; luôn còn ≥1 admin hoạt động; owner còn homestay thì không hạ xuống guest → 409), `POST /admin/users/:id/logout` (xoá sessions), lịch sử đăng nhập trong `GET /admin/users/:id`.
8. Nhật ký hoạt động hệ thống: bảng `audit_log(id, actor_id, action, target_type, target_id, detail, ip, created_at)`; helper `audit(req, action, target, detail)` gọi ở: đăng nhập thành công/thất bại, đổi/đặt lại mật khẩu, khoá/mở khoá, đổi vai trò, buộc đăng xuất, kiểm duyệt, ẩn/hiện đánh giá, xử lý báo cáo, CRUD danh mục, sao lưu. `GET /admin/audit?actor&action&from&to&page` + `GET /admin/audit.csv`.
9. Báo cáo vi phạm (admin): `GET /admin/reports?status`, `GET /admin/reports/:id` (kèm nội dung bị báo cáo + báo cáo trùng), `PATCH /admin/reports/:id {status: processing|resolved|dismissed, action?: hide|lock|none, resolution}` — action hide ẩn homestay/đánh giá (tin nhắn: đánh dấu ẩn, thêm cột `hidden` nếu cần), lock khoá chủ nội dung; resolution bắt buộc khi resolved/dismissed; notify người báo cáo; audit.
10. Sao lưu (admin): `GET /admin/backups` (liệt kê tệp trong thư mục backup mà `scripts/db.js backup` dùng), `POST /admin/backups` (tạo bằng cùng cơ chế), `GET /admin/backups/:name` tải về — chống path traversal (chỉ tên khớp regex an toàn). Không có API khôi phục.
11. Phân trang phía server cho các danh sách lớn admin (bookings, users, audit, reviews, reports): `?page&limit` (mặc định 20, tối đa 100), trả `{data, total, page, limit}`; giữ tương thích nếu frontend đang dùng dạng cũ (cập nhật frontend cho khớp).
12. Seed: thêm vài room_blocks, quick_replies, audit_log mẫu ghi rõ giả lập; giữ các số đếm đề cương (≥60 yêu cầu, ≥10 mỗi trạng thái...). Cập nhật test số đếm nếu đổi.
13. Test: file mới `backend/test/d2.test.js` phủ từng mục 1–11 (quyền 401/403, lỗi 409/400, trường hợp đúng). Toàn bộ `npm test` pass.

## Frontend
- Thêm hàm apiStore + demoStore (localStorage, cùng tên) cho mọi API trên. Bản tĩnh VITE_STATIC_API=1 vẫn chạy.
- Nối các nút đang "Sắp có", xoá nhãn đó. Thống kê/CSV dùng API server (bỏ tính tạm ở frontend nếu đã có). Lịch phòng tô ngày chặn sọc xám; hộp thoại chặn ngày/bỏ chặn. Tin nhắn chủ có "Mẫu trả lời nhanh" (chọn để chèn, quản lý mẫu). Admin: danh mục, đổi vai trò, buộc đăng xuất, nhật ký 2 tab, sao lưu, xử lý báo cáo vi phạm.

## Tài liệu
- Cập nhật `docs/api/api.md` (tất cả endpoint D1 + D2), `docs/kiem-thu/ma-tran-kiem-thu.md` (thêm test case), `docs/kiem-thu/thong-ke-du-lieu.md` (số đếm seed mới), `backend/README.md` nếu có lệnh mới.

## Quy tắc
- KHÔNG thanh toán/cọc/hoa hồng. 4 trạng thái giữ nguyên. Lỗi tiếng Việt.
- Mọi kiểm tra quyền ở server. SQL dùng tham số. Không lộ dữ liệu người khác.
- KHÔNG đọc/in/sửa `.env`. KHÔNG git commit/push. KHÔNG thêm dependency nếu không cần.
- Kiểm tra trước khi xong: `cd backend && npm test`, `npm run db:reset` chạy được; `cd frontend && npm test && npm run build && VITE_STATIC_API=1 npm run build` đều pass.
- Báo cáo cuối: endpoint mới, bảng mới, file sửa, kết quả test, việc còn lại (nếu có).
