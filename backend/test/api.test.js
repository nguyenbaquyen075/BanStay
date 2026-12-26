import './env.js';
import './clock.js';
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { once } from 'node:events';
import { initialize, openDatabase, statistics } from '../src/db.js';
import { seed } from '../db/seed.js';
import { config } from '../src/config/index.js';
import { start } from './http.js';

const dir = mkdtempSync(join(tmpdir(), 'banstay-'));
const path = join(dir, 'test.sqlite');
const db = openDatabase(path);
let app;
const tokens = {};
const home = '/homestays/nha-co-chu-than';
const ownerHome = '/owner/homestays/1';
const login = (username, password = 'Demo1234', code = 200) =>
  call('/auth/login', 'POST', null, { email: username + '@example.test', password }, code);

async function call(url, method = 'GET', who, body, code = 200) {
  const headers = {};
  if (who) headers.authorization = 'Bearer ' + tokens[who];
  if (body && !(body instanceof FormData)) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await app.fetch('/api' + url, { headers, method, body });
  const result = await res.json();
  assert.equal(res.status, code, `${method} ${url} → ${res.status} ${result.message || ''}`);
  if (code >= 400) assert.ok(result.message);
  return result.data;
}
const stay = { roomTypeId: 2, checkIn: '2027-02-01', checkOut: '2027-02-04', guests: 2, rooms: 1 };
const book = (user, fields = {}, code = 201) =>
  call('/bookings', 'POST', user, { ...stay, ...fields }, code);
const status = (key, value, who = 'owner1', code = 200) =>
  call('/bookings/' + key + '/status', 'PATCH', who, { status: value }, code);
const moderate = (key, value) =>
  call('/admin/homestays/' + key + '/status', 'PATCH', 'admin', { status: value });
const get = (url, who, code) => call(url, 'GET', who, undefined, code);

before(async () => {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
  console.log('Kiểm thử bằng', app.mode);
  for (const user of ['guest1', 'guest2', 'guest3', 'owner1', 'owner2', 'admin'])
    tokens[user] = (await login(user)).token;
});
after(() => {
  app?.close();
  db.close();
  rmSync(dir, { force: true, recursive: true });
});

test('TC01 – Dữ liệu giả lập nhất quán và thống kê', async () => {
  const stats = await get('/admin/stats', 'admin');
  assert.equal(stats.counts.users, 21);
  assert.deepEqual(stats.users, { admin: 1, owner: 5, guest: 15 });
  assert.equal(stats.counts.conversations, 15);
  assert.equal(stats.counts.booking_status_history, 129);
  assert.equal(stats.counts.images, 52);
  assert.equal(Object.keys(stats.prices).length, 3);
  assert.equal(Object.keys(stats.amenities).length, 3);
  assert.ok(db.prepare('SELECT * FROM homestays').all().every(
    (h) => h.is_demo && h.hotline.startsWith('0000') && h.email.endsWith('@example.test'),
  ));
  assert.equal(stats.counts.room_types, 66);
  // Mọi nhà đều có nguồn thật, giá theo nguồn và không lộ liên hệ thật.
  assert.ok((await get('/homestays')).every((h) => h.source?.startsWith('https://') && h.price > 0));
  assert.equal(stats.counts.messages, 60);
  assert.deepEqual(stats.bookings, { accepted: 27, cancelled: 15, pending: 15, rejected: 15 });
  assert.equal(db.prepare('SELECT min(available) AS n FROM availability').get().n, 0);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(
    db
      .prepare(
        'SELECT count(*) n FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE sender_id NOT IN (guest_id,owner_id)',
      )
      .get().n,
    0,
  );
  assert.equal((await get('/homestays')).length, 39);
});
test('TC02 – Tìm không có kết quả', async () => {
  assert.deepEqual(await get('/homestays?minPrice=99999999'), []);
});
test('TC03 – Ngày sai, ngược hoặc thiếu', async () => {
  for (const query of [
    'checkIn=2027-02-30&checkOut=2027-03-05',
    'checkIn=2027-03-01',
    'checkIn=2027-03-01&checkOut=2027-03-01',
  ])
    await get('/homestays?' + query, null, 400);
  await book('guest2', { checkOut: '2027-01-31' }, 400);
});
test('TC04 – Vượt sức chứa và số lượng', async () => {
  await book('guest2', { guests: 5 }, 400);
  await book('guest2', { rooms: 2 }, 400);
  await book('guest2', { guests: 0 }, 400);
  assert.throws(
    () =>
      db
        .prepare(
          "INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms) VALUES(7,2,'2027-02-01','2027-02-03',6,1)",
        )
        .run(),
    /invalid_booking/,
  );
});
test('TC05 – Giao ngày, trả phòng và nhận lại cùng ngày', async () => {
  const a = await book('guest2');
  const b = await book('guest3', { checkIn: '2027-02-03', checkOut: '2027-02-06' });
  await status(a.id, 'accepted');
  await status(b.id, 'accepted', 'owner1', 409);
  assert.throws(
    () => db.prepare("UPDATE booking_requests SET status='accepted' WHERE id=?").run(b.id),
    /overbooking/,
  );
  await book('guest3', {}, 409);
  // guest3 còn yêu cầu b chờ xử lý giao ngày nên không được gửi trùng.
  await book('guest3', { checkIn: '2027-02-04', checkOut: '2027-02-05' }, 409);
  const c = await book('guest1', { checkIn: '2027-02-04', checkOut: '2027-02-05' });
  await status(c.id, 'accepted');
  const query =
    '/homestays?area=dong-van&guests=4&maxPrice=200000&checkIn=2027-02-03&checkOut=2027-02-05';
  assert.deepEqual(await get(query), []);
  assert.equal((await get('/bookings/' + b.id, 'guest3')).history.length, 1);
});
test('TC06 – Hai worker, hai kết nối SQLite cùng xác nhận phòng cuối', async () => {
  const dates = { checkIn: '2027-03-01', checkOut: '2027-03-03' };
  const requests = await Promise.all(['guest2', 'guest3'].map((user) => book(user, dates)));
  const responses = await raceBookings(requests.map(({ id }) => ({ id, token: tokens.owner1 })));
  assert.deepEqual(responses.map(r => r.code).sort(), [200, 409]);
  assert.equal(responses.find(r => r.code === 409).body.message, 'Không còn đủ phòng trong thời gian này.');
  assert.equal(db.prepare("SELECT count(*) n FROM booking_requests WHERE check_in=? AND status='accepted'")
    .get(dates.checkIn).n, 1);
});

test('TC06b – Hai khách gửi đồng thời cho phòng cuối có xác nhận tức thì', async () => {
  const home = (await get('/homestays?instantBook=true'))[0];
  const room = home.roomTypes.at(-1);
  db.prepare('UPDATE room_types SET quantity=1 WHERE id=?').run(room.id);
  const input = { ...stay, roomTypeId: room.id, checkIn: '2027-03-10', checkOut: '2027-03-12' };
  const responses = await raceBookings(['guest2', 'guest3'].map(user => ({ stay: input, token: tokens[user] })));
  assert.deepEqual(responses.map(r => r.code).sort(), [201, 409]);
  assert.equal(responses.find(r => r.code === 409).body.message, 'Không còn đủ phòng trong thời gian này.');
  assert.equal(responses.find(r => r.code === 201).body.data.status, 'accepted');
  assert.deepEqual(db.prepare('SELECT status FROM booking_requests WHERE room_type_id=? AND check_in=?')
    .all(room.id, input.checkIn).map(r => r.status), ['accepted']);
});

async function raceBookings(requests) {
  const gate = new SharedArrayBuffer(4);
  const workers = requests.map(request => new Worker(new URL('./accept-worker.js', import.meta.url), {
    workerData: { path, gate, ...request },
  }));
  try {
    await Promise.all(workers.map(w => once(w, 'message')));
    const results = workers.map(w => once(w, 'message'));
    Atomics.store(new Int32Array(gate), 0, 1);
    Atomics.notify(new Int32Array(gate), 0);
    return (await Promise.all(results)).map(([result]) => result);
  } finally {
    await Promise.all(workers.map(w => w.terminate()));
  }
}
test('TC07 – Khách sửa nhà, thiếu phiên, chủ khác sửa loại phòng', async () => {
  await call(ownerHome, 'PATCH', 'guest1', { name: 'Sai' }, 403);
  await get('/owner/homestays', null, 401);
  await call('/owner/room-types/1', 'PATCH', 'owner2', { price: 1 }, 403);
  await get('/admin/stats', 'guest1', 403);
});
test('TC08 – Chủ A không duyệt yêu cầu của chủ B', async () => {
  const b = await book('guest2', { roomTypeId: 4 });
  await status(b.id, 'accepted', 'owner1', 403);
  await status(b.id, 'rejected', 'owner2');
  await status(b.id, 'cancelled', 'guest2', 409);
});
test('TC09 – Chỉ người tham gia đọc và gửi tin', async () => {
  const path = '/conversations/1/messages';
  await get(path, 'guest2', 403);
  await get(path, 'admin', 403);
  await call(path, 'POST', 'owner2', { content: 'Xin chào' }, 403);
  const data = await call(path, 'POST', 'owner1', { content: 'Xin chào' }, 201);
  assert.equal((await get(path, 'guest1')).at(-1).id, data.id);
  await call(path, 'POST', 'guest1', { content: '  ' }, 400);
  const chat = await call('/conversations', 'POST', 'guest2', { homestayId: 1 }, 201);
  assert.equal((await call('/conversations', 'POST', 'guest2', { homestayId: 1 })).id, chat.id);
});
test('TC10 – Đăng nhập sai, không tự cấp admin', async () => {
  await login('guest1', 'sai', 401);
  await call(
    '/auth/register',
    'POST',
    null,
    { name: 'A', role: 'admin', email: 'a@example.test', password: 'Demo1234' },
    400,
  );
});
test('TC11 – scrypt với salt riêng, API không trả hash', async () => {
  const users = db.prepare('SELECT password_hash FROM users').all();
  assert.equal(new Set(users.map((u) => u.password_hash.split(':')[1])).size, 21);
  assert.ok(
    users.every(
      (u) =>
        /^scrypt:[a-f0-9]+:[a-f0-9]{128}:\d+$/.test(u.password_hash) &&
        !u.password_hash.includes('Demo1234'),
    ),
  );
  assert.ok(
    (await get('/admin/users', 'admin')).every((user) => !JSON.stringify(user).includes('password')),
  );
});
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64',
);
const upload = (bytes, type, name) => {
  const form = new FormData();
  form.append('image', new Blob([bytes], { type }), name);
  return form;
};
test('TC12 – Loại tệp sai, MIME giả và vượt dung lượng', async () => {
  for (const form of [
    upload('abc', 'text/plain', 'a.txt'),
    upload('abc', 'image/jpeg', 'a.jpg'),
    upload(Buffer.alloc(config.uploadMax + 1), 'image/png', 'a.png'),
  ])
    await call(ownerHome + '/images', 'POST', 'owner1', form, 400);
  assert.equal((await get(home)).status, 'approved');
});
test('TC13 – Khách hủy pending và accepted, lịch sử, trả phòng', async () => {
  const details = { checkIn: '2027-04-01', checkOut: '2027-04-03' };
  const a = await book('guest2', details);
  await status(a.id, 'cancelled', 'guest3', 403);
  await status(a.id, 'accepted');
  const cancelled = await status(a.id, 'cancelled', 'guest2');
  assert.deepEqual(
    cancelled.history.map((h) => h.toStatus),
    ['pending', 'accepted', 'cancelled'],
  );
  assert.equal(cancelled.history[1].actorId, cancelled.ownerId);
  const b = await book('guest3', details);
  await status(b.id, 'cancelled', 'guest3');
  await status(b.id, 'accepted', 'owner1', 409);
});
test('TC14 – Ẩn khỏi tìm kiếm, chi tiết và đặt phòng', async () => {
  await moderate(1, 'hidden');
  assert.ok((await get('/homestays')).every((h) => h.id !== 1));
  await get(home, null, 404);
  await book('guest1', {}, 404);
  await moderate(1, 'approved');
});
test('TC15 – Liên hệ riêng theo đúng khách, đúng nhà và trạng thái', async () => {
  const path = '/homestays/cuc-bac-homestay';
  const checkContact = async (user, visible) => {
    const h = await get(path, user);
    assert.equal(Object.hasOwn(h, 'hotline'), visible);
    assert.equal(Object.hasOwn(h, 'email'), visible);
    assert.equal(
      Object.hasOwn(
        (await get('/homestays', user)).find((x) => x.id === 3),
        'hotline',
      ),
      visible,
    );
  };
  await checkContact(null, false);
  await checkContact('owner1', false);
  await checkContact('admin', true);
  const owner = (await login('owner3')).token;
  tokens.owner3 = owner;
  await checkContact('owner3', true);
  const b = await book('guest2', { roomTypeId: 7 });
  await checkContact('guest2', false);
  await status(b.id, 'accepted', 'owner3');
  await checkContact('guest2', true);
  await checkContact('guest3', false);
  await status(b.id, 'cancelled', 'guest2');
  await checkContact('guest2', false);
});
test('TC16 – CRUD nhà, phòng, tiện nghi, ảnh và duyệt lại', async () => {
  const values = {
    name: 'Nhà thử',
    areaId: 'dong-van',
    description: 'Nhà thử',
    address: 'Đồng Văn',
    hotline: '0000000000',
    email: 'home@example.test',
  };
  const h = await call('/owner/homestays', 'POST', 'owner1', values, 201);
  const path = '/owner/homestays/' + h.id;
  assert.equal(h.status, 'pending');
  await call(path, 'PATCH', 'owner2', { name: 'Sai' }, 403);
  const r = await call(
    path + '/room-types',
    'POST',
    'owner1',
    { name: 'Đôi', price: 200000, quantity: 2, capacity: 2 },
    201,
  );
  await call('/owner/room-types/' + r.id, 'PATCH', 'owner1', { price: 300000 });
  await call(path + '/amenities', 'PUT', 'owner1', { amenityIds: [1, 2] });
  await call(path + '/amenities', 'PUT', 'owner1', { amenityIds: [3, 999] }, 400);
  assert.deepEqual((await get(path, 'owner1')).amenityIds, [1, 2]);
  const image = await call(path + '/images', 'POST', 'owner1', upload(png, 'image/png', 'a.png'), 201);
  assert.ok(existsSync(join(dir, image.path.split('/').at(-1))));
  const photo = await app.fetch(image.path);
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), png);
  await moderate(h.id, 'approved');
  assert.equal((await get('/homestays/' + h.slug)).roomTypes[0].price, 300000);
  assert.equal((await call(path, 'PATCH', 'owner1', { name: 'Mới' })).status, 'pending');
  await get('/homestays/' + h.slug, null, 404);
  await call('/owner/images/' + image.id, 'DELETE', 'owner1');
  assert.ok(!existsSync(join(dir, image.path.split('/').at(-1))));
  await call('/owner/room-types/' + r.id, 'DELETE', 'owner1');
  await call(path, 'DELETE', 'owner1');
  await get(path, 'owner1', 404);
});
test('TC17 – Đăng ký, khóa, mở khóa và đăng xuất', async () => {
  const body = { name: 'Thử', email: 'new@example.test', password: 'Password12' };
  const { token, user } = await call('/auth/register', 'POST', null, body, 201);
  tokens.new = token;
  await call('/auth/register', 'POST', null, body, 409);
  assert.equal((await get('/auth/me', 'new')).role, 'guest');
  const path = '/admin/users/' + user.id + '/lock';
  await call(path, 'PATCH', 'admin', { locked: true });
  await get('/auth/me', 'new', 401);
  await login('new', body.password, 403);
  await call(path, 'PATCH', 'admin', { locked: false });
  tokens.new = (await login('new', body.password)).token;
  await call('/auth/logout', 'POST', 'new');
  await get('/auth/me', 'new', 401);
});
test('TC18 – Bảo toàn sức chứa và lịch sử khi sửa hoặc xóa', async () => {
  await call('/owner/room-types/2', 'PATCH', 'owner1', { capacity: 1 }, 409);
  await call('/owner/room-types/2', 'DELETE', 'owner1', undefined, 409);
  await call(ownerHome, 'DELETE', 'owner1', undefined, 409);
  assert.equal((await get(home)).status, 'approved');
});
test('TC19 – Điểm đến, trải nghiệm, tour, khu vực và bộ lọc cũ', async () => {
  for (const path of ['/destinations', '/experiences', '/tours', '/areas', '/amenities'])
    assert.ok((await get(path)).length);
  const rows = await get(
    '/homestays?area=dong-van&minPrice=100000&maxPrice=200000&guests=4&amenities=' +
      encodeURIComponent('Nước nóng'),
  );
  assert.deepEqual(
    rows.map((h) => h.id),
    [1],
  );
  assert.equal(rows[0].roomTypes.length, 1);
  await get('/homestays?guests=1&guests=2', null, 400);
  await get('/tours?limit=-1', null, 400);
});
test('TC20 – Tính đỉnh theo đêm, không cộng các lượt nối tiếp', async () => {
  const roomTypeId = 1;
  for (const [start, end, who] of [
    ['01', '02', 'guest3'],
    ['02', '03', 'guest3'],
    ['01', '03', 'guest1'],
  ]) {
    const b = await book(who, {
      roomTypeId,
      checkIn: '2027-05-' + start,
      checkOut: '2027-05-' + end,
    });
    await status(b.id, 'accepted');
  }
  await book('guest2', { roomTypeId, checkIn: '2027-05-01', checkOut: '2027-05-03' }, 409);
  assert.equal(statistics(db).counts.homestays, 39);
});

test('TC21 – Nhiều phòng và điều chỉnh số lượng khi đã có khách', async () => {
  const details = { roomTypeId: 1, rooms: 2, guests: 4, checkIn: '2027-07-01', checkOut: '2027-07-05' };
  const b = await book('guest2', details);
  await status(b.id, 'accepted');
  await call('/owner/room-types/1', 'PATCH', 'owner1', { quantity: 1 }, 409);
  const query = '/homestays?rooms=2&guests=4&checkIn=2027-07-02&checkOut=2027-07-04';
  assert.ok((await get(query)).every((h) => h.id !== 1));
  const auto = query.replace('rooms=2', 'rooms=auto');
  assert.ok((await get(auto)).every(h => !h.roomTypes.some(r => r.id === 1)));
  await status(b.id, 'cancelled', 'guest2');
  const price = db.prepare('SELECT price FROM room_types WHERE id=1').get().price * 2;
  const matches = await get(auto + '&minPrice=' + price + '&maxPrice=' + price);
  const choice = matches.find(h => h.id === 1);
  assert.equal(choice.price, price);
  assert.equal(choice.roomCount, 2);
  assert.equal(choice.roomTypes[0].id, 1);
  assert.ok((await get(query)).some((h) => h.id === 1 && h.roomTypes[0].available === 2));
});
test('TC22 – Không giả mạo chủ, người gửi, khách hoặc trạng thái ban đầu', async () => {
  await call(ownerHome, 'PATCH', 'owner1', { ownerId: 3 }, 400);
  await book('guest1', { status: 'accepted' }, 400);
  await book('guest1', { guestId: 8 }, 400);
  await call('/conversations/1/messages', 'POST', 'guest1', { senderId: 2, content: 'Thử' }, 400);
  await call('/admin/users/1/lock', 'PATCH', 'admin', { locked: true }, 403);
});
test('TC23 – Từ chối, duyệt lại và ẩn sau khi sửa phòng', async () => {
  await moderate(1, 'rejected');
  await get(home, null, 404);
  await moderate(1, 'approved');
  await call('/owner/room-types/1', 'PATCH', 'owner1', { price: 110000 });
  assert.equal((await get(ownerHome, 'owner1')).status, 'pending');
  await get(home, null, 404);
  await moderate(1, 'approved');
  assert.equal((await get(home)).price, 110000);
});

test('TC24 – Liên hệ trong yêu cầu khi nhà bị ẩn và sau khi hủy', async () => {
  let b = await book('guest2', { checkIn: '2027-08-02', checkOut: '2027-08-05' });
  let path = '/bookings/' + b.id;
  assert.equal(b.contact, undefined);
  await moderate(1, 'hidden');
  // Ẩn nhà tự từ chối yêu cầu đang chờ.
  await status(b.id, 'accepted', 'owner1', 409);
  await moderate(1, 'approved');
  b = await book('guest2', { checkIn: '2027-08-02', checkOut: '2027-08-05' });
  path = '/bookings/' + b.id;
  await status(b.id, 'accepted');
  await moderate(1, 'hidden');
  await get(path, 'guest3', 403);
  assert.deepEqual((await get(path, 'guest2')).contact, {
    hotline: '0000000001',
    email: 'nha1@example.test',
  });
  await status(b.id, 'cancelled', 'guest2');
  assert.equal((await get(path, 'guest2')).contact, undefined);
  await moderate(1, 'approved');
});

test('TC25 – Thay ảnh, kiểm tra chủ sở hữu và dọn tệp', async () => {
  const form = () => upload(png, 'image/png', 'file.png');
  const photo = await call(ownerHome + '/images', 'POST', 'owner1', form(), 201);
  const path = '/owner/images/' + photo.id;
  await moderate(1, 'approved');
  await call(path, 'PUT', 'owner2', form(), 403);
  await call(path, 'DELETE', 'owner2', undefined, 403);
  await call(path, 'PUT', 'owner1', upload(png, 'image/jpeg', 'file.jpg'), 400);
  assert.equal((await get(home)).status, 'approved');
  const next = await call(path, 'PUT', 'owner1', form());
  assert.equal(next.id, photo.id);
  assert.notEqual(next.path, photo.path);
  assert.equal((await get(ownerHome, 'owner1')).status, 'pending');
  assert.equal((await app.fetch(photo.path)).status, 404);
  assert.deepEqual(Buffer.from(await (await app.fetch(next.path)).arrayBuffer()), png);
  await call(path, 'DELETE', 'owner1');
  assert.equal((await app.fetch(next.path)).status, 404);
  await moderate(1, 'approved');
});

test('TC26 – Kiểm tra kiểu dữ liệu, cú pháp, bộ lọc, token và mã tài nguyên', async () => {
  for (const query of ['sort=abc', 'minRating=0x5', 'maxPrice=5&minPrice=10', 'rooms=-1', 'page=0'])
    await get('/homestays?' + query, null, 400);
  await get('/bookings/abc', 'guest1', 400);
  await get('/bookings/999999', 'guest1', 404);
  await get('/admin/homestays?status=xyz', 'admin', 400);
  await get('/experiences/%20', null, 400);
  await get('/destinations/%20', null, 400);
  await book('guest1', { guests: '1' }, 400);
  const bad = await app.fetch('/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{',
  });
  assert.equal(bad.status, 400);
  assert.match((await bad.json()).message, /không hợp lệ/);
  const invalid = await app.fetch('/api/auth/me', { headers: { authorization: 'Bearer abc' } });
  assert.equal(invalid.status, 401);
});

test('TC28 – Chủ quản lý danh sách tiện nghi riêng và mỗi lần sửa đều chờ duyệt', async () => {
  const path = ownerHome + '/amenities';
  const initial = (await get(ownerHome, 'owner1')).amenityIds;
  const catalog = await get('/amenities');
  const added = catalog.find((item) => !initial.includes(item.id)).id;
  const set = (amenityIds, who = 'owner1', code = 200) =>
    call(path, 'PUT', who, { amenityIds }, code);
  await set([], 'owner2', 403);
  await set([added, added], 'owner1', 400);
  const updated = await set([...initial, added]);
  assert.equal(updated.status, 'pending');
  assert.ok(updated.amenityIds.includes(added));
  await moderate(1, 'approved');
  assert.deepEqual((await set([])).amenityIds, []);
  await get(home, null, 404);
  await set(initial);
  assert.deepEqual(await get('/amenities'), catalog);
  await moderate(1, 'approved');
});

test('C2 – Lịch riêng theo chủ, chỉ tính đêm đã nhận và bỏ ngày trả', async () => {
  const checkIn = '2027-09-28', checkOut = '2027-09-30';
  const url = '/owner/room-types/2/availability?checkIn=' + checkIn + '&checkOut=' + checkOut;
  await get(url, 'owner2', 403);
  await get(url, 'guest1', 403);
  await get('/owner/room-types/2/availability', 'owner1', 400);
  const r = await book('guest1', { checkIn, checkOut });
  assert.equal((await get(url, 'owner1')).available, 1);
  await status(r.id, 'accepted');
  assert.deepEqual(await get(url, 'owner1'), {
    quantity: 1, available: 0, spans: [{ start: checkIn, end: checkOut, occupied: 1 }],
  });
  assert.equal((await get('/owner/room-types/2/availability?checkIn=2027-09-30&checkOut=2027-10-01', 'owner1')).available, 1);
  await status(r.id, 'cancelled', 'guest1');
  assert.equal((await get(url, 'owner1')).available, 1);
});

test('C2 – Nhật ký kiểm duyệt, lý do từ chối và quyền chỉ xem yêu cầu', async () => {
  const r = await book('guest1', { checkIn: '2027-11-01', checkOut: '2027-11-02' });
  const reason = 'Cần bổ sung thông tin.';
  const url = '/bookings/' + r.id + '/status';
  await call(url, 'PATCH', 'owner1', { status: 'rejected', reason: ' ' }, 400);
  await call(url, 'PATCH', 'owner1', { status: 'rejected', reason });
  await get('/admin/bookings', 'owner1', 403);
  await get('/admin/bookings/' + r.id, 'guest1', 403);
  await status(r.id, 'accepted', 'admin', 403);
  assert.ok((await get('/admin/bookings', 'admin')).some(b => b.id === r.id));
  const detail = await get('/admin/bookings/' + r.id, 'admin');
  assert.equal(detail.history.at(-1).reason, reason);
  assert.ok(detail.history.at(-1).actorName);
  assert.equal((await get('/bookings/' + r.id, 'guest1')).history.at(-1).reason, reason);
  await call('/admin/homestays/1/status', 'PATCH', 'admin', { status: 'rejected', reason });
  assert.equal((await get(ownerHome, 'owner1')).reason, reason);
  await get('/admin/moderation', 'owner1', 403);
  const entry = (await get('/admin/moderation', 'admin'))[0];
  assert.equal(entry.reason, reason);
  assert.equal(entry.actorId, 1);
  assert.ok(entry.changedAt);
  await moderate(1, 'approved');
  assert.equal((await get(home)).reason, undefined);
});

test('C2 – Chi tiết tài khoản và lịch sử khoá, mở khoá', async () => {
  const url = '/admin/users/2';
  await get(url, 'owner1', 403);
  const owner = await get(url, 'admin');
  assert.ok(owner.createdAt && owner.homes.some(h => h.id === 1) && owner.requestCount > 0);
  assert.equal(owner.password_hash, undefined);
  for (const locked of [true, true, false]) await call(url + '/lock', 'PATCH', 'admin', { locked });
  const account = await get(url, 'admin');
  assert.deepEqual(account.history.map(e => e.locked), [1, 0]);
  assert.ok(account.history.every(e => e.actorId === 1 && e.changedAt));
  tokens.owner1 = (await login('owner1')).token;
});

test('C2 – Chỉ đánh dấu đã đọc đến đúng tin nhắn, đúng người và hội thoại', async () => {
  const path = '/conversations/1/messages';
  const count = async () => (await get('/conversations', 'owner1')).find(t => t.id === 1).unread;
  assert.ok(await count() > 0);
  const lastId = (await get(path, 'owner1')).at(-1).id;
  await call(path, 'PATCH', 'owner2', { lastId }, 403);
  await call(path, 'PATCH', 'owner1', { lastId: 999999 }, 404);
  await call(path, 'POST', 'guest1', { content: 'Tin mới' }, 201);
  await call(path, 'PATCH', 'owner1', { lastId });
  assert.equal(await count(), 1);
  await call(path, 'PATCH', 'owner1', { lastId: (await get(path, 'owner1')).at(-1).id });
  assert.equal(await count(), 0);
});
