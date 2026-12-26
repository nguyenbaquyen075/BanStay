import './env.js';
import './clock.js';
import { before, after, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
import { todayVN } from '../src/stay.js';
import { start } from './http.js';

const dir = mkdtempSync(join(tmpdir(), 'banstay-rules-'));
const db = openDatabase(join(dir, 'test.sqlite'));
const tokens = {};
let app;

async function call(url, method = 'GET', who, body, code = 200) {
  const headers = {};
  if (who) headers.authorization = 'Bearer ' + tokens[who];
  if (body) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await app.fetch('/api' + url, { headers, method, body });
  const result = await res.json();
  assert.equal(res.status, code, `${method} ${url} → ${res.status} ${result.message || ''}`);
  return code < 400 ? result.data : result.message;
}
const user = (name) => db.prepare('SELECT id FROM users WHERE email=?').get(name + '@example.test').id;
const book = (checkIn, checkOut, extra, code = 201) =>
  call('/bookings', 'POST', 'guest1', { roomTypeId: 2, guests: 2, checkIn, checkOut, ...extra }, code);
// Chèn thẳng để dựng yêu cầu có ngày đã qua hoặc đang diễn ra.
function insert(checkIn, checkOut, status = 'pending') {
  const { lastInsertRowid: key } = db
    .prepare('INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms) VALUES(?,2,?,?,1,1)')
    .run(user('guest1'), checkIn, checkOut);
  if (status !== 'pending') db.prepare('UPDATE booking_requests SET status=? WHERE id=?').run(status, key);
  return key;
}

before(async () => {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
  for (const name of ['guest1', 'guest2', 'owner1', 'admin'])
    tokens[name] = (await call('/auth/login', 'POST', null, { email: name + '@example.test', password: 'Demo1234' })).token;
});
after(() => {
  app?.close();
  db.close();
  rmSync(dir, { force: true, recursive: true });
});

test('Không chấp nhận yêu cầu đã qua ngày nhận; sửa riêng ghi chú vẫn được', async () => {
  const key = insert('2026-11-20', '2026-11-22');
  assert.match(await call(`/bookings/${key}/status`, 'PATCH', 'owner1', { status: 'accepted' }, 400), /đã qua/);
  assert.equal((await call('/bookings/' + key, 'PATCH', 'guest1', { note: 'Xin lỗi', guests: 1 })).note, 'Xin lỗi');
  await call('/bookings/' + key, 'PATCH', 'guest1', { guests: 2 }, 400);
});

test('Khách chỉ huỷ yêu cầu đã nhận trước ngày nhận phòng; đánh giá của yêu cầu đã huỷ không tính', async () => {
  const started = insert(todayVN(), '2026-12-03', 'accepted');
  await call(`/bookings/${started}/status`, 'PATCH', 'guest1', { status: 'cancelled' }, 400);

  const review = db.prepare(`SELECT v.booking_id booking,v.id,r.homestay_id home FROM reviews v
    JOIN booking_requests b ON b.id=v.booking_id JOIN room_types r ON r.id=b.room_type_id ORDER BY v.id LIMIT 1`).get();
  const read = async () => (await app.fetch('/api/reviews/homestay/' + review.home)).json();
  const before = await read();
  assert.ok(before.data.every((row) => !('guestId' in row) && !('bookingId' in row)));
  db.prepare("UPDATE booking_requests SET status='cancelled' WHERE id=?").run(review.booking);
  const after = await read();
  assert.equal(after.summary.count, before.summary.count - 1);
  assert.ok(!after.data.some((row) => row.id === review.id));
  const { slug } = db.prepare('SELECT slug FROM homestays WHERE id=?').get(review.home);
  assert.equal((await call('/homestays/' + slug)).reviewCount, after.summary.count);
});

test('Giá chốt lúc đặt; chỉ đổi ngày hoặc loại phòng mới lấy giá mới', async () => {
  const price = db.prepare('SELECT price FROM room_types WHERE id=2').get().price;
  const b = await book('2027-03-01', '2027-03-03');
  assert.equal(b.price, price);
  db.prepare('UPDATE room_types SET price=price+1000 WHERE id=2').run();
  const patch = (body) => call('/bookings/' + b.id, 'PATCH', 'guest1', body);
  assert.equal((await patch({ note: 'a' })).price, price);
  assert.equal((await patch({ guests: 1 })).price, price);
  assert.equal((await patch({ checkOut: '2027-03-04' })).price, price + 1000);
});

test('Chủ bị khoá: nhà không còn công khai và không nhận đặt chỗ', async () => {
  const lock = (locked) => call(`/admin/users/${user('owner1')}/lock`, 'PATCH', 'admin', { locked });
  db.prepare('DELETE FROM favorites WHERE user_id=?').run(user('guest2'));
  await lock(true);
  assert.ok((await call('/homestays')).every((h) => h.id !== 1));
  await call('/homestays/nha-co-chu-than', 'GET', null, undefined, 404);
  await book('2027-04-01', '2027-04-02', {}, 404);
  await call('/me/favorites/merge', 'POST', 'guest2', { slugs: ['nha-co-chu-than'] });
  assert.equal(db.prepare('SELECT 1 FROM favorites WHERE user_id=? AND homestay_id=1').get(user('guest2')), undefined);
  await lock(false);
});

test('Ẩn nhà: từ chối yêu cầu chờ, giữ yêu cầu đã nhận, báo khách và chủ', async () => {
  tokens.owner1 = (await call('/auth/login', 'POST', null, { email: 'owner1@example.test', password: 'Demo1234' })).token;
  const pending = await book('2027-05-01', '2027-05-02');
  const accepted = await book('2027-05-10', '2027-05-11');
  await call(`/bookings/${accepted.id}/status`, 'PATCH', 'owner1', { status: 'accepted' });
  await call('/admin/homestays/1/status', 'PATCH', 'admin', { status: 'hidden' });
  const rejected = await call('/bookings/' + pending.id, 'GET', 'guest1');
  assert.equal(rejected.status, 'rejected');
  assert.equal(rejected.history.at(-1).reason, 'Homestay tạm ẩn bởi quản trị viên');
  assert.equal((await call('/bookings/' + accepted.id, 'GET', 'guest1')).status, 'accepted');
  const notes = (name) => db.prepare('SELECT title FROM notifications WHERE user_id=?').all(user(name)).map((n) => n.title);
  for (const key of [pending.id, accepted.id]) assert.ok(notes('guest1').some((t) => t.includes('#' + key)));
  assert.ok(notes('owner1').some((t) => t.includes('#' + accepted.id)));
});

test('Mô tả báo cáo phải là chuỗi', async () => {
  await call('/me/reports', 'POST', 'guest1', { targetType: 'homestay', targetId: 3, reason: 'spam', description: {} }, 400);
});

test('Seed lấy mốc theo ngày nạp; DB cũ được thêm cột price và điền giá', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2031-05-10T05:00:00Z') });
  const fresh = openDatabase(join(dir, 'seed.sqlite'));
  try {
    initialize(fresh);
    await seed(fresh);
    const rows = fresh.prepare('SELECT * FROM booking_requests').all();
    const today = todayVN();
    assert.ok(rows.every((b) => b.is_demo && b.price > 0));
    assert.ok(rows.filter((b) => b.status === 'pending').every((b) => b.check_in > today));
    assert.equal(rows.filter((b) => b.check_out < today && b.status === 'accepted').length, 12);
    assert.equal(fresh.prepare(`SELECT count(*) n FROM reviews v JOIN booking_requests b ON b.id=v.booking_id
      WHERE b.status<>'accepted' OR b.check_out>?`).get(today).n, 0);
    fresh.exec('ALTER TABLE booking_requests DROP COLUMN price; PRAGMA user_version=5;');
    initialize(fresh);
    initialize(fresh);
    assert.equal(fresh.prepare('PRAGMA user_version').get().user_version, 6);
    assert.equal(fresh.prepare(`SELECT count(*) n FROM booking_requests b JOIN room_types r ON r.id=b.room_type_id
      WHERE b.price IS NOT r.price`).get().n, 0);
  } finally {
    fresh.close();
    mock.timers.reset();
  }
});
