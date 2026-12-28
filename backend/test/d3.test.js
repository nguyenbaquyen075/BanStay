import './env.js';
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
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
