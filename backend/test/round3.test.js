import './env.js';
import './clock.js';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
import { peak, spans } from '../src/availability.js';
import { start } from './http.js';

const dir = mkdtempSync(join(tmpdir(), 'banstay-r3-'));
const db = openDatabase(join(dir, 'test.sqlite'));
const tokens = {};
let app;
const shiftDay = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);

async function call(url, who, { method = 'GET', body, code = 200 } = {}) {
  const headers = {};
  if (who) headers.authorization = 'Bearer ' + tokens[who];
  if (body) headers['content-type'] = 'application/json';
  const res = await app.fetch('/api' + url, { method, headers, body: body && JSON.stringify(body) });
  const result = await res.json();
  assert.equal(res.status, code, `${method} ${url} → ${res.status} ${result.message || ''}`);
  return result;
}
const get = (url, who, code) => call(url, who, { code });
const userId = (name) => db.prepare('SELECT id FROM users WHERE email=?').get(name + '@example.test').id;

before(async () => {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
  for (const name of ['guest1', 'guest2', 'owner1', 'owner2', 'admin'])
    tokens[name] = (await call('/auth/login', null, { method: 'POST', body: { email: name + '@example.test', password: 'Demo1234' } })).data.token;
});
after(() => {
  app?.close();
  db.close();
  rmSync(dir, { force: true, recursive: true });
});

// mulberry32: cùng hạt giống cho cùng chuỗi nên lỗi tái hiện được.
function random(seedValue) {
  let a = seedValue;
  return (n) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296 * n) | 0;
  };
}
// Cách tính cũ: view availability.
const oldFree = (room, from, to) => db.prepare(`SELECT coalesce((SELECT min(available) FROM availability
  WHERE room_type_id=r.id AND start_day<? AND end_day>?),quantity) n FROM room_types r WHERE id=?`).get(to, from, room).n;
const newFree = (room, from, to) => db.prepare(`SELECT quantity-${peak('r.id', '$from', '$to')} n FROM room_types r WHERE id=$room`)
  .get({ $from: from, $to: to, $room: room }).n;

test('Tồn phòng: truy vấn mới và trigger cho cùng kết quả với view cũ trên dữ liệu ngẫu nhiên', (t) => {
  const copy = db.prepare('SELECT count(*) n FROM room_blocks').get().n;
  db.exec('BEGIN');
  t.after(() => db.exec('ROLLBACK'));
  const next = random(20261226);
  const range = () => {
    const from = shiftDay('2027-03-01', next(40));
    return [from, shiftDay(from, 1 + next(7))];
  };
  const room = db.prepare('INSERT INTO room_types(homestay_id,name,capacity,price,quantity) VALUES(1,?,4,100000,?)');
  const rooms = [1, 3, 6].map((quantity, i) => Number(room.run('Ngẫu nhiên ' + i, quantity).lastInsertRowid));
  const book = db.prepare('INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms) VALUES(?,?,?,?,1,?)');
  const block = db.prepare("INSERT INTO room_blocks(room_type_id,start_date,end_date,rooms,reason,created_by) VALUES(?,?,?,?,'khac',1)");
  const seen = { accepted: 0, overbooking: 0, blocked: 0, overblocking: 0 };
  for (let i = 0; i < 400; i++) {
    const key = rooms[next(3)];
    const [from, to] = range();
    const { quantity } = db.prepare('SELECT quantity FROM room_types WHERE id=?').get(key);
    const count = 1 + next(Math.min(quantity, 2));
    const fits = oldFree(key, from, to) >= count;
    const blocking = next(5) === 0;
    const id = blocking ? null : book.run(userId('guest1'), key, from, to, count).lastInsertRowid;
    const work = () => blocking ? block.run(key, from, to, count)
      : db.prepare("UPDATE booking_requests SET status='accepted' WHERE id=?").run(id);
    if (fits) work();
    else assert.throws(work, blocking ? /overblocking/ : /overbooking/);
    seen[blocking ? (fits ? 'blocked' : 'overblocking') : (fits ? 'accepted' : 'overbooking')]++;
    if (next(8) === 0) // huỷ ngẫu nhiên một yêu cầu đã nhận
      db.prepare(`UPDATE booking_requests SET status='cancelled' WHERE id=(SELECT max(id) FROM booking_requests
        WHERE room_type_id=? AND status='accepted')`).run(rooms[next(3)]);
    const [a, b] = range();
    for (const r of rooms) assert.equal(newFree(r, a, b), oldFree(r, a, b), `phòng ${r} ${a}..${b} vòng ${i}`);
  }
  assert.ok(Object.values(seen).every((n) => n > 5), JSON.stringify(seen));
  assert.ok(db.prepare('SELECT count(*) n FROM room_blocks').get().n > copy);
  // Từng ngày trong kỳ: số phòng đã chiếm của hai cách bằng nhau.
  for (const r of rooms) {
    const [from, to] = ['2027-03-05', '2027-04-05'];
    const rows = db.prepare(`SELECT * FROM ${spans('$room', '$from', '$to')}`).all({ $room: r, $from: from, $to: to });
    for (let day = from; day < to; day = shiftDay(day, 1)) {
      const old = db.prepare('SELECT occupied FROM availability WHERE room_type_id=? AND start_day<=? AND end_day>?').get(r, day, day);
      assert.equal(rows.find((s) => s.start_day <= day && day < s.end_day)?.occupied ?? 0, old?.occupied ?? 0, `${r} ${day}`);
    }
    // Trigger tồn kho: không giảm số lượng dưới đỉnh, giảm đúng bằng đỉnh thì được.
    const top = db.prepare('SELECT max(occupied) n FROM availability WHERE room_type_id=?').get(r).n;
    const shrink = db.prepare('UPDATE room_types SET quantity=? WHERE id=?');
    if (top > 1) assert.throws(() => shrink.run(top - 1, r), /inventory_conflict/);
    shrink.run(Math.max(top, 2), r);
  }
});

test('Tồn phòng dùng index, không quét toàn bảng; khởi động lại thay trigger cũ', () => {
  const plan = db.prepare(`EXPLAIN QUERY PLAN SELECT quantity-${peak('r.id', '$from', '$to')} FROM room_types r WHERE id=$room`)
    .all({ $from: '2027-01-01', $to: '2027-01-03', $room: 1 }).map((r) => r.detail).join('\n');
  assert.match(plan, /SEARCH booking_requests USING (COVERING )?INDEX booking_dates \(room_type_id=\? AND status=\? AND check_in<\?\)/);
  assert.match(plan, /SEARCH room_blocks USING INDEX block_room \(room_type_id=\? AND start_date<\?\)/);
  assert.doesNotMatch(plan, /SCAN (booking_requests|room_blocks)/);
  db.exec(`DROP TRIGGER valid_transition; CREATE TRIGGER valid_transition BEFORE UPDATE OF status ON booking_requests
    BEGIN SELECT 1; END; DROP VIEW availability; CREATE VIEW availability AS SELECT 1 old`);
  initialize(db);
  initialize(db);
  const sql = (name) => db.prepare('SELECT sql FROM sqlite_schema WHERE name=?').get(name).sql;
  assert.match(sql('valid_transition'), /invalid_transition/);
  assert.match(sql('availability'), /room_blocks/);
});

const ids = (rows) => rows.map((r) => r.id);
async function pages(path, who, limit) {
  const join = path.includes('?') ? '&' : '?';
  const first = await get(`${path}${join}limit=${limit}`, who);
  const second = await get(`${path}${join}limit=${limit}&page=2`, who);
  assert.equal(first.data.length, limit, path);
  assert.ok(second.data.length, path);
  assert.equal(second.total, first.total);
  assert.equal(new Set([...ids(first.data), ...ids(second.data)]).size, first.data.length + second.data.length, path);
  return first;
}

test('Phân trang yêu cầu: tổng và số theo trạng thái đúng khi nhiều trang, chủ chỉ thấy nhà mình', async () => {
  const insert = db.prepare('INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms,price) VALUES(?,2,?,?,1,1,1)');
  for (let i = 0; i < 60; i++) insert.run(userId('guest1'), shiftDay('2027-06-01', i), shiftDay('2027-06-02', i));
  const scope = (owner) => db.prepare(`SELECT count(*) n FROM booking_requests b JOIN room_types r ON r.id=b.room_type_id
    JOIN homestays h ON h.id=r.homestay_id WHERE ? IS NULL OR h.owner_id=?`).get(owner, owner).n;
  for (const [path, who, owner] of [['/admin/bookings', 'admin', null], ['/bookings', 'owner1', userId('owner1')]]) {
    const page = await get(path, who);
    assert.equal(page.data.length, 50);
    assert.equal(page.total, scope(owner));
    assert.equal(Object.values(page.counts).reduce((a, b) => a + b), page.total);
    await pages(path, who, 7);
    const pending = await get(path + '?status=pending&limit=1', who);
    assert.equal(pending.total, page.counts.pending);
    assert.deepEqual(pending.counts, page.counts);
    assert.ok(pending.data[0].ownerName);
  }
  const owned = await get('/bookings?limit=200', 'owner1');
  assert.ok(owned.data.every((b) => b.ownerId === userId('owner1') && Array.isArray(b.history) && !b.contact));
  assert.equal((await get('/bookings?q=%23' + owned.data[0].id, 'owner1')).data[0].id, owned.data[0].id);
  assert.equal((await get('/bookings?q=nha co&limit=1', 'owner1')).total > 0, true);
  const window = await get('/bookings?from=2027-06-10&to=2027-06-12&sort=date&limit=200', 'owner1');
  assert.ok(window.data.every((b) => b.checkOut > '2027-06-10' && b.checkIn <= '2027-06-12'));
  await get('/bookings?from=rac', 'owner1', 400);
  await get('/bookings?limit=201', 'owner1', 400);
  await get('/admin/bookings', 'owner1', 403);
  await get('/admin/bookings', null, 401);
});

test('Yêu cầu của khách trả đủ lịch sử; liên hệ chủ chỉ có khi đã nhận, không lẫn của người khác', async () => {
  const { data } = await get('/bookings', 'guest1');
  assert.ok(data.length > 60);
  assert.ok(data.every((b) => b.guestId === userId('guest1') && Array.isArray(b.history)));
  assert.ok(data.some((b) => b.status === 'accepted' && b.contact?.hotline));
  assert.ok(data.every((b) => b.status === 'accepted' || (!b.contact && !b.hotline && !b.email)));
  const one = data.find((b) => b.status === 'accepted');
  const detail = (await get('/bookings/' + one.id, 'guest1')).data;
  for (const key of ['history', 'contact', 'review', 'canReview']) assert.deepEqual(one[key], detail[key], key);
});

test('Phân trang người dùng, kiểm duyệt, đánh giá, báo cáo; đích báo cáo gom theo loại', async () => {
  const users = await pages('/admin/users', 'admin', 5);
  assert.equal(users.total, db.prepare('SELECT count(*) n FROM users').get().n);
  assert.equal(users.counts.total, users.total);
  assert.equal(users.counts.guest, (await get('/admin/users?role=guest&limit=1', 'admin')).total);
  assert.ok((await get('/admin/users?q=khach&limit=200', 'admin')).data.length >= 1);

  const log = db.prepare(`INSERT INTO moderation_log(actor_id,homestay_id,homestay_name,status,changed_at) VALUES(?,1,'Nhà',?,?)`);
  for (let i = 0; i < 5; i++) log.run(userId('admin'), 'hidden', '2026-05-01 17:30:00'); // 00:30 ngày 02/05 giờ VN
  await pages('/admin/moderation', 'admin', 3);
  assert.equal((await get('/admin/moderation?from=2026-05-02&to=2026-05-02', 'admin')).total, 5);
  assert.equal((await get('/admin/moderation?from=2026-05-01&to=2026-05-01', 'admin')).total, 0);

  const reviews = await pages('/admin/reviews', 'admin', 3);
  assert.equal(reviews.total, db.prepare('SELECT count(*) n FROM reviews').get().n);
  assert.ok(reviews.homes.length);

  const report = db.prepare("INSERT INTO reports(reporter_id,target_type,target_id,reason) VALUES(?,?,?,'spam')");
  for (const type of ['homestay', 'review', 'message'])
    for (const key of [1, 2, 9999]) report.run(userId('guest1'), type, key);
  const reports = await pages('/admin/reports', 'admin', 4);
  assert.ok(reports.total >= 9);
  assert.equal(Object.values(reports.counts).reduce((a, b) => a + b), reports.total);
  const all = (await get('/admin/reports?limit=200', 'admin')).data;
  for (const r of all) {
    const detail = (await get('/admin/reports/' + r.id, 'admin')).data;
    assert.deepEqual(r.target, detail.target, `${r.targetType} ${r.targetId}`);
  }
  for (const path of ['/admin/users', '/admin/moderation', '/admin/reviews', '/admin/reports'])
    await get(path, 'owner1', 403);
});

test('Tin nhắn: trang 1 là tin mới nhất, tải thêm tin cũ, chỉ thành viên xem được', async () => {
  const chat = db.prepare('SELECT * FROM conversations WHERE guest_id=?').get(userId('guest1'));
  const insert = db.prepare("INSERT INTO messages(conversation_id,sender_id,content,created_at) VALUES(?,?,?,'2026-01-01 00:00:00')");
  for (let i = 0; i < 70; i++) insert.run(chat.id, chat.guest_id, 'Tin ' + i);
  const path = `/conversations/${chat.id}/messages`;
  const latest = await get(path, 'guest1');
  assert.equal(latest.data.length, 50);
  assert.equal(latest.data.at(-1).content, 'Tin 69');
  assert.equal(latest.data[0].content, 'Tin 20');
  const older = await get(path + '?page=2', 'guest1');
  assert.equal(older.data.at(-1).content, 'Tin 19');
  assert.equal(older.data.length, latest.total - 50);
  await get(path, 'guest2', 403);
  await get(path, 'admin', 403);

  const hidden = latest.data.at(-1).id;
  db.prepare('INSERT INTO hidden_messages(message_id,hidden_by) VALUES(?,?)').run(hidden, userId('admin'));
  const list = (await get('/conversations', 'guest1')).data;
  const mine = list.find((c) => c.id === chat.id);
  assert.equal(mine.lastMessage.id, hidden);
  assert.doesNotMatch(mine.lastMessage.content, /Tin 69/);
  assert.ok(mine.slug && mine.image);
  assert.ok(list.every((c) => c.guestId === userId('guest1') && !c.hotline && !c.email));
  assert.ok(!(await get('/conversations', 'guest2')).data.some((c) => c.id === chat.id));
});

test('Yêu thích chỉ trả nhà đã lưu, liên hệ riêng theo quyền như trước', async () => {
  const guest = userId('guest2');
  db.prepare('DELETE FROM favorites WHERE user_id=?').run(guest);
  db.prepare('INSERT INTO favorites(user_id,homestay_id) VALUES(?,1),(?,2)').run(guest, guest);
  const { data } = await get('/me/favorites', 'guest2');
  assert.deepEqual(ids(data).sort(), [1, 2]);
  for (const home of data) {
    const allowed = db.prepare(`SELECT 1 FROM booking_requests b JOIN room_types r ON r.id=b.room_type_id
      WHERE b.guest_id=? AND b.status='accepted' AND r.homestay_id=?`).get(guest, home.id);
    assert.equal(Boolean(home.hotline || home.email), Boolean(allowed), String(home.id));
  }
});

test('Lịch phòng một nhà: khớp view cũ, 400 ngày sai, 404 nhà không công khai', async () => {
  const slug = 'nha-co-chu-than';
  const url = `/homestays/${slug}/availability?checkIn=2027-01-01&checkOut=2027-01-04`;
  const { data } = await get(url);
  assert.equal(data.length, (await get('/homestays/' + slug)).data.roomTypes.length);
  for (const room of data) assert.equal(room.available, oldFree(room.id, '2027-01-01', '2027-01-04'));
  await get(`/homestays/${slug}/availability?checkIn=rac&checkOut=2027-01-04`, null, 400);
  db.exec(`UPDATE homestays SET status='hidden' WHERE slug='${slug}'`);
  await get(url, null, 404);
  db.exec(`UPDATE homestays SET status='approved' WHERE slug='${slug}'`);
});

test('Nhà tạm ngừng không vào tìm kiếm và số đếm khu vực, trang chi tiết vẫn mở; instantBook=false lọc đúng', async () => {
  const home = (await get('/homestays')).data[0];
  const count = async () => (await get('/areas')).data.find((a) => a.id === home.areaId).count;
  const before = await count();
  db.prepare("UPDATE homestays SET details=json_patch(details,'{\"paused\":1}') WHERE id=?").run(home.id);
  assert.ok(!(await get('/homestays')).data.some((h) => h.id === home.id));
  assert.equal(await count(), before - 1);
  assert.equal((await get('/homestays/' + home.slug)).data.paused, true);
  db.prepare("UPDATE homestays SET details=json_patch(details,'{\"paused\":0}') WHERE id=?").run(home.id);
  const manual = (await get('/homestays?instantBook=false')).data;
  const instant = (await get('/homestays?instantBook=true')).data;
  assert.ok(manual.length && manual.every((h) => !h.instantBook));
  assert.equal(manual.length + instant.length, (await get('/homestays')).pagination.total);
  await get('/homestays?instantBook=no', null, 400);
});

test('Nhật ký hệ thống: from/to sai trả 400, ngày tính theo giờ Việt Nam', async () => {
  const insert = db.prepare("INSERT INTO audit_log(action,created_at) VALUES('tz.test',?)");
  insert.run('2026-04-30 16:59:59');
  insert.run('2026-04-30 17:00:00');
  insert.run('2026-05-01 16:59:59');
  insert.run('2026-05-01 17:00:00');
  assert.equal((await get('/admin/audit?action=tz.test&from=2026-05-01&to=2026-05-01', 'admin')).total, 2);
  for (const query of ['from=rac', 'to=2026-02-30', "from=2026-01-01'--", 'to=now'])
    await get('/admin/audit?' + query, 'admin', 400);
});

test('Hash nặng hơn cấu hình được hạ xuống khi đăng nhập', async () => {
  const salt = 'ab'.repeat(16);
  const stored = () => db.prepare('SELECT password_hash h FROM users WHERE email=?').get('guest3@example.test').h;
  db.prepare('UPDATE users SET password_hash=? WHERE email=?').run(
    `scrypt:${salt}:${scryptSync('Demo1234', salt, 64, { N: 2 ** 15, maxmem: 2 ** 26 }).toString('hex')}:${2 ** 15}`, 'guest3@example.test');
  const login = () => call('/auth/login', null, { method: 'POST', body: { email: 'guest3@example.test', password: 'Demo1234' } });
  await login();
  assert.match(stored(), new RegExp(`:${2 ** 14}$`));
  await login();
});
