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

const dir = mkdtempSync(join(tmpdir(), 'banstay-d1-'));
const db = openDatabase(join(dir, 'test.sqlite'));
let app;
const tokens = {};

async function call(url, method = 'GET', who, body, code = 200) {
  const headers = {};
  if (who) headers.authorization = 'Bearer ' + (tokens[who] ?? who);
  if (body) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await app.fetch('/api' + url, { headers, method, body });
  const result = await res.json();
  assert.equal(res.status, code, `${method} ${url} → ${res.status} ${result.message || ''}`);
  return code < 400 ? result : result.message;
}
const login = async (user, password = 'Demo1234', code = 200) =>
  (await call('/auth/login', 'POST', null, { email: user + '@example.test', password }, code)).data
    ?.token;
const stay = { roomTypeId: 2, checkIn: '2027-03-01', checkOut: '2027-03-03', guests: 2 };

before(async () => {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
  for (const user of ['guest1', 'guest2', 'guest4', 'owner1', 'owner2', 'admin'])
    tokens[user] = await login(user);
});
after(() => {
  app?.close();
  db.close();
  rmSync(dir, { force: true, recursive: true });
});

test('D1-01 – Sửa hồ sơ, kiểm tra số điện thoại', async () => {
  const { data } = await call('/auth/me', 'PATCH', 'guest1', { name: 'Khách Một', phone: '0912 345 678' });
  assert.equal(data.phone, '0912345678');
  assert.equal(data.name, 'Khách Một');
  await call('/auth/me', 'PATCH', 'guest1', { phone: '12345' }, 400);
  await call('/auth/me', 'PATCH', 'guest1', { role: 'admin' }, 400);
});

test('D1-02 – Đổi mật khẩu: sai mật khẩu cũ, mật khẩu yếu, đăng xuất thiết bị khác', async () => {
  const other = await login('guest2');
  await call('/auth/password', 'PUT', 'guest2', { currentPassword: 'Sai12345', newPassword: 'Moi12345' }, 400);
  await call('/auth/password', 'PUT', 'guest2', { currentPassword: 'Demo1234', newPassword: 'abcdefgh' }, 400);
  await call('/auth/password', 'PUT', 'guest2', { currentPassword: 'Demo1234', newPassword: 'Moi12345' });
  await call('/auth/me', 'GET', other, undefined, 401);
  await call('/auth/me', 'GET', 'guest2');
  await login('guest2', 'Demo1234', 401);
  assert.ok(await login('guest2', 'Moi12345'));
});

test('D1-03 – Quên mật khẩu: link dùng một lần, hết hạn bị từ chối, không lộ email', async () => {
  const unknown = await call('/auth/forgot', 'POST', null, { email: 'khongco@example.test' });
  const known = await call('/auth/forgot', 'POST', null, { email: 'guest4@example.test' });
  assert.equal(unknown.data.message, known.data.message);
  assert.equal(unknown.data.demoLink, undefined);
  const token = new URL(known.data.demoLink).searchParams.get('token');
  await call('/auth/reset', 'POST', null, { token, password: 'Reset1234' });
  await call('/auth/reset', 'POST', null, { token, password: 'Reset5678' }, 400);
  await call('/auth/me', 'GET', 'guest4', undefined, 401);
  tokens.guest4 = await login('guest4', 'Reset1234');
  assert.ok(tokens.guest4);

  const again = await call('/auth/forgot', 'POST', null, { email: 'guest4@example.test' });
  db.prepare('UPDATE password_resets SET expires_at=0').run();
  const expired = new URL(again.data.demoLink).searchParams.get('token');
  await call('/auth/reset', 'POST', null, { token: expired, password: 'Reset9999' }, 400);
  tokens.guest4 = await login('guest4', 'Reset1234');
});

test('D1-04 – Khoá tạm sau 5 lần đăng nhập sai, ghi lịch sử đăng nhập', async () => {
  for (let i = 0; i < 5; i++) await login('guest5', 'Sai12345', 401);
  const message = await call('/auth/login', 'POST', null, { email: 'guest5@example.test', password: 'Demo1234' }, 429);
  assert.match(message, /thử lại sau/);
  const { data } = await call('/auth/me/logins', 'GET', 'guest1');
  assert.ok(data.length >= 1 && data.every((row) => row.success));
});

test('D1-05 – Yêu cầu có SĐT, ghi chú; sửa khi chờ; khoá sửa sau khi chấp nhận', async () => {
  const { data: b } = await call('/bookings', 'POST', 'guest1', { ...stay, phone: '0987654321', note: 'Đến muộn' }, 201);
  const { data: seen } = await call('/bookings/' + b.id, 'GET', 'owner1');
  assert.equal(seen.guestPhone, '0987654321');
  assert.equal(seen.note, 'Đến muộn');
  await call('/bookings/' + b.id, 'PATCH', 'guest2', { guests: 1 }, 403);
  await call('/bookings/' + b.id, 'PATCH', 'guest1', { checkIn: '2027-03-05', checkOut: '2027-03-04' }, 400);
  await call('/bookings/' + b.id, 'PATCH', 'guest1', { roomTypeId: 3 }, 400);
  const { data: edited } = await call('/bookings/' + b.id, 'PATCH', 'guest1', { checkOut: '2027-03-04', guests: 1 });
  assert.equal(edited.checkOut, '2027-03-04');
  assert.equal(edited.note, 'Đến muộn');
  const { data: cleared } = await call('/bookings/' + b.id, 'PATCH', 'guest1', { note: '' });
  assert.equal(cleared.note, null);
  assert.equal(cleared.guestPhone, '0987654321');
  assert.equal(edited.history.at(-1).reason, 'Khách sửa yêu cầu');
  await call(`/bookings/${b.id}/status`, 'PATCH', 'owner1', { status: 'accepted' });
  await call('/bookings/' + b.id, 'PATCH', 'guest1', { guests: 2 }, 409);
  assert.throws(() => db.prepare('UPDATE booking_requests SET guests=1 WHERE id=?').run(b.id), /fixed_booking/);
  const { data: cancelled } = await call(`/bookings/${b.id}/status`, 'PATCH', 'guest1', {
    status: 'cancelled',
    reason: 'Đổi lịch trình',
  });
  assert.equal(cancelled.history.at(-1).reason, 'Đổi lịch trình');
  await call('/bookings', 'POST', 'guest1', { ...stay, checkIn: '2020-01-01', checkOut: '2020-01-02' }, 400);
});

test('D1-06 – Đánh giá chỉ sau kỳ lưu trú, một lần, chủ phản hồi, admin ẩn', async () => {
  const { data: future } = await call('/bookings', 'POST', 'guest1', { ...stay, checkIn: '2027-05-01', checkOut: '2027-05-02' }, 201);
  await call(`/bookings/${future.id}/status`, 'PATCH', 'owner1', { status: 'accepted' });
  await call(`/bookings/${future.id}/review`, 'POST', 'guest1', { rating: 5, comment: 'Tốt' }, 403);

  const past = db
    .prepare(
      `SELECT b.id,u.email,h.owner_id owner FROM booking_requests b JOIN users u ON u.id=b.guest_id
    JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id
    WHERE b.status='accepted' AND b.check_out<date('now')
    AND NOT EXISTS(SELECT 1 FROM reviews WHERE booking_id=b.id) LIMIT 1`,
    )
    .get();
  const guest = await login(past.email.split('@')[0]);
  await call(`/bookings/${past.id}/review`, 'POST', 'guest2', { rating: 5, comment: 'x' }, 403);
  const { data: review } = await call(`/bookings/${past.id}/review`, 'POST', guest, { rating: 4, comment: 'Rất ổn' }, 201);
  await call(`/bookings/${past.id}/review`, 'POST', guest, { rating: 5, comment: 'Lần hai' }, 409);
  await call(`/bookings/${past.id}/review`, 'POST', guest, { rating: 9, comment: 'x' }, 400);

  const owner = db.prepare('SELECT email FROM users WHERE id=?').get(past.owner).email.split('@')[0];
  const stranger = owner === 'owner1' ? 'owner2' : 'owner1';
  await call(`/reviews/${review.id}/reply`, 'PUT', stranger, { reply: 'x' }, 403);
  await call(`/reviews/${review.id}/reply`, 'PUT', await login(owner), { reply: 'Cảm ơn bạn' });

  const list = async () => (await call('/reviews/homestay/' + review.homestayId)).data.map((r) => r.id);
  assert.ok((await list()).includes(review.id));
  await call(`/admin/reviews/${review.id}`, 'PATCH', 'admin', { hidden: true }, 400);
  await call(`/admin/reviews/${review.id}`, 'PATCH', 'admin', { hidden: true, reason: 'Vi phạm' });
  assert.ok(!(await list()).includes(review.id));
});

test('D1-07 – Thông báo đúng người nhận, không đọc được của người khác', async () => {
  const before = (await call('/me/notifications', 'GET', 'owner1')).unread;
  const { data: b } = await call('/bookings', 'POST', 'guest2', { ...stay, checkIn: '2027-07-01', checkOut: '2027-07-02' }, 201);
  const owner = await call('/me/notifications', 'GET', 'owner1');
  assert.equal(owner.unread, before + 1);
  assert.match(owner.data[0].title, new RegExp('#' + b.id));
  await call(`/me/notifications/${owner.data[0].id}/read`, 'PATCH', 'guest2', undefined, 404);
  await call(`/me/notifications/${owner.data[0].id}/read`, 'PATCH', 'owner1');
  await call(`/bookings/${b.id}/status`, 'PATCH', 'owner1', { status: 'rejected', reason: 'Hết phòng' });
  assert.match((await call('/me/notifications', 'GET', 'guest2')).data[0].title, /bị từ chối/);
  await call('/me/notifications/read-all', 'POST', 'guest2');
  assert.equal((await call('/me/notifications', 'GET', 'guest2')).unread, 0);
});

test('D1-08 – Yêu thích lưu trên máy chủ và gộp từ trình duyệt', async () => {
  await call('/me/favorites/5', 'PUT', 'guest4');
  await call('/me/favorites/merge', 'POST', 'guest4', { slugs: ['nha-co-chu-than', 'khong-ton-tai'] });
  const ids = (await call('/me/favorites', 'GET', 'guest4')).data.map((h) => h.id);
  assert.ok(ids.includes(5) && ids.length >= 2);
  await call('/me/favorites/5', 'DELETE', 'guest4');
  assert.ok(!(await call('/me/favorites', 'GET', 'guest4')).data.some((h) => h.id === 5));
  await call('/me/favorites/9999', 'PUT', 'guest4', undefined, 404);
  // Đã xem gần đây: mới nhất đứng đầu, không trùng, không lẫn tài khoản khác, bỏ nhà không công khai.
  const recent = async (who) => (await call('/me/recent', 'GET', who)).data.map((h) => h.id);
  for (const key of [2, 3, 2]) {
    await call('/me/recent/' + key, 'PUT', 'guest4');
    await new Promise((done) => setTimeout(done, 5));
  }
  assert.deepEqual(await recent('guest4'), [2, 3]);
  assert.deepEqual(await recent('guest1'), []);
  await call('/me/recent/9999', 'PUT', 'guest4', undefined, 404);
  await call('/me/recent', 'DELETE', 'guest4');
  assert.deepEqual(await recent('guest4'), []);
});

test('D1-09 – Báo cáo vi phạm: chống trùng, tin nhắn chỉ người trong hội thoại', async () => {
  await call('/me/reports', 'POST', 'guest1', { targetType: 'homestay', targetId: 3, reason: 'spam' }, 201);
  await call('/me/reports', 'POST', 'guest1', { targetType: 'homestay', targetId: 3, reason: 'spam' }, 400);
  const { data: mine } = await call('/me/reports', 'GET', 'guest1');
  assert.ok(mine[0].targetName.length > 0 && !/^\d+$/.test(mine[0].targetName), 'Báo cáo đã gửi phải có tên nội dung');
  assert.match((await call('/auth/me', 'GET', 'guest1')).data.createdAt, /^\d{4}-\d\d-\d\d/);
  await call('/me/reports', 'POST', 'guest1', { targetType: 'homestay', targetId: 3, reason: 'khac' }, 400);
  const msg = db
    .prepare(
      `SELECT m.id,c.guest_id guest FROM messages m JOIN conversations c ON c.id=m.conversation_id
    WHERE m.sender_id=c.owner_id LIMIT 1`,
    )
    .get();
  const member = db.prepare('SELECT email FROM users WHERE id=?').get(msg.guest).email.split('@')[0];
  const outsider = member === 'guest4' ? 'guest2' : 'guest4';
  await call('/me/reports', 'POST', outsider, { targetType: 'message', targetId: msg.id, reason: 'ngon_tu' }, 404);
  await call('/me/reports', 'POST', await login(member), { targetType: 'message', targetId: msg.id, reason: 'ngon_tu' }, 201);
});

test('D1-10 – Giới hạn tốc độ gửi tin nhắn', async () => {
  const { data: chat } = await call('/conversations', 'POST', 'guest4', { homestayId: 2 }, 201);
  for (let i = 0; i < 10; i++)
    await call(`/conversations/${chat.id}/messages`, 'POST', 'guest4', { content: 'Tin ' + i }, 201);
  await call(`/conversations/${chat.id}/messages`, 'POST', 'guest4', { content: 'Tin 11' }, 429);
  const owner = db.prepare('SELECT owner_id FROM conversations WHERE id=?').get(chat.id).owner_id;
  assert.ok(db.prepare("SELECT 1 FROM notifications WHERE user_id=? AND type='message'").get(owner));
});
