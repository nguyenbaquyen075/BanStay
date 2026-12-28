PRAGMA foreign_keys = ON;
BEGIN IMMEDIATE;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('guest','owner','admin')),
  locked INTEGER NOT NULL DEFAULT 0 CHECK(locked IN (0,1)),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1))
) STRICT;

CREATE TABLE IF NOT EXISTS homestays (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL, area_id TEXT NOT NULL, address TEXT NOT NULL,
  description TEXT NOT NULL, hotline TEXT NOT NULL, email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','hidden')),
  details TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details)),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1)),
  UNIQUE(id,owner_id)
) STRICT;
CREATE INDEX IF NOT EXISTS home_search ON homestays(status,area_id);
CREATE INDEX IF NOT EXISTS home_owner ON homestays(owner_id);

CREATE TABLE IF NOT EXISTS room_types (
  id INTEGER PRIMARY KEY,
  homestay_id INTEGER NOT NULL REFERENCES homestays ON DELETE CASCADE,
  name TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 100),
  price INTEGER NOT NULL CHECK(price BETWEEN 0 AND 1000000000),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 1000),
  UNIQUE(homestay_id,name)
) STRICT;
CREATE INDEX IF NOT EXISTS room_search ON room_types(homestay_id,price,capacity);
CREATE TABLE IF NOT EXISTS amenities (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, category TEXT NOT NULL
) STRICT;
-- Danh mục dùng chung cũng cần cho hệ thống mới chưa nạp dữ liệu giả lập.
INSERT INTO amenities(name,category) VALUES
  ('Bữa sáng','Dịch vụ'), ('Thuê xe máy','Dịch vụ'), ('Bãi đỗ xe','Dịch vụ'),
  ('Nước nóng','Sinh hoạt'), ('Wifi miễn phí','Sinh hoạt'),
  ('Phòng tắm riêng','Sinh hoạt'), ('Phòng tập thể','Sinh hoạt'),
  ('Tiệc nướng BBQ','Ẩm thực'), ('Bếp lửa','Ẩm thực')
ON CONFLICT(name) DO NOTHING;
CREATE TABLE IF NOT EXISTS homestay_amenities (
  homestay_id INTEGER NOT NULL REFERENCES homestays ON DELETE CASCADE,
  amenity_id INTEGER NOT NULL REFERENCES amenities,
  PRIMARY KEY (homestay_id,amenity_id)
) STRICT;
CREATE TABLE IF NOT EXISTS images (
  id INTEGER PRIMARY KEY, homestay_id INTEGER NOT NULL REFERENCES homestays ON DELETE CASCADE,
  path TEXT NOT NULL UNIQUE
) STRICT;
CREATE INDEX IF NOT EXISTS home_images ON images(homestay_id);

CREATE TABLE IF NOT EXISTS booking_requests (
  id INTEGER PRIMARY KEY,
  guest_id INTEGER NOT NULL REFERENCES users, room_type_id INTEGER NOT NULL REFERENCES room_types,
  check_in TEXT NOT NULL CHECK(length(check_in)=10 AND date(check_in,'+0 days') IS check_in),
  check_out TEXT NOT NULL CHECK(length(check_out)=10 AND date(check_out,'+0 days') IS check_out AND check_out>check_in),
  guests INTEGER NOT NULL CHECK(guests>=1), rooms INTEGER NOT NULL CHECK(rooms>=1),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected','cancelled')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1))
) STRICT;
CREATE INDEX IF NOT EXISTS booking_dates ON booking_requests(room_type_id,status,check_in,check_out);
CREATE INDEX IF NOT EXISTS booking_guest ON booking_requests(guest_id,status);
CREATE TABLE IF NOT EXISTS booking_status_history (
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES booking_requests,
  actor_id INTEGER NOT NULL REFERENCES users,
  from_status TEXT CHECK(from_status IN ('pending','accepted')),
  to_status TEXT NOT NULL CHECK(to_status IN ('pending','accepted','rejected','cancelled')),
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE INDEX IF NOT EXISTS booking_history ON booking_status_history(booking_id,id);




CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY,
  guest_id INTEGER NOT NULL REFERENCES users, owner_id INTEGER NOT NULL REFERENCES users,
  homestay_id INTEGER NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1)),
  FOREIGN KEY(homestay_id,owner_id) REFERENCES homestays(id,owner_id),
  UNIQUE(guest_id,homestay_id), CHECK(guest_id<>owner_id)
) STRICT;
CREATE INDEX IF NOT EXISTS chat_owner ON conversations(owner_id);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL REFERENCES conversations,
  sender_id INTEGER NOT NULL REFERENCES users, content TEXT NOT NULL CHECK(length(trim(content)) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE INDEX IF NOT EXISTS chat_messages ON messages(conversation_id,id);

CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id);
-- Bổ sung độc lập để DB cũ vẫn dùng được mà không cần nạp lại dữ liệu.
CREATE TABLE IF NOT EXISTS user_creation (
  user_id INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE IF NOT EXISTS booking_reasons (
  history_id INTEGER PRIMARY KEY REFERENCES booking_status_history ON DELETE CASCADE,
  reason TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS moderation_log (
  id INTEGER PRIMARY KEY, actor_id INTEGER NOT NULL REFERENCES users,
  homestay_id INTEGER REFERENCES homestays ON DELETE SET NULL, homestay_name TEXT NOT NULL,
  status TEXT NOT NULL, reason TEXT, changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE INDEX IF NOT EXISTS moderation_home ON moderation_log(homestay_id,id);
CREATE TABLE IF NOT EXISTS lock_log (
  id INTEGER PRIMARY KEY, actor_id INTEGER NOT NULL REFERENCES users,
  user_id INTEGER NOT NULL REFERENCES users, locked INTEGER NOT NULL,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE TABLE IF NOT EXISTS message_reads (
  conversation_id INTEGER NOT NULL REFERENCES conversations ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users, last_id INTEGER NOT NULL,
  PRIMARY KEY(conversation_id,user_id)
) STRICT;
-- v3: hồ sơ, bảo mật đăng nhập, sửa yêu cầu, yêu thích, đánh giá, thông báo, báo cáo vi phạm.
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  phone TEXT CHECK(phone IS NULL OR phone GLOB '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
  avatar TEXT
) STRICT;
CREATE TABLE IF NOT EXISTS login_attempts (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE, user_id INTEGER REFERENCES users ON DELETE CASCADE,
  ip TEXT NOT NULL, success INTEGER NOT NULL CHECK(success IN (0,1)),
  at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS login_email ON login_attempts(email,at);
CREATE INDEX IF NOT EXISTS login_user ON login_attempts(user_id,id);
CREATE INDEX IF NOT EXISTS login_ip ON login_attempts(ip,at);
CREATE INDEX IF NOT EXISTS login_at ON login_attempts(at);
-- Đếm lượt gọi theo IP/email cho đăng ký, quên và đặt lại mật khẩu.
CREATE TABLE IF NOT EXISTS rate_hits (kind TEXT NOT NULL, key TEXT NOT NULL, at INTEGER NOT NULL) STRICT;
CREATE INDEX IF NOT EXISTS rate_key ON rate_hits(kind,key);
CREATE TABLE IF NOT EXISTS password_resets (
  digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0 CHECK(used IN (0,1))
) STRICT;
CREATE TABLE IF NOT EXISTS booking_contacts (
  booking_id INTEGER PRIMARY KEY REFERENCES booking_requests ON DELETE CASCADE,
  phone TEXT, note TEXT CHECK(note IS NULL OR length(note)<=1000)
) STRICT;
CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  homestay_id INTEGER NOT NULL REFERENCES homestays ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,homestay_id)
) STRICT;
-- v7: homestay khách đã xem, mỗi nhà một dòng, giữ lần xem mới nhất.
CREATE TABLE IF NOT EXISTS recent_views (
  user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  homestay_id INTEGER NOT NULL REFERENCES homestays ON DELETE CASCADE,
  viewed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f','now')),
  PRIMARY KEY(user_id,homestay_id)
) STRICT;
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  booking_id INTEGER NOT NULL UNIQUE REFERENCES booking_requests,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL CHECK(length(trim(comment)) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT,
  reply TEXT CHECK(reply IS NULL OR length(trim(reply)) BETWEEN 1 AND 2000), replied_at TEXT,
  hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1)), hidden_reason TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1))
) STRICT;
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  type TEXT NOT NULL, title TEXT NOT NULL, link TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, read_at TEXT
) STRICT;
CREATE INDEX IF NOT EXISTS notification_user ON notifications(user_id,id);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY, reporter_id INTEGER NOT NULL REFERENCES users,
  target_type TEXT NOT NULL CHECK(target_type IN ('homestay','review','message')),
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK(reason IN ('spam','sai_thong_tin','ngon_tu','lua_dao','khac')),
  description TEXT CHECK(description IS NULL OR length(description)<=1000),
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','processing','resolved','dismissed')),
  resolution TEXT, handled_by INTEGER REFERENCES users, handled_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1))
) STRICT;
CREATE INDEX IF NOT EXISTS report_status ON reports(status,id);
-- v4: chặn ngày phòng, mẫu trả lời nhanh, nhật ký hoạt động, ẩn tin nhắn vi phạm.
CREATE TABLE IF NOT EXISTS room_blocks (
  id INTEGER PRIMARY KEY,
  room_type_id INTEGER NOT NULL REFERENCES room_types ON DELETE CASCADE,
  start_date TEXT NOT NULL CHECK(length(start_date)=10 AND date(start_date,'+0 days') IS start_date),
  end_date TEXT NOT NULL CHECK(length(end_date)=10 AND date(end_date,'+0 days') IS end_date AND end_date>start_date),
  rooms INTEGER NOT NULL CHECK(rooms>=1),
  reason TEXT NOT NULL CHECK(reason IN ('bao_tri','dung_rieng','khac')),
  note TEXT CHECK(note IS NULL OR length(note)<=500),
  created_by INTEGER NOT NULL REFERENCES users,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE INDEX IF NOT EXISTS block_room ON room_blocks(room_type_id,start_date);
CREATE TABLE IF NOT EXISTS quick_replies (
  id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 100),
  body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 1000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE INDEX IF NOT EXISTS quick_owner ON quick_replies(owner_id,id);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY, actor_id INTEGER REFERENCES users ON DELETE SET NULL,
  action TEXT NOT NULL, target_type TEXT, target_id INTEGER, detail TEXT, ip TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE INDEX IF NOT EXISTS audit_time ON audit_log(id);
CREATE TABLE IF NOT EXISTS hidden_messages (
  message_id INTEGER PRIMARY KEY REFERENCES messages ON DELETE CASCADE,
  hidden_by INTEGER NOT NULL REFERENCES users, hidden_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL REFERENCES users,
  audience TEXT NOT NULL CHECK(audience IN ('all','guest','owner')),
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200), link TEXT,
  recipient_count INTEGER NOT NULL CHECK(recipient_count>=0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
-- Cài đặt chung do quản trị viên chọn; chưa có dòng nào thì dùng mặc định.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY, value TEXT NOT NULL
) STRICT;
-- v9: hoa hồng chủ nhà đã trả cho hệ thống, mỗi homestay mỗi tháng một dòng; tiền chuyển ngoài hệ thống.
CREATE TABLE IF NOT EXISTS commission_payments (
  homestay_id INTEGER NOT NULL REFERENCES homestays,
  month TEXT NOT NULL CHECK(month GLOB '[0-9][0-9][0-9][0-9]-[01][0-9]'),
  amount INTEGER NOT NULL CHECK(amount>0),
  actor_id INTEGER NOT NULL REFERENCES users,
  paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(homestay_id,month)
) STRICT;
-- View và trigger luôn DROP rồi CREATE để DB cũ nhận định nghĩa mới; cả tệp chạy trong một giao dịch.
-- View chỉ còn để đối chiếu và thống kê; đường nóng dùng truy vấn có lọc trong src/availability.js và các trigger dưới.
-- Mỗi mốc thay đổi tạo một khoảng [start_day,end_day). Gộp nhận và trả cùng ngày. Ngày bị chặn chiếm phòng như yêu cầu đã chấp nhận.
DROP VIEW IF EXISTS availability;
CREATE VIEW availability AS
WITH events AS (
  SELECT room_type_id, check_in AS day, rooms AS delta FROM booking_requests WHERE status='accepted'
  UNION ALL
  SELECT room_type_id, check_out, -rooms FROM booking_requests WHERE status='accepted'
  UNION ALL
  SELECT room_type_id, start_date, rooms FROM room_blocks
  UNION ALL
  SELECT room_type_id, end_date, -rooms FROM room_blocks
), spans AS (
  SELECT room_type_id, day AS start_day, lead(day) OVER w AS end_day,
         sum(sum(delta)) OVER w AS occupied
  FROM events GROUP BY room_type_id,day
  WINDOW w AS (PARTITION BY room_type_id ORDER BY day)
)
SELECT room_type_id,start_day,end_day,occupied,quantity-occupied AS available
FROM spans JOIN room_types ON room_types.id=room_type_id WHERE end_day IS NOT NULL;
DROP TRIGGER IF EXISTS owner_role;
CREATE TRIGGER owner_role BEFORE INSERT ON homestays
WHEN (SELECT role FROM users WHERE id=NEW.owner_id) <> 'owner'
BEGIN SELECT RAISE(ABORT,'owner_role'); END;
DROP TRIGGER IF EXISTS valid_booking;
CREATE TRIGGER valid_booking BEFORE INSERT ON booking_requests
WHEN NEW.status<>'pending' OR (SELECT role FROM users WHERE id=NEW.guest_id)<>'guest'
  OR NOT EXISTS (SELECT 1 FROM room_types WHERE id=NEW.room_type_id
      AND NEW.rooms<=quantity AND NEW.guests<=capacity*NEW.rooms)
BEGIN SELECT RAISE(ABORT,'invalid_booking'); END;
-- Khách chỉ được sửa yêu cầu khi còn chờ xử lý.
DROP TRIGGER IF EXISTS fixed_booking;
CREATE TRIGGER fixed_booking BEFORE UPDATE OF guest_id,room_type_id,check_in,check_out,rooms,guests ON booking_requests
WHEN OLD.status<>'pending' OR NEW.guest_id<>OLD.guest_id
  OR NOT EXISTS (SELECT 1 FROM room_types WHERE id=NEW.room_type_id
      AND NEW.rooms<=quantity AND NEW.guests<=capacity*NEW.rooms)
BEGIN SELECT RAISE(ABORT,'fixed_booking'); END;
DROP TRIGGER IF EXISTS valid_transition;
CREATE TRIGGER valid_transition BEFORE UPDATE OF status ON booking_requests
WHEN NOT ((OLD.status='pending' AND NEW.status IN ('accepted','rejected','cancelled'))
  OR (OLD.status='accepted' AND NEW.status='cancelled'))
BEGIN SELECT RAISE(ABORT,'invalid_transition'); END;
DROP TRIGGER IF EXISTS prevent_overbooking;
CREATE TRIGGER prevent_overbooking BEFORE UPDATE OF status ON booking_requests
WHEN NEW.status='accepted' AND EXISTS (
  SELECT 1 FROM (SELECT day start_day,lead(day) OVER (ORDER BY day) end_day,sum(sum(delta)) OVER (ORDER BY day) occupied
    FROM (SELECT check_in day,rooms delta FROM booking_requests WHERE room_type_id=NEW.room_type_id AND status='accepted' AND check_in<NEW.check_out AND check_out>NEW.check_in
      UNION ALL SELECT check_out,-rooms FROM booking_requests WHERE room_type_id=NEW.room_type_id AND status='accepted' AND check_in<NEW.check_out AND check_out>NEW.check_in
      UNION ALL SELECT start_date,rooms FROM room_blocks WHERE room_type_id=NEW.room_type_id AND start_date<NEW.check_out AND end_date>NEW.check_in
      UNION ALL SELECT end_date,-rooms FROM room_blocks WHERE room_type_id=NEW.room_type_id AND start_date<NEW.check_out AND end_date>NEW.check_in)
    GROUP BY day)
  WHERE end_day>NEW.check_in AND start_day<NEW.check_out
    AND occupied+NEW.rooms>(SELECT quantity FROM room_types WHERE id=NEW.room_type_id))
BEGIN SELECT RAISE(ABORT,'overbooking'); END;
DROP TRIGGER IF EXISTS protect_inventory;
CREATE TRIGGER protect_inventory BEFORE UPDATE OF capacity,quantity ON room_types
WHEN EXISTS (SELECT 1 FROM (SELECT day start_day,lead(day) OVER (ORDER BY day) end_day,sum(sum(delta)) OVER (ORDER BY day) occupied
    FROM (SELECT check_in day,rooms delta FROM booking_requests WHERE room_type_id=OLD.id AND status='accepted'
      UNION ALL SELECT check_out,-rooms FROM booking_requests WHERE room_type_id=OLD.id AND status='accepted'
      UNION ALL SELECT start_date,rooms FROM room_blocks WHERE room_type_id=OLD.id
      UNION ALL SELECT end_date,-rooms FROM room_blocks WHERE room_type_id=OLD.id)
    GROUP BY day)
    WHERE end_day IS NOT NULL AND occupied>NEW.quantity)
  OR EXISTS (SELECT 1 FROM booking_requests WHERE room_type_id=OLD.id AND status IN ('pending','accepted')
    AND (guests>NEW.capacity*rooms OR rooms>NEW.quantity))
BEGIN SELECT RAISE(ABORT,'inventory_conflict'); END;
DROP TRIGGER IF EXISTS conversation_guest;
CREATE TRIGGER conversation_guest BEFORE INSERT ON conversations
WHEN (SELECT role FROM users WHERE id=NEW.guest_id)<>'guest'
BEGIN SELECT RAISE(ABORT,'guest_role'); END;
DROP TRIGGER IF EXISTS message_member;
CREATE TRIGGER message_member BEFORE INSERT ON messages
WHEN NOT EXISTS (SELECT 1 FROM conversations WHERE id=NEW.conversation_id AND NEW.sender_id IN (guest_id,owner_id))
BEGIN SELECT RAISE(ABORT,'message_member'); END;
DROP TRIGGER IF EXISTS record_user_creation;
CREATE TRIGGER record_user_creation AFTER INSERT ON users
BEGIN INSERT INTO user_creation(user_id) VALUES(NEW.id); END;
DROP TRIGGER IF EXISTS prevent_overblocking;
CREATE TRIGGER prevent_overblocking BEFORE INSERT ON room_blocks
WHEN NEW.rooms > (SELECT quantity FROM room_types WHERE id=NEW.room_type_id) OR EXISTS (
  SELECT 1 FROM (SELECT day start_day,lead(day) OVER (ORDER BY day) end_day,sum(sum(delta)) OVER (ORDER BY day) occupied
    FROM (SELECT check_in day,rooms delta FROM booking_requests WHERE room_type_id=NEW.room_type_id AND status='accepted' AND check_in<NEW.end_date AND check_out>NEW.start_date
      UNION ALL SELECT check_out,-rooms FROM booking_requests WHERE room_type_id=NEW.room_type_id AND status='accepted' AND check_in<NEW.end_date AND check_out>NEW.start_date
      UNION ALL SELECT start_date,rooms FROM room_blocks WHERE room_type_id=NEW.room_type_id AND start_date<NEW.end_date AND end_date>NEW.start_date
      UNION ALL SELECT end_date,-rooms FROM room_blocks WHERE room_type_id=NEW.room_type_id AND start_date<NEW.end_date AND end_date>NEW.start_date)
    GROUP BY day)
  WHERE end_day>NEW.start_date AND start_day<NEW.end_date
    AND occupied+NEW.rooms>(SELECT quantity FROM room_types WHERE id=NEW.room_type_id))
BEGIN SELECT RAISE(ABORT,'overblocking'); END;
-- v6: booking_requests.price (giá mỗi đêm lúc đặt) được thêm trong src/db.js vì SQLite không có ADD COLUMN IF NOT EXISTS.
-- v9: commission_rate (% hoa hồng lúc đặt) cũng được thêm ở đó.
PRAGMA user_version=9;
COMMIT;
