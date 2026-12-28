import './env.js';
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
import { todayVN } from '../src/stay.js';
import { start } from './http.js';

const dir = mkdtempSync(join(tmpdir(), 'banstay-d3-'));
const db = openDatabase(join(dir, 'test.sqlite'));
const tokens = {};
const path = '/admin/announcements';
let app;
async function call(url, method, who, body, code = 200) {
  const headers = { 'content-type': 'application/json' };
  if (who) headers.authorization = 'Bearer ' + tokens[who];
  const response = await app.fetch('/api' + url, { method, headers, body: JSON.stringify(body) });
  const result = await response.json();
  assert.equal(response.status, code, method + ' ' + url + ' ' + (result.message || ''));
  return result.data;
}
before(async () => {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
  for (const who of ['admin', 'guest1', 'owner1', 'owner2']) {
    const login = await call('/auth/login', 'POST', null, { email: who + '@example.test', password: 'Demo1234' });
    tokens[who] = login.token;
  }
});
after(() => {
  app?.close();
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

test('D3-01 – Chỉ quản trị viên được gửi và xem lịch sử thông báo', async () => {
  for (const method of ['GET', 'POST']) {
    const body = method === 'POST' ? { title: 'Tin chung', audience: 'all' } : undefined;
    for (const who of [null, 'guest1', 'owner1']) await call(path, method, who, body, who ? 403 : 401);
  }
  assert.deepEqual(await call(path, 'GET', 'admin'), []);
});

test('D3-02 – Kiểm tra tiêu đề, đối tượng, liên kết nội bộ và trường giả mạo', async () => {
  for (const body of [{ title: ' ' }, { title: 'a'.repeat(201) }, { title: 5 }, { audience: 'admin' },
    { senderId: 1 }, ...['https://example.org', '//example.org', '/\\example.org', '/\n/example.org', 'homestay', 4].map(link => ({ link }))]) {
    await call(path, 'POST', 'admin', { title: 'Tin', audience: 'guest', ...body }, 400);
  }
  assert.deepEqual(await call(path, 'GET', 'admin'), []);
});

test('D3-03 – Đúng từng người nhận chưa khoá, lịch sử và nhật ký', async () => {
  db.prepare('UPDATE users SET locked=1 WHERE email=?').run('guest2@example.test');
  const users = db.prepare('SELECT * FROM users ORDER BY id').all();
  const history = [];
  for (const audience of ['all', 'guest', 'owner']) {
    const title = audience.padEnd(200, 'đ');
    const link = audience === 'all' ? '/homestay?q=meo-vac#ket-qua' : undefined;
    const row = await call(path, 'POST', 'admin', { title, audience, link }, 201);
    history.unshift(row);
    const expected = users.filter(u => !u.locked && (audience === 'all' || u.role === audience)).map(u => u.id);
    assert.equal(row.recipientCount, expected.length);
    assert.equal(row.audience, audience);
    assert.equal(row.senderName, users.find(u => u.email === 'admin@example.test').name);
    assert.ok(row.createdAt);
    const notes = db.prepare("SELECT user_id,link FROM notifications WHERE type='system' AND title=? ORDER BY user_id").all(title);
    assert.deepEqual(notes.map(n => n.user_id), expected);
    assert.ok(notes.every(n => n.link === (link ?? null)));
  }
  assert.deepEqual(await call(path, 'GET', 'admin'), history);
  const log = await call('/admin/audit?action=announcement.create', 'GET', 'admin');
  assert.deepEqual(log.map(r => [r.actorId, r.targetType, r.targetId]), history.map(r => [r.senderId, 'announcement', r.id]));
});

test('D3-04 – Lỗi ghi audit hoàn tác thông báo và lịch sử', async () => {
  db.exec(`CREATE TEMP TRIGGER stop_audit BEFORE INSERT ON audit_log WHEN NEW.action='announcement.create'
    BEGIN SELECT RAISE(ABORT,'stop'); END`);
  try {
    await call(path, 'POST', 'admin', { audience: 'all', title: 'Hoàn tác' }, 409);
    assert.equal(db.prepare('SELECT 1 FROM notifications WHERE title=?').get('Hoàn tác'), undefined);
    assert.equal(db.prepare('SELECT 1 FROM announcements WHERE title=?').get('Hoàn tác'), undefined);
  } finally { db.exec('DROP TRIGGER stop_audit'); }
});

test('D3-05 – Chủ mở đúng hội thoại từ yêu cầu, không tạo trùng hoặc mở hộ chủ khác', async () => {
  const rows = await call('/bookings', 'GET', 'owner1');
  const chats = await call('/conversations', 'GET', 'owner1');
  const row = rows.find(b => !chats.some(c => c.guestId === b.guestId && c.homestayId === b.homestayId));
  const url = '/owner/bookings/' + row.id + '/conversation';
  await call(url, 'POST', 'guest1', undefined, 403);
  await call(url, 'POST', 'owner2', undefined, 404);
  const first = await call(url, 'POST', 'owner1');
  assert.deepEqual(await call(url, 'POST', 'owner1'), first);
  const chat = (await call('/conversations', 'GET', 'owner1')).find(c => c.id === first.id);
  assert.equal(chat.guestId, row.guestId);
  assert.equal(chat.homestayId, row.homestayId);
});

test('Giao diện mùa – ai cũng đọc được, chỉ quản trị viên đổi được và có nhật ký', async () => {
  const season = async who => (await call('/settings', 'GET', who)).season;
  assert.equal(await season(), 'auto');
  await call('/admin/settings', 'PATCH', null, { season: 'thu' }, 401);
  for (const who of ['guest1', 'owner1']) await call('/admin/settings', 'PATCH', who, { season: 'thu' }, 403);
  for (const body of [{}, { season: 'mua-mua' }, { season: ['thu'] }, { season: 'constructor' }, { season: 'thu', key: 'x' }])
    await call('/admin/settings', 'PATCH', 'admin', body, 400);
  assert.equal(await season(), 'auto');
  for (const value of ['thu', 'xuan']) {
    assert.deepEqual(await call('/admin/settings', 'PATCH', 'admin', { season: value }), { season: value });
    for (const who of [null, 'guest1', 'owner1']) assert.equal(await season(who), value);
  }
  assert.deepEqual(db.prepare("SELECT detail FROM audit_log WHERE action='settings.update' ORDER BY id").all().map(r => r.detail),
    ['Giao diện mùa: Mùa thu', 'Giao diện mùa: Mùa xuân']);
  await call('/admin/settings', 'PATCH', 'admin', { season: 'auto' });
  assert.equal(await season(), 'auto');
});

test('Hoa hồng – tính theo phòng khách đặt, giữ tỷ lệ lúc đặt, chỉ quản trị viên xem và ghi nhận', async () => {
  const today = todayVN(), url = '/admin/commissions';
  const day = n => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
  // Ngày cuối của tháng trước chắc chắn đã kết thúc.
  const end = new Date(Date.parse(today.slice(0, 7) + '-01') - 86400000).toISOString().slice(0, 10);
  const start = new Date(Date.parse(end) - 2 * 86400000).toISOString().slice(0, 10), month = end.slice(0, 7);
  const guest = db.prepare("SELECT id FROM users WHERE email='guest1@example.test'").get().id;
  const room = db.prepare(`SELECT r.id,r.homestay_id home FROM room_types r JOIN homestays h ON h.id=r.homestay_id
    WHERE h.status='approved' AND r.quantity>1 ORDER BY r.id LIMIT 1`).get();
  const add = (status, price, rate) => {
    const key = db.prepare(`INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms,price,commission_rate)
      VALUES(?,?,?,?,1,1,?,?)`).run(guest, room.id, start, end, price, rate).lastInsertRowid;
    if (status !== 'pending') db.prepare('UPDATE booking_requests SET status=? WHERE id=?').run(status, key);
    return key;
  };
  await call(url, 'GET', null, undefined, 401);
  for (const who of ['guest1', 'owner1']) {
    await call(url, 'GET', who, undefined, 403);
    await call(url, 'PATCH', who, { rate: 5 }, 403);
    await call(`${url}/${room.home}`, 'PUT', who, { month, paid: true }, 403);
  }
  const list = async () => call(`${url}?month=${month}`, 'GET', 'admin');
  const before = await list();
  const mine = data => data.stays.filter(s => s.homestayId === room.home).reduce((n, s) => n + s.commission, 0);
  const key = add('accepted', 333333, 15);
  for (const status of ['pending', 'rejected', 'cancelled']) add(status, 900000, 15);
  const data = await list();
  assert.equal(data.stays.length, before.stays.length + 1);
  const stay = data.stays.find(s => s.id === key);
  assert.deepEqual([stay.total, stay.rate, stay.commission], [666666, 15, 100000]);
  const due = mine(data);
  assert.equal(due, mine(before) + 100000);

  // Đổi tỷ lệ chỉ áp dụng cho yêu cầu gửi sau đó.
  for (const rate of [-1, 51, 7.5, '12', null]) await call(url, 'PATCH', 'admin', { rate }, 400);
  await call(url, 'PATCH', 'admin', { rate: 12 });
  assert.equal((await list()).rate, 12);
  assert.equal(mine(await list()), due);
  const made = await call('/bookings', 'POST', 'guest1',
    { roomTypeId: room.id, checkIn: day(200), checkOut: day(202), guests: 1 }, 201);
  assert.equal(db.prepare('SELECT commission_rate r FROM booking_requests WHERE id=?').get(made.id).r, 12);

  const mark = (paid, m = month, code = 200) => call(`${url}/${room.home}`, 'PUT', 'admin', { month: m, paid }, code);
  await mark(true, today.slice(0, 7), 400);
  await mark(true, '2020-01', 400);
  await mark(true, '2026-13', 400);
  await mark('true', month, 400);
  await call(`${url}/999999`, 'PUT', 'admin', { month, paid: true }, 404);
  for (let i = 0; i < 2; i++) assert.equal((await mark(true)).amount, due);
  const after = await list();
  assert.equal(after.payments.find(p => p.homestayId === room.home).amount, due);
  assert.equal(after.months.find(m => m.month === month).paid, due);
  assert.equal(after.months.find(m => m.month === month).amount, after.stays.reduce((n, s) => n + s.commission, 0));
  await mark(false);
  assert.equal((await list()).payments.length, 0);
  assert.deepEqual(db.prepare("SELECT action FROM audit_log WHERE action LIKE 'commission.%' ORDER BY id").all().map(r => r.action),
    ['commission.rate', 'commission.paid', 'commission.unpaid']);
  await call(url + '?month=abc', 'GET', 'admin', undefined, 400);
});

test('Quản trị viên thêm homestay cho đối tác và sửa thay chủ nhà', async () => {
  const home = { name: 'Nhà đối tác mới', areaId: db.prepare('SELECT area_id a FROM homestays LIMIT 1').get().a, address: 'Thôn thử',
    description: 'Nhà thử nghiệm', hotline: '0000000001', email: 'nha@example.test' };
  const add = (body, code = 201, who = 'admin') => call('/admin/homestays', 'POST', who, { ...home, ...body }, code);
  const ownerId = db.prepare("SELECT id FROM users WHERE email='owner1@example.test'").get().id;
  const guestId = db.prepare("SELECT id FROM users WHERE email='guest1@example.test'").get().id;
  await add({ ownerId }, 403, 'owner1');
  for (const body of [{}, { ownerId: guestId }, { ownerId: 999999 }, { ownerId: String(ownerId) }, { ownerId, owner: { name: 'A', email: 'a@example.test' } },
    { owner: { name: 'A', email: 'sai' } }, { ownerId, name: '' }, { ownerId, status: 'approved' }]) await add(body, 400);
  await add({ owner: { name: 'Trùng', email: 'owner1@example.test' } }, 409);
  const old = await add({ ownerId });
  assert.deepEqual([old.ownerId, old.status, old.inviteLink], [ownerId, 'pending', undefined]);

  // Đối tác mới tự đặt mật khẩu bằng đường dẫn, dùng được một lần.
  const made = await add({ owner: { name: 'Đối tác thử', email: 'doitac@example.test', phone: '0000000002' } });
  const token = new URL(made.inviteLink).searchParams.get('token');
  await call('/auth/reset', 'POST', null, { token, password: 'Doitac2026' });
  await call('/auth/reset', 'POST', null, { token, password: 'Doitac2027' }, 400);
  tokens.partner = (await call('/auth/login', 'POST', null, { email: 'doitac@example.test', password: 'Doitac2026' })).token;
  assert.deepEqual((await call('/owner/homestays', 'GET', 'partner')).map(h => h.id), [made.id]);

  // Quản trị viên sửa thì giữ trạng thái duyệt; chủ nhà sửa thì chờ duyệt lại.
  const url = '/owner/homestays/' + made.id;
  const room = await call(url + '/room-types', 'POST', 'admin', { name: 'Phòng đôi', capacity: 2, price: 400000, quantity: 2 }, 201);
  await call(`/admin/homestays/${made.id}/status`, 'PATCH', 'admin', { status: 'approved' });
  await call('/owner/room-types/' + room.id, 'PATCH', 'admin', { price: 450000 });
  assert.equal((await call(url, 'PATCH', 'admin', { name: 'Tên mới' })).status, 'approved');
  assert.equal((await call(url + '/settings', 'PATCH', 'admin', { rules: 'Giữ yên lặng' })).status, 'approved');
  assert.equal(db.prepare("SELECT count(*) n FROM audit_log WHERE action='home.update' AND target_id=?").get(made.id).n, 4);
  assert.equal(db.prepare("SELECT count(*) n FROM notifications WHERE user_id=? AND title LIKE '%đã cập nhật homestay%'").get(made.ownerId).n, 3);
  await call(url, 'PATCH', 'owner2', { name: 'Chiếm' }, 403);
  assert.equal((await call(url, 'PATCH', 'partner', { name: 'Chủ sửa' })).status, 'pending');
  // Việc hằng ngày và xoá vẫn chỉ của chủ nhà.
  for (const [method, path] of [['GET', '/owner/homestays'], ['POST', '/owner/homestays'], ['DELETE', url], ['GET', '/owner/quick-replies'],
    ['GET', `/owner/room-types/${room.id}/blocks`], ['POST', '/owner/bookings/1/conversation']]) await call(path, method, 'admin', undefined, 403);
});
