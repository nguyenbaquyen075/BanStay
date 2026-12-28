# REST API BanStay

Máy chủ mặc định là `http://localhost:5001`. Mọi đường dẫn trong các bảng dưới đây có tiền tố `/api`. Riêng tệp ảnh tải lên dùng trực tiếp `/uploads/<tên-tệp>` trên máy chủ. Xem [tài khoản giả lập](../huong-dan/tai-khoan-thu.md).

## Quy ước

- Gửi JSON UTF-8 với `Content-Type: application/json`, tối đa 64 KiB, trừ hai thao tác tải ảnh. Chỉ gửi các trường được liệt kê. Trường có dấu `?` là tùy chọn. Các thao tác đọc, xóa và đăng xuất không cần body.
- Sau đăng nhập hoặc đăng ký, gửi `Authorization: Bearer <token>`. Token là 64 ký tự hex, có hạn 7 ngày. Nếu đã gửi token, máy chủ kiểm tra cả trên API công khai, trừ health. Quyền và ID người thao tác lấy từ phiên.
- Mặc định thành công trả HTTP 200 với `{"data": ...}`. Các bảng mô tả nội dung của `data` và ghi riêng trường hợp 201. Phân trang nằm cạnh `data`. Thời gian `createdAt` và `changedAt` dùng UTC dạng `YYYY-MM-DD HH:mm:ss`. Ngày lưu trú dùng `YYYY-MM-DD`. ID là số nguyên dương. Cờ `isDemo` và `locked` trả về 0 hoặc 1.
- Lỗi trả `{"message":"Không còn đủ phòng trong thời gian này."}` hoặc thông báo tiếng Việt tương ứng. Truy vấn lặp tham số hoặc có giá trị dài quá 500 ký tự trả 400.

| HTTP | Ý nghĩa |
|---|---|
| 400 | Thiếu trường, sai kiểu, ngày/giá/sức chứa không hợp lệ, ảnh sai định dạng hoặc quá lớn |
| 401 | Thiếu phiên, token sai hoặc hết hạn, sai email hay mật khẩu |
| 403 | Sai vai trò, sai chủ sở hữu, không thuộc hội thoại hoặc đăng nhập vào tài khoản bị khóa |
| 404 | Không tồn tại, hoặc homestay chưa được công bố khi dùng API công khai |
| 409 | Trùng dữ liệu, hết phòng, chuyển trạng thái sai, xung đột khi sửa hoặc xóa dữ liệu có liên kết |
| 429 | Vượt giới hạn tốc độ (đăng nhập, đăng ký, quên và đặt lại mật khẩu, gửi tin nhắn) |
| 500 | Lỗi nội bộ, không trả chi tiết SQLite hay stack trace |

Mọi phản hồi có `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`. Khi `NODE_ENV=production` thêm `Strict-Transport-Security`. Sau reverse proxy phải đặt `TRUST_PROXY` để giới hạn theo IP nhận đúng địa chỉ khách.

### Phân trang

Các danh sách ghi “phân trang” nhận `page` (1–10.000, mặc định 1) và `limit` (1–200, mặc định 50), giá trị sai trả 400. Phản hồi là `{data,total,page,limit}`, `total` là số dòng khớp bộ lọc trên mọi trang. Trang vượt quá trả `data` rỗng. Một số danh sách thêm trường như `counts` (tính trên toàn phạm vi, không theo bộ lọc).

## Xác thực

| Phương thức và đường dẫn | Body | Quyền | Kết quả |
|---|---|---|---|
| `GET /health` | — | Công khai | Trả trực tiếp `{"status":"ok"}` |
| `POST /auth/register` | `{name,email,password,role?}` | Công khai | 201, phiên mới. Vai trò mặc định `guest`, được chọn `owner`, không được tự cấp `admin` |
| `POST /auth/login` | `{email,password}` | Công khai | Phiên mới |
| `GET /auth/me` | — | Đã đăng nhập | Người dùng hiện tại, có `createdAt` là ngày tạo tài khoản |
| `POST /auth/logout` | — | Đã đăng nhập | `{success:true}`, phiên hiện tại bị thu hồi |

Phiên có `{token,expiresAt,user}`. `expiresAt` tính bằng mili giây từ Unix epoch. Người dùng có `{id,name,email,role,isDemo,locked,phone,avatar}` (`phone`, `avatar` là `null` khi chưa đặt). Mật khẩu và bản băm không có trong phản hồi. Khi đăng ký, tên dài 1–100 ký tự, email hợp lệ tối đa 254 ký tự, mật khẩu dài 8–128 ký tự và còn ít nhất 8 ký tự sau khi loại khoảng trắng ở hai đầu.

### Giới hạn đăng nhập và tài khoản

- Trong 15 phút: sai 5 lần cho một cặp email và IP, 20 lần sai từ một IP (mọi email), hoặc 30 lần sai cho một email (mọi IP, trừ IP từng đăng nhập đúng email đó) đều trả 429. IPv6 được đếm theo dải `/64`.
- Theo IP, mỗi 15 phút: `/auth/register` 10 lần, `/auth/forgot` 5 lần, `/auth/reset` 10 lần. Vượt trả 429. `/auth/forgot` cho cùng một email quá 3 lần vẫn trả 200 nhưng không cấp link mới.
- Đăng ký email đã tồn tại trả 409. Đúng mật khẩu của tài khoản bị khóa trả 403 và không tính là đăng nhập thành công.
- `/auth/forgot` chỉ trả `demoLink` khi đặt rõ `DEMO_RESET_LINK=1` và không ở production. Link không được ghi ra log.
- Mật khẩu băm bằng scrypt với `N=2^SCRYPT_LOG_N` (mặc định 2^15). Khi đăng nhập, bản băm có `N` khác cấu hình, cao hơn hay thấp hơn, đều được băm lại.

## Tìm kiếm và dữ liệu công khai

Các đường dẫn dưới đây dùng `GET`, không yêu cầu phiên. Chỉ homestay có trạng thái `approved` và chủ nhà không bị khóa được công bố. Homestay đang tạm ngừng (`paused`) không xuất hiện trong kết quả tìm kiếm, gợi ý và số đếm của `/areas`, nhưng trang chi tiết vẫn mở được với `paused: true`.

| Đường dẫn | Query hoặc tham số đường dẫn | Kết quả |
|---|---|---|
| `/homestays` | Các bộ lọc bên dưới | Mảng homestay có loại phòng phù hợp và `pagination: {page,limit,total}` |
| `/homestays/:slug` | Slug, ví dụ `nha-co-chu-than` | Một homestay cùng toàn bộ loại phòng |
| `/homestays/:slug/availability` | Query `checkIn,checkOut` bắt buộc | `[{id,available}]`, số phòng trống tối thiểu trong kỳ của từng loại phòng. Ngày sai trả 400, nhà không công khai trả 404 |
| `/areas` | — | Mảng `{id,name,count}`, id là mã chữ, count đếm nhà đã duyệt |
| `/amenities` | — | Danh mục `[{id,name,category}]` |
| `/destinations` | `q,area,type,category,sort,page,limit`. Mã area và type có thể cách nhau bằng dấu phẩy. Sort nhận `featured` (mặc định), `nearest` hoặc `name` | Mảng điểm đến và `meta` có thêm `areas` |
| `/destinations/:slug` | Slug | Điểm đến gồm tên, khu vực, loại, tóm tắt, mô tả, thời điểm, lưu ý, tọa độ và ảnh |
| `/experiences` | `q,category,featured,page,limit` | Mảng trải nghiệm và `meta` |
| `/experiences/:slug` | Slug | Trải nghiệm gồm tên, loại, địa điểm, mô tả, thời điểm, lưu ý, tọa độ và ảnh |
| `/tours` | `q,featured,page,limit` | Mảng tour và `meta` |
| `/tours/:slug` | Slug | Tour gồm tên, thời lượng, phương tiện, điểm đến, lịch trình, dịch vụ bao gồm và loại trừ, ảnh |

Điểm đến, trải nghiệm và tour giữ các trường JSON cũ. Bộ lọc đều tùy chọn. `q` tìm không phân biệt dấu và hoa thường, `featured` nhận `true` hoặc `false`. `meta` gồm `total,page,limit,totalPages`. Mặc định trang 1, 8 mục, tối đa 50. Trang vượt giới hạn được đưa về trang cuối.

### Bộ lọc homestay

| Query tùy chọn | Quy tắc |
|---|---|
| `area` | Một hoặc nhiều mã từ `/areas` cách nhau bằng dấu phẩy. Khớp một trong các mã. |
| `minPrice,maxPrice` | Giá tham khảo theo đồng cho một phòng mỗi đêm. Số nguyên không âm, tính cả biên dưới và trên. |
| `guests,rooms` | Số nguyên dương, mặc định mỗi giá trị là 1. Loại phòng phải có đủ số phòng và `capacity × rooms ≥ guests`. Với `rooms=auto`, hệ thống chọn số phòng cùng loại tối thiểu cho cả nhóm. Bộ lọc giá, sắp xếp và giá hiển thị tính theo tổng mỗi đêm. `roomCount` là số phòng của phương án rẻ nhất. |
| `checkIn,checkOut` | Gửi đủ hai ngày lịch hợp lệ, ngày trả sau ngày nhận. Ngày trả không chiếm phòng. |
| `amenities` | Tên tiện nghi cách nhau bằng dấu phẩy. Phải có đủ tất cả, không phân biệt hoa thường. |
| `instantBook` | `true` chỉ lấy nhà bật xác nhận tức thì, `false` chỉ lấy nhà chờ chủ xác nhận, bỏ qua để xem cả hai. Giá trị khác trả 400. Lọc trước khi phân trang. |
| `minRating` | Số từ 0 đến 10. Nhà chưa có điểm được tính là 0. |
| `sort` | `price_asc`, `price_desc`, `rating`. Mặc định theo ID tăng dần. |
| `page,limit` | Số nguyên dương, mặc định 1 và 50. Giới hạn tối đa 50. Không có kết quả trả mảng rỗng. |

Ví dụ tìm phòng ở Đồng Văn:

```http
GET /api/homestays?area=dong-van&minPrice=100000&maxPrice=700000&guests=2&rooms=1&checkIn=2027-01-01&checkOut=2027-01-03
```

Mỗi homestay có `id,slug,name,ownerId,status,paused,instantBook,isDemo,areaId,area,address,description,price,priceTo,priceUnit,maxGuests,roomTypes,amenities,amenityIds,images,image,gallery,source,sourceName`. Tùy dữ liệu còn có `distance,badge,checkIn,checkOut,lat,lng,coordsApprox,cancellation`. Trong bản ghi homestay, `checkIn` và `checkOut` là **giờ** nhận và trả phòng. `image` là ảnh đầu, `gallery` chứa các ảnh còn lại. `amenities` chứa tên, `amenityIds` chứa mã tương ứng.

- Danh sách và chi tiết trả `instantBook` dạng boolean. Nhà mới và dữ liệu cũ thiếu trường này mặc định là `false`. Cờ `paused` được xét trước khi nhận yêu cầu. Điểm và số đánh giá chỉ tính đánh giá không bị ẩn của yêu cầu đang `accepted`. Dữ liệu quản lý có thêm `ownerName`.
- Loại phòng có `{id,homestayId,name,capacity,price,quantity,available}`. Danh sách tìm kiếm chỉ trả các loại phù hợp. Giá thấp nhất, cao nhất và sức chứa lớn nhất tính trên các loại được trả về. `available` là số phòng trống tối thiểu trong kỳ, hoặc bằng `quantity` khi không lọc ngày. Ảnh có `{id,homestayId,path}`.
- Chỉ chủ của nhà đó, admin và khách có ít nhất một yêu cầu `accepted` tại đúng nhà nhận thêm `hotline,email`. Với các đối tượng khác hai khóa này bị loại khỏi JSON. Khi hủy yêu cầu đã nhận cuối cùng tại nhà, quyền xem liên hệ của khách cũng mất.

## Yêu cầu đặt phòng

| Phương thức và đường dẫn | Body | Quyền | Kết quả |
|---|---|---|---|
| `GET /bookings` | guest: —. owner: phân trang và bộ lọc bên dưới | guest hoặc owner | Khách nhận toàn bộ yêu cầu của mình kèm chi tiết (mảng, không phân trang). Chủ nhận danh sách phân trang của các nhà mình kèm `counts` |
| `GET /bookings/:id` | — | Đúng khách hoặc chủ | Một yêu cầu kèm lịch sử |
| `POST /bookings` | `{roomTypeId,checkIn,checkOut,guests,rooms?,phone?,note?}` | guest | 201, trả trạng thái thực tế `pending` hoặc `accepted` cùng lịch sử |
| `PATCH /bookings/:id/status` | `{status,reason?}` | Đúng chủ nhận hoặc từ chối, đúng khách hủy | Yêu cầu sau cập nhật kèm lịch sử |

Bộ lọc danh sách của chủ nhà và quản trị (đều tùy chọn): `status`, `home` (ID homestay), `from` (ngày trả sau `from`), `to` (ngày nhận không sau `to`), `arrival` (`next` hoặc `past` so với hôm nay), `q` (mã, khách, SĐT, phòng, homestay, chủ, không phân biệt dấu), `sort` (mặc định mới gửi nhất, `old`, `date`). `counts` là số yêu cầu theo từng trạng thái trên toàn phạm vi.

Mỗi yêu cầu trong `GET /bookings` có `history`, `canReview`, `review` và, chỉ cho đúng khách của yêu cầu `accepted`, `contact`. Danh sách của khách có thêm `image,area` khi nhà còn công khai.

Ví dụ body tạo yêu cầu:

```json
{"roomTypeId":2,"checkIn":"2030-01-01","checkOut":"2030-01-04","guests":2,"rooms":1}
```

Mỗi yêu cầu tối đa 30 đêm và ngày nhận không quá 365 ngày kể từ hôm nay, vượt trả 400. “Hôm nay” tính theo giờ Việt Nam. `price` là giá mỗi đêm của một phòng chốt lúc đặt, chủ đổi giá sau đó không ảnh hưởng, chỉ chốt lại khi khách đổi loại phòng hoặc ngày. `guests` từ 1 đến 100.000, `rooms` từ 1 đến 1.000, mặc định 1. Số phòng không vượt số lượng của loại, số khách không vượt sức chứa nhân số phòng. Chỉ tạo và nhận yêu cầu khi nhà đang được duyệt công khai và đủ phòng cho mọi đêm. Các yêu cầu chờ không giữ phòng. Chủ chuyển `pending` sang `accepted` hoặc `rejected`. Khách chuyển `pending` hoặc `accepted` sang `cancelled`. Từ ngày nhận phòng, khách không hủy được yêu cầu đã nhận (400). Không chấp nhận được yêu cầu đã qua ngày nhận (400). Khi nhà bị ẩn, bị từ chối hoặc chủ bị khóa, yêu cầu đang chờ tự chuyển `rejected` kèm lý do, yêu cầu đã nhận được giữ, hai bên nhận thông báo. Hủy giải phóng phòng ngay. Giao dịch `BEGIN IMMEDIATE` kiểm tra lại tồn phòng trước khi nhận. Nếu hết phòng, trả 409 và giữ nguyên lịch sử.

### Xác nhận tức thì

Máy chủ đọc chính sách của homestay khi khách gửi yêu cầu mới. Việc đổi cài đặt không xử lý lại yêu cầu cũ. Khách không được gửi `instantBook` hoặc `status` trong body tạo yêu cầu.

- Khi tắt, yêu cầu hợp lệ ở trạng thái `pending` và chủ nhà nhận thông báo để xử lý.
- Khi bật, hệ thống dùng cùng phép kiểm tra tồn phòng với luồng chủ nhà chấp nhận. Phòng đã nhận và ngày chủ nhà chặn đều được tính. Nếu thiếu phòng dù chỉ một đêm, API trả 409, không tạo yêu cầu hay thông báo.
- Khi đủ phòng, cùng một giao dịch ghi hai mốc `null → pending` và `pending → accepted`. Mốc sau gắn với ID chủ nhà theo chính sách đã bật và có `reason` là “Tự động xác nhận”. Khách và chủ nhà mỗi bên nhận một thông báo. Phản hồi 201 có ngay `status: "accepted"` và `contact`. Khách có thể huỷ như khi chủ nhà chấp nhận thủ công.

Yêu cầu có `id,guestId,guestName,ownerId,homestayId,homestayName,slug,roomTypeId,roomName,checkIn,checkOut,guests,rooms,status,createdAt,isDemo`. Chi tiết, kết quả tạo và cập nhật có thêm `history: [{actorId,actorName,fromStatus,toStatus,changedAt,reason}]`, tăng dần theo thứ tự thao tác. Lần tạo có `fromStatus: null`. Khách xem chi tiết yêu cầu đang `accepted` còn nhận `contact: {hotline,email}` ngay cả khi nhà tạm ẩn.

## Hội thoại

Chỉ hai thành viên là khách và đúng chủ của homestay được xem hoặc gửi tin. Admin không có quyền đọc tin nhắn.

| Phương thức và đường dẫn | Body | Quyền | Kết quả |
|---|---|---|---|
| `GET /conversations` | — | guest hoặc owner | Mảng hội thoại của người đăng nhập, mỗi mục có tin cuối |
| `POST /conversations` | `{homestayId}` | guest, nhà công khai | 201 nếu tạo mới, 200 nếu cặp khách và nhà đã có hội thoại |
| `GET /conversations/:id/messages` | `page,limit` | Thành viên | Phân trang: trang 1 là các tin mới nhất, trang sau cũ hơn, trong một trang xếp theo ID tăng dần |
| `PATCH /conversations/:id/messages` | `{lastId}` | Thành viên | Đánh dấu đã đọc đến ID tin thuộc hội thoại, không lùi mốc. Trả `{success:true}` |
| `POST /conversations/:id/messages` | `{content}`, 1–2.000 ký tự, không chỉ gồm khoảng trắng | Thành viên | 201, tin nhắn mới |

Hội thoại có `{id,guestId,guestName,ownerId,ownerName,homestayId,homestayName,isDemo,unread,slug,areaId,image}`; riêng `GET /conversations` có thêm `lastMessage`, `POST /conversations` không trả trường này. `slug,image` là `null` khi nhà không còn công khai. `lastMessage` là tin cuối (tin bị ẩn chỉ còn thông báo) hoặc `null`. Trường `unread` đếm tin từ người kia sau mốc đọc của người đang đăng nhập. Mở danh sách không đổi mốc này. Tin nhắn có `{id,conversationId,senderId,content,hidden,createdAt}`; `hidden` là `1` khi tin bị quản trị ẩn (`content` chỉ còn thông báo), ngược lại là `0`. Máy chủ xác định người gửi từ phiên.

## Quản lý của chủ nhà

Tất cả đường dẫn dưới đây yêu cầu `owner` và kiểm tra quyền sở hữu trên máy chủ. Thay đổi thông tin, ảnh, tiện nghi hoặc loại phòng đưa nhà về `pending` để duyệt lại. Cập nhật qua `/settings` giữ nguyên trạng thái, trừ khi đổi `rules` hoặc `cancellation` của nhà đã duyệt thì về `pending`. Mỗi chủ tối đa 3 nhà đang chờ duyệt và mỗi nhà tối đa 20 ảnh, vượt trả 409. Xóa thành công trả `{id}`. Xóa nhà có hội thoại hoặc yêu cầu, xóa loại phòng đã có yêu cầu, giảm số lượng hoặc sức chứa xung đột với yêu cầu hiện hành đều trả 409.

| Phương thức và đường dẫn | Body | Kết quả |
|---|---|---|
| `GET /owner/homestays` | — | Mảng nhà của chủ, mọi trạng thái |
| `GET /owner/homestays/:id` | — | Nhà cùng thông tin liên hệ, phòng, tiện nghi, ảnh |
| `POST /owner/homestays` | `{name,areaId,address,description,hotline,email}` | 201, nhà mới có slug do máy chủ tạo |
| `PATCH /owner/homestays/:id` | Một hoặc nhiều trường như khi tạo | Nhà đã cập nhật |
| `DELETE /owner/homestays/:id` | — | ID nhà đã xóa |
| `POST /owner/homestays/:id/room-types` | `{name,capacity,price,quantity}` | 201, loại phòng mới |
| `GET /owner/room-types/:id/availability` | Query `checkIn,checkOut` | `{quantity,available,spans:[{start,end,occupied}]}` trả tổng phòng, số trống tối thiểu và các khoảng đã nhận giao với kỳ hỏi. Không tính ngày kết thúc. Ngày ngoài các khoảng có 0 phòng đã nhận. |
| `PATCH /owner/room-types/:id` | Một hoặc nhiều trường như khi tạo loại phòng | Loại phòng đã sửa |
| `DELETE /owner/room-types/:id` | — | ID loại phòng đã xóa |
| `PUT /owner/homestays/:id/amenities` | `{"amenityIds":[1,4,5]}` | Nhà sau khi thay toàn bộ danh sách. Thêm hoặc bỏ mã để sửa, gửi `[]` để gỡ hết. Không sửa danh mục chung. |
| `POST /owner/homestays/:id/images` | Multipart, một trường `image` | 201, ảnh mới |
| `PUT /owner/images/:id` | Multipart, một trường `image` | Ảnh thay thế giữ ID và vị trí cũ |
| `DELETE /owner/images/:id` | — | ID ảnh đã gỡ |

Tên nhà và phòng dài 1–100 ký tự, địa chỉ tối đa 300, mô tả tối đa 5.000. `areaId` thuộc `/areas`. Điện thoại chứa ít nhất 8 chữ số, có thể có dấu cộng đầu chuỗi và dấu phân cách thông thường. Email tối đa 254 ký tự. `capacity` từ 1–100, `quantity` từ 1–1.000, `price` từ 0–1.000.000.000 đồng, đều là số nguyên. Phản hồi ghi loại phòng gồm `id,homestayId,name,capacity,price,quantity`. Danh sách tiện nghi tối đa 100 mã khác nhau thuộc `/amenities`.

Ảnh dùng `multipart/form-data`. Phần mở rộng .jpg, .jpeg, .png hoặc .webp phải khớp MIME và dấu hiệu định dạng trong nội dung. Dung lượng tối đa theo `UPLOAD_MAX_MB` (mặc định 5 MiB). Tên tệp lưu do máy chủ tạo. Ví dụ với token của chủ trong biến môi trường `TOKEN`:

```sh
curl -H "Authorization: Bearer $TOKEN" -F "image=@anh.png" http://localhost:5001/api/owner/homestays/1/images
```

## Quản trị

Chỉ `admin` được dùng các đường dẫn sau.

| Phương thức và đường dẫn | Query hoặc body | Kết quả |
|---|---|---|
| `GET /admin/homestays` | Query `status` tùy chọn, nhận `pending,approved,rejected,hidden`, mỗi lần một giá trị | Mảng homestay kèm liên hệ riêng |
| `PATCH /admin/homestays/:id/status` | `{status,reason?}` nhận `approved`, `rejected` hoặc `hidden` | Homestay sau kiểm duyệt |
| `GET /admin/users` | Phân trang. `q,role,locked` (`0`/`1`), `sort` (`name`, `recent`, mặc định theo ID) | Người dùng có thêm `createdAt,homeCount,requestCount` (yêu cầu khách gửi), không chứa mật khẩu hoặc token. `counts: {total,guest,owner,admin,locked}` |
| `GET /admin/users/:id` | — | Thêm `homes`, `requestCount` (yêu cầu khách gửi hoặc chủ nhận), `history: [{id,actorId,actorName,locked,changedAt}]` |
| `GET /admin/bookings`, `GET /admin/bookings/:id` | Danh sách phân trang, cùng bộ lọc như của chủ nhà | Yêu cầu kèm `ownerName` và `counts`, hoặc chi tiết kèm lịch sử. Admin chỉ xem. |
| `GET /admin/moderation` | Phân trang. `q,status,actor,home,from,to` (ngày theo giờ Việt Nam) | Nhật ký mới nhất trước, mỗi mục có `id,actorId,actorName,homestayId,homestayName,status,reason,changedAt`, kèm `actors: [{id,name}]` |
| `PATCH /admin/users/:id/lock` | `{"locked":true}` để khóa, `false` để mở. Không tự khóa chính mình, không khóa được quản trị viên (400). | Người dùng sau cập nhật. Khóa thu hồi mọi phiên, ẩn nhà của chủ khỏi công khai và từ chối yêu cầu đang chờ. |
| `GET /admin/stats` | — | `{counts,users,homestays,bookings,prices,amenities}`, mỗi nhóm là ánh xạ tên tới số lượng |

Xem [thống kê sau seed](../kiem-thu/thong-ke-du-lieu.md) để đối chiếu các nhóm.

Giao diện bắt buộc nhập lý do khi từ chối homestay hoặc yêu cầu. API nhận `reason` từ 1 đến 500 ký tự khi `status=rejected`, vẫn chấp nhận ứng dụng cũ chỉ gửi trạng thái. Nhà bị từ chối có thêm `reason` trong dữ liệu quản lý. Thời điểm tạo tài khoản và các nhật ký mới được ghi từ khi khởi tạo lược đồ C2. Ngày tạo tài khoản cũ chưa được ghi nhận có giá trị `null`.

## Tài khoản, đánh giá, yêu thích, thông báo (D1)

| Phương thức và đường dẫn | Quyền | Body / query | Ghi chú |
|---|---|---|---|
| `PATCH /auth/me` | Đã đăng nhập | `{name?,phone?}` | SĐT 10 số bắt đầu 0 |
| `PUT /auth/me/avatar` | Đã đăng nhập | multipart `image` | JPG/PNG/WebP ≤ 5 MB |
| `GET /auth/me/logins` | Đã đăng nhập | — | 20 lần đăng nhập gần nhất |
| `PUT /auth/password` | Đã đăng nhập | `{currentPassword,newPassword}` | Đăng xuất các thiết bị khác |
| `POST /auth/forgot` | Công khai | `{email}` | Luôn cùng một thông báo; link hạn 30 phút; giới hạn tốc độ xem ở trên |
| `POST /auth/reset` | Công khai | `{token,password}` | Link dùng một lần, xoá mọi phiên |
| `PATCH /bookings/:id` | Khách | `{roomTypeId?,checkIn?,checkOut?,guests?,rooms?,phone?,note?}` | Chỉ khi chờ xử lý |
| `POST /bookings/:id/review` | Khách | `{rating,comment}` | Sau ngày trả phòng, một lần |
| `GET /reviews/homestay/:id` | Công khai | — | `{data,summary}`. Chỉ đánh giá không bị ẩn của yêu cầu `accepted` tại nhà công khai. Không trả `hiddenReason,guestId,bookingId` |
| `GET /reviews/mine` | Chủ | — | Đánh giá các nhà của mình |
| `PATCH /reviews/:id` | Khách | `{rating?,comment?}` | Trong 7 ngày |
| `PUT /reviews/:id/reply` | Chủ | `{reply}` | Chỉ chủ của homestay |
| `GET/DELETE /me/recent`, `PUT /me/recent/:homestayId` | Đã đăng nhập | Không | 12 homestay công khai xem gần nhất, mới nhất đứng đầu, kèm `viewedAt`; `DELETE` xoá toàn bộ lịch sử |
| `GET/PUT/DELETE /me/favorites[/:homestayId]`, `POST /me/favorites/merge` | Đã đăng nhập | `{slugs}` khi gộp | Chỉ thêm được nhà công khai. Nhà đã lưu không còn công khai trả `{id,unavailable:true}` |
| `GET /me/notifications`, `PATCH /me/notifications/:id/read`, `POST /me/notifications/read-all` | Đã đăng nhập | — | Trả `{data,unread}` |
| `GET/POST /me/reports` | Đã đăng nhập | `{targetType,targetId,reason,description?}` | Chống báo cáo trùng. GET trả thêm `targetName` (tên homestay, hoặc người gửi nếu là tin nhắn). `description` là chuỗi tối đa 1.000 ký tự |

## Chủ nhà: chặn ngày, tạm ngừng, mẫu trả lời (D2)

| Phương thức và đường dẫn | Body | Ghi chú |
|---|---|---|
| `GET /owner/room-types/:id/blocks` | — | Ngày chặn của loại phòng |
| `POST /owner/room-types/:id/blocks` | `{startDate,endDate,rooms,reason,note?}` | `reason`: `bao_tri`, `dung_rieng`, `khac`. Chặn vượt số phòng trống trả 409 |
| `DELETE /owner/blocks/:id` | — | |
| `PATCH /owner/homestays/:id/settings` | `{paused?,instantBook?,checkIn?,checkOut?,rules?,cancellation?}` | Chỉ đúng chủ nhà được sửa. Hai công tắc nhận boolean, sai kiểu trả 400. Khi `paused` là `true`, gửi yêu cầu mới trả 409 kể cả khi đã bật `instantBook` |
| `GET/POST /owner/quick-replies`, `PATCH/DELETE /owner/quick-replies/:id` | `{title,body}` | Tối đa 30 mẫu, chỉ của chủ đã tạo |

## Quản trị mở rộng (D2)

| Phương thức và đường dẫn | Body / query | Ghi chú |
|---|---|---|
| `PATCH /admin/users/:id/role` | `{role}` | Không tự đổi; luôn còn ≥1 admin; chủ còn nhà, hoặc khách còn yêu cầu chờ hay đã nhận chưa qua ngày trả, hoặc còn hội thoại trả 409; thu hồi phiên |
| `POST /admin/users/:id/logout` | — | Xoá mọi phiên của người dùng |
| `GET /admin/users/:id` | — | Thêm `logins` (20 lần gần nhất) và `sessions` |
| `GET /admin/audit` | `q?,actor?,action?,from?,to?` và phân trang | `{data,total,page,limit}`. `q` tìm không phân biệt dấu trong tên người thực hiện, nội dung và IP; `action` khớp đúng mã (ví dụ `auth.login` không gồm `auth.login_failed`). `from,to` dạng `YYYY-MM-DD` theo giờ Việt Nam, sai trả 400 |
| `GET /admin/reports`, `GET /admin/reports/:id` | Danh sách phân trang, `status?,type?,reason?` | Kèm `target` (nội dung bị báo cáo); chi tiết thêm `related`; danh sách thêm `counts` theo trạng thái |
| `PATCH /admin/reports/:id` | `{status,action?,resolution}` | `status`: `processing`, `resolved`, `dismissed`; `action`: `none`, `hide`, `lock` (chỉ khi `resolved`). Đóng các báo cáo trùng, báo người gửi |
| `POST/PATCH/DELETE /admin/amenities[/:id]` | `{name,category}` | Tên trùng 409; đang dùng không xoá được 409 |
| `GET /admin/backups`, `POST /admin/backups`, `GET /admin/backups/:name` | — | Sao lưu SQLite trực tuyến; tải về theo tên an toàn. Khôi phục chỉ bằng `npm run db:restore` |
| `GET /admin/reviews` | Phân trang. `view?` (`reported`, `hidden`), `home?,rating?,q?` | Thêm `reportCount`, `counts: {total,reported,hidden}`, `homes: [{id,name}]` |
| `GET /admin/stats` | — | Thêm `reports` theo trạng thái và `reportedReviews` |

Mọi thao tác nhạy cảm (đăng nhập, đổi/đặt lại mật khẩu, khoá, đổi vai trò, buộc đăng xuất, kiểm duyệt, ẩn đánh giá, xử lý báo cáo, danh mục, sao lưu, đổi cài đặt) được ghi vào `audit_log`.

## Cài đặt giao diện mùa

| Phương thức và đường dẫn | Quyền | Body | Kết quả |
|---|---|---|---|
| `GET /settings` | công khai | — | `{season}`, mặc định `auto`. Dùng chung cho trang chủ, các trang công khai, đăng nhập và mọi tài khoản |
| `PATCH /admin/settings` | admin | `{season}` | `{season}` vừa lưu |

- `season` nhận `auto` (theo tháng), `xuan`, `ha`, `thu` hoặc `dong`. Giá trị khác trả 400.
- Lược đồ v8 bổ sung bảng `settings(key,value)`. Mỗi lần đổi ghi nhật ký `settings.update` trong cùng giao dịch.
- Tài khoản đang mở tải lại cài đặt mỗi 30 giây; trang đăng nhập đọc khi mở trang.

## Hoa hồng

| Phương thức và đường dẫn | Quyền | Body | Kết quả |
|---|---|---|---|
| `GET /admin/commissions?month=YYYY-MM` | admin | — | `{month,rate,stays,payments,months}`, mặc định tháng hiện tại |
| `PATCH /admin/commissions` | admin | `{rate}` | Tỷ lệ mới, số nguyên 0–50 (%), mặc định 10 |
| `PUT /admin/commissions/:homestayId` | admin | `{month,paid}` | Ghi nhận hoặc bỏ ghi nhận đã thu; gọi lặp lại không tạo thêm dòng |

- Hoa hồng = giá lúc đặt × số đêm × số phòng × tỷ lệ, làm tròn đến đồng, cho yêu cầu `accepted`, vào tháng khách trả phòng. Khách chưa trả phòng là phần dự kiến.
- Tỷ lệ chốt vào `booking_requests.commission_rate` lúc khách gửi yêu cầu, đổi tỷ lệ không ảnh hưởng yêu cầu cũ.
- Chỉ ghi nhận đã thu cho tháng đã kết thúc (khách không còn huỷ được nên số tiền không đổi). Hệ thống không thu tiền; chủ nhà chuyển ngoài hệ thống.
- Lược đồ v9 bổ sung cột `commission_rate` (yêu cầu cũ nhận 10) và bảng `commission_payments`. Nhật ký: `commission.rate`, `commission.paid`, `commission.unpaid`.

## Quản trị viên quản lý homestay đối tác

| Phương thức và đường dẫn | Quyền | Body | Kết quả |
|---|---|---|---|
| `POST /admin/homestays` | admin | Các trường homestay và đúng một trong hai: `ownerId` hoặc `owner: {name,email,phone?}` | 201, homestay `pending`. Đối tác mới kèm `inviteLink` để tự đặt mật khẩu, dùng một lần trong 7 ngày. Email đã có tài khoản trả 409 |

- Các đường dẫn `/owner/homestays/:id` (sửa, tiện nghi, ảnh, loại phòng, cài đặt), `/owner/room-types/:id` và `/owner/images/:id` nhận cả `admin`. Quản trị viên sửa thì giữ trạng thái duyệt, ghi `home.update` và báo chủ nhà nếu nhà đang hiển thị.
- Danh sách của chủ, tạo, xoá homestay, chặn ngày, mẫu trả lời và hội thoại vẫn chỉ dành cho `owner`.

## Thông báo hệ thống và liên hệ khách hàng (D3)

| Phương thức và đường dẫn | Quyền | Body | Kết quả |
|---|---|---|---|
| `POST /admin/announcements` | admin | `{title,audience,link?}` | 201, thông báo đã gửi cùng số người nhận thực tế |
| `GET /admin/announcements` | admin | — | Mảng thông báo đã gửi, mới nhất trước |
| `POST /owner/bookings/:id/conversation` | owner | — | 200, `{id}` của hội thoại giữa chủ và khách tại homestay trong yêu cầu. Dùng lại hội thoại đã có. Trả 404 nếu yêu cầu không thuộc chủ đang đăng nhập |

Ví dụ gửi thông báo tới khách hàng bằng `POST /api/admin/announcements`

```json
{"title":"Xem các homestay tại Hà Giang","audience":"guest","link":"/homestay"}
```

- `title` dài từ 1 đến 200 ký tự, không được chỉ chứa khoảng trắng. `audience` nhận `guest` (khách), `owner` (chủ homestay) hoặc `all` (mọi vai trò, bao gồm quản trị viên).
- Có thể bỏ `link`, gửi `null` hoặc chuỗi rỗng. Nếu có liên kết, dùng đường dẫn nội bộ bắt đầu bằng đúng một dấu `/`. Không chấp nhận URL bên ngoài, dấu gạch chéo ngược, khoảng trắng hay ký tự điều khiển.
- Mỗi bản ghi lịch sử có `id, senderId, senderName, title, audience, link, recipientCount, createdAt`. Số người nhận được lưu tại thời điểm gửi. Mỗi tài khoản phù hợp chưa bị khoá nhận một thông báo loại `system` qua `GET /me/notifications`.
- Lược đồ v5 bổ sung bảng `announcements`. Máy chủ ghi lịch sử, thông báo từng người và nhật ký `announcement.create` trong cùng một giao dịch. Dữ liệu không hợp lệ trả 400, thiếu phiên trả 401, sai vai trò trả 403.
- Trang khách hàng của chủ đọc hết các trang `GET /bookings` rồi tổng hợp theo `guestId`. Chỉ dùng `guestPhone` kèm yêu cầu trong phạm vi homestay đang lọc. Máy chủ xác định khách và nhà từ mã yêu cầu khi mở hội thoại.
