import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { fold, transaction } from '../db.js';
import { areaNames, listings } from '../services/homestay.service.js';
import { peak, spans as occupancy } from '../availability.js';
import { rawImage, parseImage, saveImage, removeImage } from '../services/upload.js';
import { check, dates, email, fail, fields, found, id, integer, permit, string } from '../validate.js';
import { requireRole } from './auth.routes.js';
import { audit } from '../audit.js';
import { notify } from '../notify.js';

const router = Router();
// Quản trị viên sửa homestay thay chủ nhà; phần vận hành hằng ngày và xoá chỉ dành cho chủ.
router.use(requireRole('owner', 'admin'));
router.use(['/bookings', '/quick-replies', '/blocks', '/room-types/:id/blocks', '/room-types/:id/availability'], requireRole('owner'));

// Lấy cả khách và homestay từ yêu cầu đã gửi cho chủ đang đăng nhập.
router.post('/bookings/:id/conversation', (req, res) => {
  const { db, user } = req;
  const data = transaction(db, () => {
    const booking = found(db.prepare(`SELECT b.guest_id guest,r.homestay_id home,u.role FROM booking_requests b
      JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id
      JOIN users u ON u.id=b.guest_id WHERE b.id=? AND h.owner_id=?`).get(id(req.params.id), user.id));
    if (booking.role !== 'guest') fail(409, 'Tài khoản này không còn là khách hàng.');
    db.prepare(`INSERT INTO conversations(guest_id,owner_id,homestay_id) VALUES(?,?,?)
      ON CONFLICT(guest_id,homestay_id) DO NOTHING`).run(booking.guest, user.id, booking.home);
    return db.prepare('SELECT id FROM conversations WHERE guest_id=? AND homestay_id=?').get(booking.guest, booking.home);
  });
  res.json({ data });
});

function owned(req, key) {
  const home = found(req.db.prepare('SELECT * FROM homestays WHERE id=?').get(key));
  permit(req.user.role === 'admin' || home.owner_id === req.user.id);
  return home;
}
function detail(req, key) {
  return found(listings(req.db, req.user, { manage: true, id: key })[0]);
}
// Chủ nhà sửa nội dung thì chờ duyệt lại; quản trị viên là người duyệt nên giữ trạng thái, ghi nhật ký và báo chủ nhà.
function edited(req, home) {
  if (req.user.role !== 'admin') return req.db.prepare("UPDATE homestays SET status='pending' WHERE id=?").run(home.id);
  audit(req, 'home.update', 'homestay', home.id, home.name);
  if (home.status === 'approved')
    notify(req.db, home.owner_id, 'moderation', `Quản trị viên đã cập nhật homestay ${home.name}.`, '/quan-ly/homestay/' + home.id);
}
// Xét quyền và ghi nội dung trong cùng giao dịch.
function edit(req, key, work) {
  return transaction(req.db, () => {
    const home = owned(req, key);
    const result = work(home);
    edited(req, home);
    return result ?? detail(req, key);
  });
}
const homeFields = ['name', 'areaId', 'address', 'description', 'hotline', 'email'];
export function homeValues(body, old) {
  fields(body, homeFields, old ? [] : homeFields);
  const area = body.areaId === undefined ? old.area_id : body.areaId;
  check(areaNames.has(area), 'Khu vực không hợp lệ.');
  const h = { ...old, ...body };
  const phone = string(h.hotline, 25);
  check(
    /^\+?[0-9][0-9 .()-]{6,23}$/.test(phone) && phone.replace(/\D/g, '').length >= 8,
    'Số điện thoại không hợp lệ.',
  );
  return [
    string(h.name),
    area,
    string(h.address, 300),
    string(h.description, 5000),
    phone,
    email(h.email),
  ];
}
export function createHome(db, ownerId, values) {
  const slug = fold(values[0]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'homestay';
  return db.prepare(`INSERT INTO homestays(owner_id,slug,name,area_id,address,description,hotline,email)
    VALUES(?,?,?,?,?,?,?,?)`).run(ownerId, slug + '-' + randomUUID(), ...values).lastInsertRowid;
}
router.get('/homestays', requireRole('owner'), (req, res) => {
  res.json({ data: listings(req.db, req.user, { manage: true, ownerId: req.user.id }) });
});
router.get('/homestays/:id', (req, res) => {
  const key = id(req.params.id);
  owned(req, key);
  res.json({ data: detail(req, key) });
});
router.post('/homestays', requireRole('owner'), (req, res) => {
  const values = homeValues(req.body);
  if (req.db.prepare("SELECT count(*) n FROM homestays WHERE owner_id=? AND status='pending'").get(req.user.id).n >= 3)
    fail(409, 'Tối đa 3 homestay đang chờ duyệt. Vui lòng đợi quản trị viên duyệt trước khi đăng thêm.');
  res.status(201).json({ data: detail(req, createHome(req.db, req.user.id, values)) });
});
router.patch('/homestays/:id', (req, res) => {
  const key = id(req.params.id);
  const data = edit(req, key, (home) => {
    req.db
      .prepare(
        `UPDATE homestays SET name=?,area_id=?,address=?,description=?,hotline=?,email=? WHERE id=?`,
      )
      .run(...homeValues(req.body, home), key);
  });
  res.json({ data });
});
router.delete('/homestays/:id', requireRole('owner'), (req, res) => {
  const key = id(req.params.id);
  const photos = transaction(req.db, () => {
    owned(req, key);
    const rows = req.db.prepare('SELECT path FROM images WHERE homestay_id=?').all(key);
    req.db.prepare('DELETE FROM homestays WHERE id=?').run(key);
    return rows;
  });
  for (const photo of photos) removeImage(req.uploadDir, photo.path);
  res.json({ data: { id: key } });
});

const roomFields = ['name', 'capacity', 'price', 'quantity'];
function roomValues(body, old) {
  fields(body, roomFields, old ? [] : roomFields);
  const r = { ...old, ...body };
  return [string(r.name), integer(r.capacity, 100), integer(r.price, 1e9, 0), integer(r.quantity, 1000)];
}
function getRoom(db, key) {
  return found(
    db
      .prepare(
        'SELECT id,homestay_id homestayId,name,capacity,price,quantity FROM room_types WHERE id=?',
      )
      .get(key),
  );
}
router.get('/room-types/:id/availability', (req, res) => {
  const room = getRoom(req.db, id(req.params.id));
  owned(req, room.homestayId);
  const { checkIn, checkOut } = req.query;
  dates(checkIn, checkOut);
  const spans = req.db.prepare(`SELECT start_day start,end_day end,occupied FROM ${occupancy('$room', '$from', '$to')}
    WHERE end_day>$from AND start_day<$to AND occupied>0 ORDER BY start_day`)
    .all({ $room: room.id, $from: checkIn, $to: checkOut });
  const available = spans.reduce((n, span) => Math.min(n, room.quantity - span.occupied), room.quantity);
  res.json({ data: { quantity: room.quantity, available, spans } });
});
router.post('/homestays/:id/room-types', (req, res) => {
  const key = id(req.params.id);
  const data = edit(req, key, () => {
    const row = req.db
      .prepare('INSERT INTO room_types(homestay_id,name,capacity,price,quantity) VALUES(?,?,?,?,?)')
      .run(key, ...roomValues(req.body));
    return getRoom(req.db, row.lastInsertRowid);
  });
  res.status(201).json({ data });
});
router.patch('/room-types/:id', (req, res) => {
  const key = id(req.params.id);
  const data = edit(req, getRoom(req.db, key).homestayId, (home) => {
    const room = getRoom(req.db, key);
    permit(room.homestayId === home.id);
    req.db
      .prepare('UPDATE room_types SET name=?,capacity=?,price=?,quantity=? WHERE id=?')
      .run(...roomValues(req.body, room), key);
    return getRoom(req.db, key);
  });
  res.json({ data });
});
router.delete('/room-types/:id', (req, res) => {
  const key = id(req.params.id);
  const data = edit(req, getRoom(req.db, key).homestayId, (home) => {
    found(
      req.db.prepare('DELETE FROM room_types WHERE id=? AND homestay_id=?').run(key, home.id).changes,
    );
    return { id: key };
  });
  res.json({ data });
});
router.put('/homestays/:id/amenities', (req, res) => {
  const key = id(req.params.id);
  const { amenityIds } = fields(req.body, ['amenityIds'], ['amenityIds']);
  check(
    Array.isArray(amenityIds) &&
      amenityIds.length <= 100 &&
      new Set(amenityIds).size === amenityIds.length,
    'Cần danh sách mã tiện nghi không trùng lặp.',
  );
  const data = edit(req, key, () => {
    req.db.prepare('DELETE FROM homestay_amenities WHERE homestay_id=?').run(key);
    for (const value of amenityIds) {
      check(
        req.db.prepare('SELECT 1 FROM amenities WHERE id=?').get(integer(value)),
        'Tiện nghi không tồn tại.',
      );
      req.db.prepare('INSERT INTO homestay_amenities VALUES(?,?)').run(key, value);
    }
  });
  res.json({ data });
});
async function writeImage(req, res, previous) {
  const key = previous?.homestay_id ?? id(req.params.id);
  owned(req, key);
  const file = await parseImage(req);
  const path = saveImage(req.uploadDir, file);
  let data;
  try {
    data = edit(req, key, () => {
      if (previous) {
        found(
          req.db
            .prepare('UPDATE images SET path=? WHERE id=? AND homestay_id=? AND path=?')
            .run(path, previous.id, key, previous.path).changes,
        );
        return { id: previous.id, homestayId: key, path };
      }
      if (req.db.prepare('SELECT count(*) n FROM images WHERE homestay_id=?').get(key).n >= 20)
        fail(409, 'Mỗi homestay tối đa 20 ảnh.');
      const row = req.db.prepare('INSERT INTO images(homestay_id,path) VALUES(?,?)').run(key, path);
      return { id: row.lastInsertRowid, homestayId: key, path };
    });
  } catch (err) {
    removeImage(req.uploadDir, path);
    throw err;
  }
  if (previous) removeImage(req.uploadDir, previous.path);
  res.status(previous ? 200 : 201).json({ data });
}
router.post('/homestays/:id/images', rawImage, (req, res) => writeImage(req, res));
router.put('/images/:id', rawImage, (req, res) => {
  const photo = found(req.db.prepare('SELECT * FROM images WHERE id=?').get(id(req.params.id)));
  return writeImage(req, res, photo);
});
router.delete('/images/:id', (req, res) => {
  const key = id(req.params.id);
  const photo = found(req.db.prepare('SELECT * FROM images WHERE id=?').get(key));
  const data = edit(req, photo.homestay_id, (home) => {
    found(
      req.db
        .prepare('DELETE FROM images WHERE id=? AND homestay_id=? AND path=?')
        .run(key, home.id, photo.path).changes,
    );
    return { id: key };
  });
  removeImage(req.uploadDir, photo.path);
  res.json({ data });
});
// Chặn ngày: phòng bị chặn được tính như đã có khách nên không nhận thêm yêu cầu.
const blockReasons = { bao_tri: 'Bảo trì', dung_rieng: 'Dùng riêng', khac: 'Khác' };
const blockSelect = `SELECT k.id,k.room_type_id roomTypeId,k.start_date startDate,k.end_date endDate,k.rooms,
  k.reason,k.note,k.created_at createdAt FROM room_blocks k`;
router.get('/room-types/:id/blocks', (req, res) => {
  const room = getRoom(req.db, id(req.params.id));
  owned(req, room.homestayId);
  res.json({ data: req.db.prepare(blockSelect + ' WHERE k.room_type_id=? ORDER BY k.start_date').all(room.id) });
});
router.post('/room-types/:id/blocks', (req, res) => {
  const body = fields(req.body, ['startDate', 'endDate', 'rooms', 'reason', 'note'], ['startDate', 'endDate', 'rooms', 'reason']);
  dates(body.startDate, body.endDate);
  check(Object.hasOwn(blockReasons, body.reason), 'Lý do chặn không hợp lệ.');
  const note = body.note == null || body.note === '' ? null : string(body.note, 500);
  const data = transaction(req.db, () => {
    const room = getRoom(req.db, id(req.params.id));
    owned(req, room.homestayId);
    const rooms = integer(body.rooms, room.quantity);
    const { n: busy } = req.db.prepare(`SELECT ${peak('$room', '$from', '$to')} n`)
      .get({ $room: room.id, $from: body.startDate, $to: body.endDate });
    if (busy + rooms > room.quantity)
      fail(409, `Chỉ còn ${room.quantity - busy} phòng trống trong khoảng này, không thể chặn ${rooms} phòng.`);
    const row = req.db.prepare(`INSERT INTO room_blocks(room_type_id,start_date,end_date,rooms,reason,note,created_by)
      VALUES(?,?,?,?,?,?,?)`).run(room.id, body.startDate, body.endDate, rooms, body.reason, note, req.user.id);
    return req.db.prepare(blockSelect + ' WHERE k.id=?').get(row.lastInsertRowid);
  });
  res.status(201).json({ data });
});
router.delete('/blocks/:id', (req, res) => {
  const key = id(req.params.id);
  transaction(req.db, () => {
    const block = found(req.db.prepare('SELECT room_type_id FROM room_blocks WHERE id=?').get(key));
    owned(req, getRoom(req.db, block.room_type_id).homestayId);
    req.db.prepare('DELETE FROM room_blocks WHERE id=?').run(key);
  });
  res.json({ data: { id: key } });
});

// Tạm ngừng, đặt ngay và giờ nhận/trả không phải nội dung kiểm duyệt; đổi nội quy hay chính sách huỷ thì duyệt lại.
router.patch('/homestays/:id/settings', (req, res) => {
  const key = id(req.params.id);
  const body = fields(req.body, ['paused', 'instantBook', 'checkIn', 'checkOut', 'rules', 'cancellation']);
  for (const k of ['paused', 'instantBook'])
    check(body[k] === undefined || typeof body[k] === 'boolean', `Trường ${k} phải là true hoặc false.`);
  for (const k of ['checkIn', 'checkOut'])
    check(body[k] === undefined || /^([01]\d|2[0-3]):[0-5]\d$/.test(body[k]), 'Giờ phải có dạng HH:MM.');
  const patch = {};
  if (body.paused !== undefined) patch.paused = body.paused ? 1 : 0;
  if (body.instantBook !== undefined) patch.instantBook = body.instantBook;
  for (const k of ['checkIn', 'checkOut']) if (body[k] !== undefined) patch[k] = body[k];
  for (const k of ['rules', 'cancellation'])
    if (body[k] !== undefined) patch[k] = body[k] === '' ? null : string(body[k], 2000);
  const data = transaction(req.db, () => {
    const home = owned(req, key);
    const old = JSON.parse(home.details);
    const changed = ['rules', 'cancellation'].some((k) => k in patch && patch[k] !== (old[k] ?? null));
    req.db.prepare('UPDATE homestays SET details=json_patch(details,?) WHERE id=?').run(JSON.stringify(patch), key);
    if (req.user.role === 'admin' || (changed && home.status === 'approved')) edited(req, home);
    return detail(req, key);
  });
  res.json({ data });
});

const replySelect = 'SELECT id,title,body,created_at createdAt FROM quick_replies';
function replyValues(body, old) {
  fields(body, ['title', 'body'], old ? [] : ['title', 'body']);
  const r = { ...old, ...body };
  return [string(r.title, 100), string(r.body, 1000)];
}
router.get('/quick-replies', (req, res) => {
  res.json({ data: req.db.prepare(replySelect + ' WHERE owner_id=? ORDER BY id').all(req.user.id) });
});
router.post('/quick-replies', (req, res) => {
  check(req.db.prepare('SELECT count(*) n FROM quick_replies WHERE owner_id=?').get(req.user.id).n < 30, 'Tối đa 30 mẫu trả lời.');
  const row = req.db.prepare('INSERT INTO quick_replies(owner_id,title,body) VALUES(?,?,?)').run(req.user.id, ...replyValues(req.body));
  res.status(201).json({ data: req.db.prepare(replySelect + ' WHERE id=?').get(row.lastInsertRowid) });
});
router.patch('/quick-replies/:id', (req, res) => {
  const key = id(req.params.id);
  const old = found(req.db.prepare(replySelect + ' WHERE id=? AND owner_id=?').get(key, req.user.id));
  req.db.prepare('UPDATE quick_replies SET title=?,body=? WHERE id=?').run(...replyValues(req.body, old), key);
  res.json({ data: req.db.prepare(replySelect + ' WHERE id=?').get(key) });
});
router.delete('/quick-replies/:id', (req, res) => {
  const key = id(req.params.id);
  found(req.db.prepare('DELETE FROM quick_replies WHERE id=? AND owner_id=?').run(key, req.user.id).changes);
  res.json({ data: { id: key } });
});
export default router;
