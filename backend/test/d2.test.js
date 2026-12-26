import './env.js';
import './clock.js';
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
import { start } from './http.js';

const dir = mkdtempSync(join(tmpdir(), 'banstay-d2-'));
const db = openDatabase(join(dir, 'test.sqlite'));
let app;
const tokens = {};

async function raw(url, method = 'GET', who, body) {
  const headers = {};
  if (who) headers.authorization = 'Bearer ' + (tokens[who] ?? who);
  if (body) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  }
  return app.fetch('/api' + url, { headers, method, body });
}
async function call(url, method = 'GET', who, body, code = 200) {
  const res = await raw(url, method, who, body);
  const result = await res.json();
  assert.equal(res.status, code, `${method} ${url} → ${res.status} ${result.message || ''}`);
  return code < 400 ? result : result.message;
}
const login = async (user, code = 200) =>
  (await call('/auth/login', 'POST', null, { email: user + '@example.test', password: 'Demo1234' }, code)).data?.token;
const userId = name => db.prepare('SELECT id FROM users WHERE email=?').get(name + '@example.test').id;
// Loại phòng đầu tiên của owner1 thuộc homestay đã duyệt.
let room;

before(async () => {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
  for (const user of ['guest1', 'guest2', 'guest3', 'guest5', 'owner1', 'owner2', 'admin']) tokens[user] = await login(user);
  room = db.prepare(`SELECT r.id,r.quantity,r.capacity FROM room_types r JOIN homestays h ON h.id=r.homestay_id
    WHERE h.owner_id=? AND h.status='approved' ORDER BY r.id LIMIT 1`).get(userId('owner1'));
});
after(() => {
  app?.close();
  db.close();
  rmSync(dir, { force: true, recursive: true });
});

test('D2-01 – Chặn ngày: chỉ chủ nhà, không chặn quá số phòng, khách không đặt được ngày bị chặn', async () => {
  const range = { startDate: '2027-05-01', endDate: '2027-05-03' };
  await call(`/owner/room-types/${room.id}/blocks`, 'POST', 'owner2', { ...range, rooms: 1, reason: 'bao_tri' }, 403);
  await call(`/owner/room-types/${room.id}/blocks`, 'POST', 'owner1', { ...range, rooms: 1, reason: 'sai' }, 400);
  await call(`/owner/room-types/${room.id}/blocks`, 'POST', 'owner1', { ...range, rooms: room.quantity + 1, reason: 'bao_tri' }, 400);
  const { data: block } = await call(`/owner/room-types/${room.id}/blocks`, 'POST', 'owner1',
    { ...range, rooms: room.quantity, reason: 'dung_rieng', note: 'Thử' }, 201);
  const msg = await call(`/owner/room-types/${room.id}/blocks`, 'POST', 'owner1', { ...range, rooms: 1, reason: 'khac' }, 409);
  assert.match(msg, /Chỉ còn 0 phòng trống/);
  const { data: stock } = await call(`/owner/room-types/${room.id}/availability?checkIn=2027-05-02&checkOut=2027-05-04`, 'GET', 'owner1');
  assert.equal(stock.available, 0);
  await call('/bookings', 'POST', 'guest5', { roomTypeId: room.id, checkIn: '2027-05-01', checkOut: '2027-05-02', guests: 1 }, 409);
  const { data: list } = await call(`/owner/room-types/${room.id}/blocks`, 'GET', 'owner1');
  assert.ok(list.some(b => b.id === block.id && b.reason === 'dung_rieng'));
  await call(`/owner/blocks/${block.id}`, 'DELETE', 'owner2', undefined, 403);
  await call(`/owner/blocks/${block.id}`, 'DELETE', 'owner1');
  await call('/bookings', 'POST', 'guest5', { roomTypeId: room.id, checkIn: '2027-05-01', checkOut: '2027-05-02', guests: 1 }, 201);
});

test('D2-02 – Tạm ngừng nhận yêu cầu và chính sách không đưa homestay về chờ duyệt', async () => {
  const home = db.prepare('SELECT homestay_id id FROM room_types WHERE id=?').get(room.id).id;
  const { data } = await call(`/owner/homestays/${home}/settings`, 'PATCH', 'owner1',
    { paused: true, checkIn: '14:00', rules: 'Không hút thuốc trong phòng.' });
  assert.equal(data.paused, true);
  // Đổi nội quy phải duyệt lại; duyệt xong mới đặt tiếp được.
  assert.equal(data.status, 'pending');
  assert.equal(data.rules, 'Không hút thuốc trong phòng.');
  await call(`/admin/homestays/${home}/status`, 'PATCH', 'admin', { status: 'approved' });
  await call('/bookings', 'POST', 'guest3', { roomTypeId: room.id, checkIn: '2027-07-01', checkOut: '2027-07-02', guests: 1 }, 409);
  await call(`/owner/homestays/${home}/settings`, 'PATCH', 'owner1', { checkIn: '25:00' }, 400);
  await call(`/owner/homestays/${home}/settings`, 'PATCH', 'owner2', { paused: false }, 403);
  await call(`/owner/homestays/${home}/settings`, 'PATCH', 'owner1', { paused: false });
  await call('/bookings', 'POST', 'guest3', { roomTypeId: room.id, checkIn: '2027-07-01', checkOut: '2027-07-02', guests: 1 }, 201);
});

test('D2-03 – Mẫu trả lời nhanh chỉ thuộc chủ đã tạo', async () => {
  const { data: seeded } = await call('/owner/quick-replies', 'GET', 'owner1');
  assert.equal(seeded.length, 2);
  const { data } = await call('/owner/quick-replies', 'POST', 'owner1', { title: 'Giờ nhận phòng', body: 'Nhận phòng từ 14:00.' }, 201);
  await call(`/owner/quick-replies/${data.id}`, 'PATCH', 'owner2', { title: 'Sửa' }, 404);
  const { data: edited } = await call(`/owner/quick-replies/${data.id}`, 'PATCH', 'owner1', { body: 'Nhận phòng từ 13:00.' });
  assert.equal(edited.body, 'Nhận phòng từ 13:00.');
  await call('/owner/quick-replies', 'POST', 'owner1', { title: '', body: 'x' }, 400);
  await call('/owner/quick-replies', 'GET', 'guest1', undefined, 403);
  await call(`/owner/quick-replies/${data.id}`, 'DELETE', 'owner1');
});

test('D2-04 – Đổi vai trò, buộc đăng xuất và lịch sử đăng nhập', async () => {
  const admin = userId('admin');
  await call(`/admin/users/${admin}/role`, 'PATCH', 'admin', { role: 'guest' }, 403);
  assert.match(await call(`/admin/users/${userId('owner2')}/role`, 'PATCH', 'admin', { role: 'guest' }, 409), /còn homestay/);
  await call(`/admin/users/${userId('guest15')}/role`, 'PATCH', 'admin', { role: 'boss' }, 400);
  const fresh = db.prepare(`SELECT id FROM users WHERE role='guest' AND id NOT IN (SELECT guest_id FROM booking_requests
    WHERE status IN ('pending','accepted')) AND id NOT IN (SELECT guest_id FROM conversations) LIMIT 1`).get();
  if (fresh) {
    const { data } = await call(`/admin/users/${fresh.id}/role`, 'PATCH', 'admin', { role: 'owner' });
    assert.equal(data.role, 'owner');
  }
  const { data: detail } = await call(`/admin/users/${userId('guest1')}`, 'GET', 'admin');
  assert.ok(detail.logins.length >= 1);
  const { data: out } = await call(`/admin/users/${userId('guest2')}/logout`, 'POST', 'admin');
  assert.ok(out.sessions >= 1);
  await call('/auth/me', 'GET', 'guest2', undefined, 401);
  await call(`/admin/users/${userId('guest1')}/logout`, 'POST', 'owner1', undefined, 403);
});

test('D2-05 – Nhật ký hoạt động ghi đăng nhập, khoá tài khoản và lọc theo hành động', async () => {
  await login('guest3');
  await call('/auth/login', 'POST', null, { email: 'guest3@example.test', password: 'Sai12345' }, 401);
  await call(`/admin/users/${userId('guest14')}/lock`, 'PATCH', 'admin', { locked: true });
  const { data, total, limit } = await call('/admin/audit?action=auth.login&limit=200&page=1', 'GET', 'admin');
  assert.equal(limit, 200);
  await call('/admin/audit?limit=999', 'GET', 'admin', undefined, 400);
  assert.ok(total >= 1 && data.every(r => r.action === 'auth.login'));
  const { data: failed } = await call('/admin/audit?action=auth.login_failed', 'GET', 'admin');
  assert.ok(failed.length);
  const { data: locks } = await call('/admin/audit?action=user.lock', 'GET', 'admin');
  assert.ok(locks.some(r => r.targetId === userId('guest14') && r.actorName));
  await call('/admin/audit', 'GET', 'owner1', undefined, 403);
});

test('D2-06 – Xử lý báo cáo vi phạm: ẩn đánh giá, đóng báo cáo trùng, báo người gửi', async () => {
  const { data: open } = await call('/admin/reports?status=new', 'GET', 'admin');
  const report = open.find(r => r.targetType === 'review');
  assert.ok(report?.target?.content);
  await call(`/admin/reports/${report.id}`, 'PATCH', 'admin', { status: 'resolved', action: 'hide' }, 400);
  await call(`/admin/reports/${report.id}`, 'PATCH', 'admin', { status: 'dismissed', action: 'hide', resolution: 'x' }, 400);
  const { data } = await call(`/admin/reports/${report.id}`, 'PATCH', 'admin',
    { status: 'resolved', action: 'hide', resolution: 'Ngôn từ không phù hợp.' });
  assert.equal(data.status, 'resolved');
  assert.equal(data.target.hidden, 1);
  await call(`/admin/reports/${report.id}`, 'PATCH', 'admin', { status: 'dismissed', resolution: 'Lại' }, 400);
  const note = db.prepare("SELECT title FROM notifications WHERE user_id=? AND type='report' ORDER BY id DESC").get(report.reporterId);
  assert.match(note.title, /đã được xử lý/);
  const { data: reviews } = await call('/admin/reviews', 'GET', 'admin');
  assert.ok('reportCount' in reviews[0]);
  await call('/admin/reports', 'GET', 'guest1', undefined, 403);
});

test('D2-07 – Ẩn tin nhắn bị báo cáo, hai bên chỉ thấy thông báo đã ẩn', async () => {
  const chat = db.prepare(`SELECT c.id,c.guest_id guest,m.id message FROM conversations c JOIN messages m ON m.conversation_id=c.id
    WHERE c.guest_id=? AND m.sender_id=c.owner_id LIMIT 1`).get(userId('guest1'));
  const { data: sent } = await call('/me/reports', 'POST', 'guest1', { targetType: 'message', targetId: chat.message, reason: 'spam' }, 201);
  await call(`/admin/reports/${sent.id}`, 'PATCH', 'admin', { status: 'resolved', action: 'hide', resolution: 'Tin quảng cáo.' });
  const { data: messages } = await call(`/conversations/${chat.id}/messages`, 'GET', 'guest1');
  const hidden = messages.find(m => m.id === chat.message);
  assert.equal(hidden.hidden, 1);
  assert.match(hidden.content, /đã bị ẩn/);
});

test('D2-08 – Danh mục tiện nghi: thêm, trùng tên, sửa, không xoá mục đang dùng', async () => {
  const { data } = await call('/admin/amenities', 'POST', 'admin', { name: 'Máy sưởi', category: 'Sinh hoạt' }, 201);
  assert.match(await call('/admin/amenities', 'POST', 'admin', { name: 'máy sưởi', category: 'Sinh hoạt' }, 409), /Tên đã tồn tại/);
  await call('/admin/amenities', 'POST', 'admin', { name: 'Hồ bơi', category: 'Khác' }, 400);
  const { data: edited } = await call(`/admin/amenities/${data.id}`, 'PATCH', 'admin', { name: 'Máy sưởi điện' });
  assert.equal(edited.name, 'Máy sưởi điện');
  const used = db.prepare('SELECT amenity_id id FROM homestay_amenities LIMIT 1').get().id;
  assert.match(await call(`/admin/amenities/${used}`, 'DELETE', 'admin', undefined, 409), /còn dữ liệu liên quan/);
  await call(`/admin/amenities/${data.id}`, 'DELETE', 'admin');
  await call('/admin/amenities', 'POST', 'owner1', { name: 'X', category: 'Sinh hoạt' }, 403);
});

test('D2-09 – Sao lưu: tạo, liệt kê, tải về và chặn tên tệp lạ', async () => {
  const { data } = await call('/admin/backups', 'POST', 'admin', undefined, 201);
  assert.ok(data.size > 0);
  const { data: list } = await call('/admin/backups', 'GET', 'admin');
  assert.equal(list[0].name, data.name);
  const res = await raw('/admin/backups/' + data.name, 'GET', 'admin');
  assert.equal(res.status, 200);
  assert.equal((await res.arrayBuffer()).byteLength, data.size);
  await call('/admin/backups/..%2Ftest.sqlite', 'GET', 'admin', undefined, 400);
  await call('/admin/backups', 'POST', 'owner1', undefined, 403);
  await call('/admin/backups', 'GET', null, undefined, 401);
});

test('D2-10 – Thống kê quản trị có số báo cáo vi phạm', async () => {
  const { data } = await call('/admin/stats', 'GET', 'admin');
  assert.equal(typeof data.reportedReviews, 'number');
  assert.ok(Object.values(data.reports).reduce((a, b) => a + b, 0) >= 5);
});

const settings = '/owner/homestays/1/settings';
const detail = '/homestays/nha-co-chu-than';
const instantStay = { roomTypeId: 2, guests: 2, checkIn: '2027-03-10', checkOut: '2027-03-12' };

test('D2-11 – Chỉ đúng chủ được đổi instantBook, chỉ nhận boolean, không phải duyệt lại', async () => {
  assert.equal((await call(detail)).data.instantBook, false);
  await call(settings, 'PATCH', 'owner2', { instantBook: true }, 403);
  await call(settings, 'PATCH', 'owner1', { instantBook: 'true' }, 400);
  assert.equal((await call(detail)).data.instantBook, false);
  const { data: home } = await call(settings, 'PATCH', 'owner1', { instantBook: true });
  assert.equal(home.status, 'approved');
  assert.equal((await call(detail)).data.instantBook, true);
  const { data } = await call('/homestays?instantBook=true');
  assert.ok(data.some(h => h.id === home.id) && data.every(h => h.instantBook === true));
  await call(settings, 'PATCH', 'owner1', { paused: true });
  assert.ok(!(await call('/homestays?instantBook=true')).data.some(h => h.id === home.id));
  await call('/bookings', 'POST', 'guest1', instantStay, 409);
  await call(settings, 'PATCH', 'owner1', { paused: false, instantBook: false });
});

test('D2-12 – Xác nhận tức thì ghi hai mốc, mở liên hệ và báo cả hai bên', async () => {
  await call(settings, 'PATCH', 'owner1', { instantBook: true });
  const { data: b } = await call('/bookings', 'POST', 'guest1', instantStay, 201);
  assert.equal(b.status, 'accepted');
  assert.deepEqual(b.history.map(h => [h.fromStatus, h.toStatus, h.actorId, h.reason]), [
    [null, 'pending', b.guestId, null], ['pending', 'accepted', b.ownerId, 'Tự động xác nhận'],
  ]);
  assert.ok(b.contact.email && b.contact.hotline);
  for (const user of ['guest1', 'owner1']) {
    const { data } = await call('/me/notifications', 'GET', user);
    assert.equal(data.filter(n => n.type === 'booking' && n.title.includes('#' + b.id + ' ')).length, 1);
  }
  await call(`/bookings/${b.id}/status`, 'PATCH', 'owner1', { status: 'accepted' }, 409);
});

test('D2-13 – Thiếu phòng giữa kỳ không tạo yêu cầu, ngày trả phòng nhận khách mới', async () => {
  await call(settings, 'PATCH', 'owner1', { instantBook: true });
  const stay = { ...instantStay, checkIn: '2027-04-10', checkOut: '2027-04-12' };
  await call('/bookings', 'POST', 'guest1', stay, 201);
  const count = () => db.prepare('SELECT count(*) n FROM booking_requests').get().n;
  const before = count();
  await call('/bookings', 'POST', 'guest3', { ...stay, checkIn: '2027-04-09', checkOut: '2027-04-13' }, 409);
  assert.equal(count(), before);
  const { data } = await call('/bookings', 'POST', 'guest3', { ...stay, checkIn: stay.checkOut, checkOut: '2027-04-13' }, 201);
  assert.equal(data.status, 'accepted');
});

test('D2-14 – Tắt xác nhận tức thì giữ yêu cầu chờ, bật lại không xử lý hồi tố', async () => {
  await call(settings, 'PATCH', 'owner1', { instantBook: false });
  const { data: b } = await call('/bookings', 'POST', 'guest1',
    { ...instantStay, checkIn: '2027-08-10', checkOut: '2027-08-12' }, 201);
  assert.equal(b.status, 'pending');
  assert.equal(b.history.length, 1);
  assert.equal(b.contact, undefined);
  await call(settings, 'PATCH', 'owner1', { instantBook: true });
  assert.equal((await call('/bookings/' + b.id, 'GET', 'guest1')).data.status, 'pending');
});
