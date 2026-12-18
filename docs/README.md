# Tài liệu BanStay

Bắt đầu với [hướng dẫn chạy dự án](../README.md#chạy-trên-máy-cá-nhân). Để thử một lượt đặt phòng, dùng tài khoản khách gửi yêu cầu rồi chuyển sang tài khoản chủ homestay để xử lý.

## Chức năng, tích hợp và chạy thử

| Tài liệu | Nội dung |
| --- | --- |
| [Đặc tả chức năng và giao diện](dac-ta/chuc-nang-giao-dien.md) | Màn hình, thao tác và quyền hạn theo từng vai trò. |
| [REST API](api/api.md) | Phương thức, đường dẫn, xác thực, tham số và phản hồi của máy chủ. |
| [Tài khoản thử](huong-dan/tai-khoan-thu.md) | Tài khoản do lệnh seed tạo và kịch bản thử giữa khách với chủ nhà. |
| [Backend](../backend/README.md) | Cấu hình máy chủ, khởi tạo SQLite, sao lưu và phục hồi. |
| [Frontend](../frontend/README.md) | Các trang, cách chọn nguồn dữ liệu và tài khoản riêng của bản tĩnh. |

## Kiểm thử

- [Ma trận kiểm thử](kiem-thu/ma-tran-kiem-thu.md) liệt kê điều kiện, thao tác, kết quả và mã kiểm thử tương ứng.
- [Thống kê dữ liệu](kiem-thu/thong-ke-du-lieu.md) ghi số bản ghi sau khi seed và cách đo thời gian tìm kiếm.

## Thiết kế

Mở [mục lục mockup](thiet-ke/mockups/index.html) bằng trình duyệt sau khi tải kho mã. Giữ nguyên vị trí của `frontend/public/` để tải ảnh và phông chữ. Chạy `npm ci` trong `frontend/` để các mẫu trang chủ tải được phông Be Vietnam Pro. Các mẫu quản lý dùng Google Fonts khi có kết nối mạng. Các trang HTML minh họa bố cục bằng dữ liệu mẫu.

| Thư mục | Nội dung |
| --- | --- |
| [Ảnh thiết kế](thiet-ke/anh/) | Bản phác thảo trang chủ, tìm chỗ ở, điểm đến, trải nghiệm và góp ý về bố cục. |
| [Mockup HTML](thiet-ke/mockups/) | Các nhóm `khach-*`, `chu-*`, `qt-*` dùng `style.css`. Bốn mẫu `landing-*` cho máy tính và điện thoại dùng `landing.css` hoặc `landing-san.css`. |
| [Ảnh mockup](thiet-ke/mockups/png/) | Bản PNG cùng tên với từng màn hình HTML để đối chiếu nhanh. |
| [Ảnh chụp ứng dụng](thiet-ke/anh-chup/) | Trang chủ trước khi thiết kế lại, bộ lọc, bản đồ và gợi ý homestay gần điểm đến. |

### Prompt thiết kế

Các tệp dưới đây lưu yêu cầu tại từng giai đoạn phát triển. Một số mô tả phản ánh giao diện ở thời điểm thiết kế.

- [Tạo giao diện](thiet-ke/prompts/prompt-tao-giao-dien.md) mô tả phong cách và nội dung từng màn hình.
- [Mockup quản lý](thiet-ke/prompts/prompt-codex.md) liệt kê yêu cầu cho 25 trang theo vai trò.
- [Triển khai giao diện](thiet-ke/prompts/prompt-codex-ui.md) hướng dẫn chuyển mockup thành các trang React.
- [Đợt 2](thiet-ke/prompts/prompt-codex-dot2.md) mô tả cách kết nối chức năng quản lý với API.
- [Đợt 3](thiet-ke/prompts/prompt-codex-d3.md) bổ sung điều hướng, so sánh, khách hàng và thông báo hệ thống.
- [Trang chủ lần đầu](thiet-ke/prompts/prompt-codex-landing.md) mô tả bố cục trên máy tính và điện thoại.
- [Trang chủ dạng sàn](thiet-ke/prompts/prompt-codex-landing-v2.md) đề xuất cách tổ chức danh mục và lưới homestay.
