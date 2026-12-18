import { Router } from 'express';
import { transaction } from '../db.js';
import { check, dates, fail, fields, found, id, integer, permit, statusChange, string } from '../validate.js';
import { phone, requireRole } from './auth.routes.js';
import { notify } from '../notify.js';

const router = Router();
export const bookingSelect = `SELECT b.id,b.guest_id guestId,b.room_type_id roomTypeId,b.check_in checkIn,b.check_out checkOut,
  b.guests,b.rooms,b.status,b.created_at createdAt,b.is_demo isDemo,
  r.name roomName,r.price,h.id homestayId,h.name homestayName,h.slug,h.owner_id ownerId,u.name guestName,
  c.phone guestPhone,c.note,
  (SELECT id FROM reviews WHERE booking_id=b.id) reviewId
  FROM booking_requests b JOIN room_types r ON r.id=b.room_type_id
  JOIN homestays h ON h.id=r.homestay_id JOIN users u ON u.id=b.guest_id
  LEFT JOIN booking_contacts c ON c.booking_id=b.id`;
const today = () => new Date().toISOString().slice(0, 10);

export function getBooking(db, user, key) {
  const booking = found(db.prepare(bookingSelect + ' WHERE b.id=?').get(key));
  permit(user.role === 'admin' || booking.guestId === user.id || booking.ownerId === user.id);
  // Khách đã được nhận vẫn xem được liên hệ nếu nhà đang chờ kiểm duyệt lại.
  if (booking.guestId === user.id && booking.status === 'accepted') {
    booking.contact = db.prepare('SELECT hotline,email FROM homestays WHERE id=?').get(booking.homestayId);
  }
  if (booking.reviewId) booking.review = db.prepare(reviewSelect + ' WHERE v.id=?').get(booking.reviewId);
  booking.canReview =
    booking.guestId === user.id && booking.status === 'accepted' && !booking.reviewId && booking.checkOut <= today();
  booking.history = db
    .prepare(
      `SELECT actor_id actorId,u.name actorName,from_status fromStatus,to_status toStatus,changed_at changedAt,r.reason
    FROM booking_status_history h JOIN users u ON u.id=h.actor_id
    LEFT JOIN booking_reasons r ON r.history_id=h.id WHERE booking_id=? ORDER BY h.id`,
    )
    .all(key);
  return booking;
}
function history(db, key, actorId, from, to, reason) {
  const row = db.prepare(
    `INSERT INTO booking_status_history(booking_id,actor_id,from_status,to_status)
    VALUES(?,?,?,?)`,
  ).run(key, actorId, from, to);
  if (reason) db.prepare('INSERT INTO booking_reasons VALUES(?,?)').run(row.lastInsertRowid, reason);
}
function changeStatus(db, key, actorId, from, to, reason) {
  db.prepare('UPDATE booking_requests SET status=? WHERE id=?').run(to, key);
  history(db, key, actorId, from, to, reason);
}
function notifyGuest(db, booking) {
  const label = booking.status === 'accepted' ? 'được chấp nhận' : 'bị từ chối';
  notify(db, booking.guestId, 'booking', `Yêu cầu #${booking.id} tại ${booking.homestayName} ${label}.`, '/yeu-cau');
}
export const reviewSelect = `SELECT v.id,v.booking_id bookingId,v.rating,v.comment,v.created_at createdAt,
  v.updated_at updatedAt,v.reply,v.replied_at repliedAt,v.hidden,v.hidden_reason hiddenReason,v.is_demo isDemo,
  u.name guestName,h.id homestayId,h.name homestayName,h.owner_id ownerId,b.guest_id guestId
  FROM reviews v JOIN booking_requests b ON b.id=v.booking_id JOIN users u ON u.id=b.guest_id
  JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id`;
// Chặn khách gửi lại yêu cầu trùng ngày cho cùng loại phòng khi yêu cầu cũ còn hiệu lực.
function ensureNotDuplicate(db, guest, room, start, end, except = 0) {
  const dup = db
    .prepare(
      `SELECT id FROM booking_requests WHERE guest_id=? AND room_type_id=? AND id<>?
    AND status IN ('pending','accepted') AND check_in<? AND check_out>? LIMIT 1`,
    )
    .get(guest, room, except, end, start);
  if (dup) fail(409, `Bạn đã có yêu cầu #${dup.id} cho loại phòng này trong khoảng ngày giao nhau.`);
}
function bookingInput(body, partial) {
  const all = ['roomTypeId', 'checkIn', 'checkOut', 'guests', 'rooms', 'phone', 'note'];
  const data = fields(body, all, partial ? [] : ['roomTypeId', 'checkIn', 'checkOut', 'guests']);
  if (data.phone !== undefined) data.phone = phone(data.phone);
  if (data.note !== undefined)
    data.note = data.note === null || data.note === '' ? null : string(data.note, 1000);
  return data;
}
function saveContact(db, key, { phone: tel, note }) {
  if (tel === undefined && note === undefined) return;
  // Trường vắng mặt giữ nguyên giá trị. Chuỗi trống đã được chuẩn hoá thành null để xoá.
  db.prepare(`INSERT INTO booking_contacts(booking_id,phone,note) VALUES(?,?,?)
    ON CONFLICT(booking_id) DO UPDATE SET
      phone=CASE WHEN ? THEN excluded.phone ELSE phone END,
      note=CASE WHEN ? THEN excluded.note ELSE note END`).run(
    key,
    tel ?? null,
    note ?? null,
    Number(tel !== undefined),
    Number(note !== undefined),
  );
}
function checkRoom(db, roomTypeId, guests, rooms) {
  const room = found(
    db
      .prepare(
        `SELECT r.*,h.owner_id ownerId,json_extract(h.details,'$.instantBook') instantBook,
      coalesce(json_extract(h.details,'$.paused'),0) paused FROM room_types r
    JOIN homestays h ON h.id=r.homestay_id WHERE r.id=? AND h.status='approved'`,
      )
      .get(roomTypeId),
  );
  if (room.paused) fail(409, 'Homestay đang tạm ngừng nhận yêu cầu đặt chỗ.');
  check(rooms <= room.quantity && guests <= room.capacity * rooms, 'Số phòng hoặc số khách vượt sức chứa.');
  return room;
}
function ensureAvailable(db, key, start, end, count) {
  const conflict = db
    .prepare(
      `SELECT 1 FROM availability WHERE room_type_id=?
    AND start_day<? AND end_day>? AND available<? LIMIT 1`,
    )
    .get(key, end, start, count);
  if (conflict) fail(409, 'Không còn đủ phòng trong thời gian này.');
}

router.use(requireRole('guest', 'owner'));
router.get('/', (req, res) => {
  const field = req.user.role === 'guest' ? 'b.guest_id' : 'h.owner_id';
  const data = req.db.prepare(bookingSelect + ` WHERE ${field}=? ORDER BY b.id DESC`).all(req.user.id);
  res.json({ data });
});
router.get('/:id', (req, res) => {
  res.json({ data: getBooking(req.db, req.user, id(req.params.id)) });
});
router.post('/', requireRole('guest'), (req, res) => {
  const { db, user } = req;
  const input = bookingInput(req.body);
  const { roomTypeId, checkIn, checkOut, guests, rooms = 1 } = input;
  dates(checkIn, checkOut);
  check(checkIn >= today(), 'Ngày nhận phòng không được ở quá khứ.');
  integer(roomTypeId);
  integer(guests, 100000);
  integer(rooms, 1000);
  const data = transaction(db, () => {
    const room = checkRoom(db, roomTypeId, guests, rooms);
    ensureNotDuplicate(db, user.id, roomTypeId, checkIn, checkOut);
    ensureAvailable(db, roomTypeId, checkIn, checkOut, rooms);
    const { lastInsertRowid: key } = db
      .prepare(
        `INSERT INTO booking_requests
      (guest_id,room_type_id,check_in,check_out,guests,rooms) VALUES(?,?,?,?,?,?)`,
      )
      .run(user.id, roomTypeId, checkIn, checkOut, guests, rooms);
    saveContact(db, key, input);
    history(db, key, user.id, null, 'pending');
    // Chính sách của chủ nhà chỉ áp dụng lúc tạo, sau khi đã kiểm tra toàn kỳ trong giao dịch.
    if (room.instantBook) changeStatus(db, key, room.ownerId, 'pending', 'accepted', 'Tự động xác nhận');
    const booking = getBooking(db, user, key);
    if (booking.status === 'accepted') notifyGuest(db, booking);
    const title = room.instantBook
      ? `Yêu cầu #${key} tại ${booking.homestayName} đã được tự động xác nhận.`
      : `Yêu cầu mới #${key} tại ${booking.homestayName}.`;
    notify(db, booking.ownerId, 'booking', title, `/quan-ly/yeu-cau/${key}`);
    return booking;
  });
  res.status(201).json({ data });
});
// Khách sửa yêu cầu khi còn chờ xử lý; trigger fixed_booking chặn ở tầng DB nếu đã đổi trạng thái.
router.patch('/:id', requireRole('guest'), (req, res) => {
  const { db, user } = req;
  const key = id(req.params.id);
  const input = bookingInput(req.body, true);
  check(Object.keys(input).length, 'Không có thay đổi.');
  const data = transaction(db, () => {
    const current = getBooking(db, user, key);
    permit(current.guestId === user.id);
    if (current.status !== 'pending') fail(409, 'Chỉ sửa được yêu cầu đang chờ xử lý.');
    const next = {
      roomTypeId: input.roomTypeId ?? current.roomTypeId,
      checkIn: input.checkIn ?? current.checkIn,
      checkOut: input.checkOut ?? current.checkOut,
      guests: input.guests ?? current.guests,
      rooms: input.rooms ?? current.rooms,
    };
    dates(next.checkIn, next.checkOut);
    check(next.checkIn >= today(), 'Ngày nhận phòng không được ở quá khứ.');
    integer(next.roomTypeId);
    integer(next.guests, 100000);
    integer(next.rooms, 1000);
    // Chỉ đổi sang loại phòng khác của cùng homestay.
    const room = found(db.prepare('SELECT homestay_id FROM room_types WHERE id=?').get(next.roomTypeId));
    check(room.homestay_id === current.homestayId, 'Chỉ chọn loại phòng của cùng homestay.');
    checkRoom(db, next.roomTypeId, next.guests, next.rooms);
    ensureNotDuplicate(db, user.id, next.roomTypeId, next.checkIn, next.checkOut, key);
    ensureAvailable(db, next.roomTypeId, next.checkIn, next.checkOut, next.rooms);
    db.prepare(
      'UPDATE booking_requests SET room_type_id=?,check_in=?,check_out=?,guests=?,rooms=? WHERE id=?',
    ).run(next.roomTypeId, next.checkIn, next.checkOut, next.guests, next.rooms, key);
    saveContact(db, key, input);
    const row = db.prepare(
      `INSERT INTO booking_status_history(booking_id,actor_id,from_status,to_status) VALUES(?,?,'pending','pending')`,
    ).run(key, user.id);
    db.prepare('INSERT INTO booking_reasons VALUES(?,?)').run(row.lastInsertRowid, 'Khách sửa yêu cầu');
    notify(db, current.ownerId, 'booking', `Khách đã sửa yêu cầu #${key}.`, `/quan-ly/yeu-cau/${key}`);
    return getBooking(db, user, key);
  });
  res.json({ data });
});
router.post('/:id/review', requireRole('guest'), (req, res) => {
  const { db, user } = req;
  const key = id(req.params.id);
  const body = fields(req.body, ['rating', 'comment'], ['rating', 'comment']);
  integer(body.rating, 5);
  const comment = string(body.comment, 2000);
  const data = transaction(db, () => {
    const booking = getBooking(db, user, key);
    permit(booking.guestId === user.id);
    if (booking.status !== 'accepted' || booking.checkOut > today())
      fail(403, 'Chỉ đánh giá được sau khi kết thúc kỳ lưu trú đã được chấp nhận.');
    if (booking.reviewId) fail(409, 'Bạn đã đánh giá yêu cầu này.');
    const row = db
      .prepare('INSERT INTO reviews(booking_id,rating,comment) VALUES(?,?,?)')
      .run(key, body.rating, comment);
    notify(db, booking.ownerId, 'review', `Đánh giá mới ${body.rating}★ cho ${booking.homestayName}.`, `/quan-ly/danh-gia`);
    return db.prepare(reviewSelect + ' WHERE v.id=?').get(row.lastInsertRowid);
  });
  res.status(201).json({ data });
});
router.patch('/:id/status', (req, res) => {
  const { db, user } = req;
  const key = id(req.params.id);
  const { status, reason } = statusChange(req.body);
  check(['cancelled', 'accepted', 'rejected'].includes(status), 'Trạng thái không hợp lệ.');
  const data = transaction(db, () => {
    const current = getBooking(db, user, key);
    const cancel = status === 'cancelled';
    permit(cancel ? user.id === current.guestId : user.id === current.ownerId);
    if (current.status !== 'pending' && !(cancel && current.status === 'accepted'))
      fail(409, 'Không thể chuyển trạng thái yêu cầu này.');
    if (status === 'accepted') {
      if (
        db.prepare('SELECT status FROM homestays WHERE id=?').get(current.homestayId).status !==
        'approved'
      )
        fail(409, 'Homestay chưa được duyệt.');
      ensureAvailable(db, current.roomTypeId, current.checkIn, current.checkOut, current.rooms);
    }
    changeStatus(db, key, user.id, current.status, status, reason);
    const booking = getBooking(db, user, key);
    if (cancel)
      notify(db, current.ownerId, 'booking', `Yêu cầu #${key} đã bị khách huỷ.`, `/quan-ly/yeu-cau/${key}`);
    else notifyGuest(db, booking);
    return booking;
  });
  res.json({ data });
});
export default router;
