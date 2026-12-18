# Nhiệm vụ: thanh menu trái trắng trơn + thêm tính năng phù hợp đề tài

Dự án /Users/admin/Desktop/BanStay — đồ án "hệ thống hỗ trợ tìm kiếm và kết nối khách hàng với homestay tại Hà Giang" (dữ liệu giả lập, KHÔNG thanh toán, 4 trạng thái yêu cầu: chờ xử lý/chấp nhận/từ chối/huỷ). Frontend React `frontend/` (khung dashboard ở `src/pages/management/Management.jsx`, CSS `src/styles/dashboard.css`, store `src/lib/store.js` → `apiStore.js` / `demoStore.js`). Backend Express + node:sqlite `backend/` (schema `db/schema.sql` đang `user_version=4`, idempotent; routes `src/routes/*`; `notify.js`, `audit.js`; test `backend/test/*.test.js`). Đọc code trước khi sửa, giữ phong cách code hiện có.

## 1. Thanh menu trái trắng trơn
- Bỏ hẳn hình minh hoạ núi ở đáy sidebar (`img.scenery`), nền trắng thuần, viền phải mảnh #E4EEEB, không hoạ tiết.
- Chia nhóm có nhãn nhỏ in hoa màu xám (vd Chủ: "VẬN HÀNH" Tổng quan/Yêu cầu/Lịch phòng/Homestay, "KHÁCH HÀNG" Khách hàng/Tin nhắn/Đánh giá, "BÁO CÁO" Báo cáo hoạt động, "TÀI KHOẢN" Tài khoản. Quản trị và Khách tương tự hợp lý).
- Mục đang chọn: nền xanh rất nhạt + chữ xanh đậm + vạch trái 3px #0F5A32. Badge số giữ nguyên.
- Nút thu gọn sidebar (chỉ còn icon, có tooltip/aria-label), nhớ trạng thái bằng localStorage. Cuối sidebar: thẻ nhỏ tên + vai trò người dùng. Mobile giữ hành vi hiện có.

## 2. Tính năng mới (đều phải chạy thật, có trạng thái tải/rỗng/lỗi, responsive)
A. Khách hàng
  - "Đã xem gần đây": ghi lại homestay khách mở trang chi tiết (localStorage, tối đa 12, theo từng tài khoản/khách vãng lai), mục mới `/tai-khoan/da-xem` + khối nhỏ ở Tổng quan khách. Có nút xoá lịch sử.
  - "So sánh homestay": nút "So sánh" trên thẻ homestay (trang danh sách/tìm kiếm) và trang chi tiết; chọn tối đa 3; thanh nổi dưới màn hình hiện số đã chọn; trang `/so-sanh` bảng so sánh: ảnh, khu vực, giá tham khảo từ–đến, sức chứa tối đa, số loại phòng, tiện nghi (đánh dấu ✓/—), điểm đánh giá + số đánh giá, nút "Xem chi tiết" và "Gửi yêu cầu". Lưu localStorage.
B. Chủ homestay
  - Mục "Khách hàng" `/quan-ly/khach-hang`: danh sách khách đã gửi yêu cầu tới các homestay của mình (tổng hợp từ yêu cầu): tên, SĐT (chỉ hiện nếu khách đã gửi kèm), số yêu cầu, số đã chấp nhận, lần lưu trú gần nhất/sắp tới, nút "Nhắn tin", bấm mở panel lịch sử yêu cầu của khách đó. Tìm kiếm + lọc homestay + xuất CSV.
C. Quản trị viên
  - Mục "Thông báo hệ thống" `/quan-tri/thong-bao-he-thong`: gửi thông báo tới Tất cả / Khách / Chủ homestay (tiêu đề ≤200 ký tự, liên kết tuỳ chọn là đường dẫn nội bộ bắt đầu bằng "/"), xem lịch sử đã gửi (người gửi, đối tượng, số người nhận, thời gian). Backend: bảng `announcements` (schema v5, `PRAGMA user_version=5`, cập nhật test database), `POST /admin/announcements` (tạo notification type 'system' cho từng người nhận chưa bị khoá trong 1 transaction, ghi audit 'announcement.create'), `GET /admin/announcements`. Thêm vào nhật ký hệ thống nhãn hành động mới. demoStore có hàm cùng tên.
D. Ô tìm kiếm trên header dashboard: thay vì chỉ chuyển sang trang yêu cầu, hiện dropdown kết quả nhanh khi gõ (≥2 ký tự, debounce): Yêu cầu (mã/khách/homestay), Homestay (chủ/admin), Người dùng (admin), Hội thoại (khách/chủ). Điều hướng bằng phím ↑↓ Enter Esc, có aria (combobox/listbox). Dùng dữ liệu từ API sẵn có, không bịa.

## Quy tắc
- Không thanh toán/cọc/hoa hồng. Lỗi tiếng Việt. Quyền kiểm tra ở server. SQL tham số.
- KHÔNG đọc/in/sửa bất kỳ `.env`. KHÔNG git commit/push. Không thêm dependency.
- Test: thêm `backend/test/d3.test.js` cho announcements (quyền 401/403, validate, số người nhận đúng, không gửi người bị khoá, audit). Thêm test frontend cho so sánh (giới hạn 3) và đã xem gần đây.
- Chạy và phải pass: `cd backend && npm test`; `cd frontend && npm test && npm run build && VITE_STATIC_API=1 npm run build`.
- Cập nhật `docs/api/api.md` (announcements) và `docs/kiem-thu/ma-tran-kiem-thu.md` (D3).
- Báo cáo cuối: file sửa/tạo, route mới, kết quả test.
