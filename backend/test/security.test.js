import './env.js';
import './clock.js';
import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { scryptSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config, root } from '../src/config/index.js';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
import { start } from './http.js';

const dir = mkdtempSync(join(tmpdir(), 'banstay-sec-'));
const db = openDatabase(join(dir, 'test.sqlite'));
let app;

async function call(url, { method = 'GET', token, body, ip, server = app } = {}) {
  const headers = {};
  if (token) headers.authorization = 'Bearer ' + token;
  if (ip) headers['x-forwarded-for'] = ip;
  if (body) headers['content-type'] = 'application/json';
  const res = await server.fetch('/api' + url, { method, headers, body: body && JSON.stringify(body) });
  return { status: res.status, headers: res.headers, ...(await res.json()) };
}
const login = (user, password = 'Demo1234', options = {}) =>
  call('/auth/login', { method: 'POST', body: { email: user + '@example.test', password }, ...options });
const clearAttempts = () => db.exec('DELETE FROM login_attempts; DELETE FROM rate_hits');
const post = (url, body, options = {}) => call(url, { method: 'POST', body, ...options });
// Chạy tiến trình riêng vì cấu hình được đọc một lần khi nạp.
function run(args, env) {
  const clean = { ...process.env, ...env };
  for (const [key, value] of Object.entries(env)) if (value === undefined) delete clean[key];
  return spawnSync(process.execPath, args, { cwd: root, env: clean, encoding: 'utf8' });
}

before(async () => {
  initialize(db);
  await seed(db);
  app = await start(db, dir);
});
after(() => {
  app?.close();
  db.close();
  rmSync(dir, { force: true, recursive: true });
});

test('Link đặt lại mật khẩu: mặc định tắt, production không bao giờ bật', () => {
  const script = "import('./src/config/index.js').then(m => console.log(m.config.demoResetLink))";
  for (const [NODE_ENV, DEMO_RESET_LINK, expected] of [
    [undefined, undefined, 'false'],
    ['development', '0', 'false'],
    ['development', '1', 'true'],
    [undefined, '1', 'true'],
    ['production', undefined, 'false'],
    ['production', '1', 'false'],
  ]) {
    const result = run(['-e', script], { NODE_ENV, DEMO_RESET_LINK });
    assert.equal(result.stdout.trim(), expected, `${NODE_ENV}/${DEMO_RESET_LINK} ${result.stderr}`);
  }
});

test('Quên mật khẩu không ghi link hay token ra log, tắt thì không trả link', async (t) => {
  const logs = ['log', 'info', 'warn', 'error'].map((name) => t.mock.method(console, name, () => {}));
  const enabled = config.demoResetLink;
  t.after(() => (config.demoResetLink = enabled));
  config.demoResetLink = false;
  const result = await call('/auth/forgot', { method: 'POST', body: { email: 'admin@example.test' } });
  assert.equal(result.status, 200);
  assert.equal(result.data.demoLink, undefined);
  assert.ok(db.prepare('SELECT 1 FROM password_resets').get());
  assert.equal(logs.reduce((n, log) => n + log.mock.callCount(), 0), 0);
});

test('30 lần đăng nhập sai song song: chỉ 5 lần được kiểm mật khẩu', async () => {
  clearAttempts();
  const results = await Promise.all(Array.from({ length: 30 }, () => login('guest1', 'Sai12345')));
  const codes = results.map((r) => r.status);
  assert.equal(codes.filter((c) => c === 401).length, 5);
  assert.equal(codes.filter((c) => c === 429).length, 25);
  assert.equal(db.prepare('SELECT count(*) n FROM login_attempts').get().n, 5);
});

test('Đăng nhập đúng chuyển bản ghi giữ chỗ thành thành công và xoá bộ đếm của cặp', async () => {
  clearAttempts();
  for (let i = 0; i < 4; i++) assert.equal((await login('guest2', 'Sai12345')).status, 401);
  assert.equal((await login('guest2')).status, 200);
  assert.equal(db.prepare('SELECT count(*) n FROM login_attempts WHERE success=1').get().n, 1);
  for (let i = 0; i < 5; i++) assert.equal((await login('guest2', 'Sai12345')).status, 401);
  assert.equal((await login('guest2')).status, 429);
});

test('Không bật TRUST_PROXY: X-Forwarded-For giả không né được, 20 lần sai thì khoá IP trên mọi email', async () => {
  clearAttempts();
  for (let i = 0; i < 20; i++)
    assert.equal((await login('guest' + ((i % 10) + 1), 'Sai12345', { ip: '203.0.113.' + i })).status, 401);
  const blocked = await login('owner1', 'Demo1234', { ip: '198.51.100.1' });
  assert.equal(blocked.status, 429);
  assert.match(blocked.message, /quá 20 lần/);
  // Hết cửa sổ 15 phút thì đăng nhập lại được.
  db.exec('UPDATE login_attempts SET at=at-900001');
  assert.equal((await login('owner1')).status, 200);
});

test('Bật TRUST_PROXY: giới hạn theo (email, IP), người khác không khoá được chủ tài khoản', async (t) => {
  clearAttempts();
  const previous = config.trustProxy;
  config.trustProxy = 1;
  const proxied = await start(db, dir);
  config.trustProxy = previous;
  t.after(() => proxied.close());
  const from = (ip) => ({ ip, server: proxied });
  for (let i = 0; i < 5; i++) assert.equal((await login('guest3', 'Sai12345', from('203.0.113.9'))).status, 401);
  assert.equal((await login('guest3', 'Demo1234', from('203.0.113.9'))).status, 429);
  assert.equal((await login('guest3', 'Demo1234', from('198.51.100.7'))).status, 200);
  for (let i = 0; i < 15; i++)
    assert.equal((await login('guest' + (4 + (i % 5)), 'Sai12345', from('203.0.113.9'))).status, 401);
  assert.equal((await login('owner1', 'Demo1234', from('203.0.113.9'))).status, 429);
  assert.equal((await login('owner1', 'Demo1234', from('198.51.100.7'))).status, 200);
  assert.ok(db.prepare("SELECT 1 FROM login_attempts WHERE ip='198.51.100.7'").get());
});

test('Giới hạn 30 đêm và nhận phòng trong 365 ngày khi tạo và sửa yêu cầu', async () => {
  clearAttempts();
  // Đồng hồ thật của ca này: 12h ngày 26/12/2026 giờ VN.
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-26T05:00:00Z') });
  try {
    const token = (await login('guest1')).data.token;
    const book = (checkIn, checkOut) =>
      call('/bookings', { method: 'POST', token, body: { roomTypeId: 2, checkIn, checkOut, guests: 2 } });
    for (const [checkIn, checkOut, message] of [
      ['2027-07-01', '2027-08-01', /tối đa 30 đêm/],
      ['2027-01-10', '9999-12-31', /tối đa 30 đêm/],
      ['2027-12-27', '2027-12-28', /quá 365 ngày/],
    ]) {
      const result = await book(checkIn, checkOut);
      assert.equal(result.status, 400);
      assert.match(result.message, message);
    }
    assert.equal((await book('2027-12-26', '2027-12-27')).status, 201);
    const created = await book('2027-07-01', '2027-07-31');
    assert.equal(created.status, 201);
    const patch = (body) => call('/bookings/' + created.data.id, { method: 'PATCH', token, body });
    assert.match((await patch({ checkOut: '2027-08-01' })).message, /tối đa 30 đêm/);
    assert.match((await patch({ checkIn: '2028-01-01', checkOut: '2028-01-02' })).message, /quá 365 ngày/);
  } finally {
    mock.timers.reset();
  }
});

test('"Hôm nay" theo giờ Việt Nam, không theo UTC', async () => {
  clearAttempts();
  // 18:30 UTC ngày 26 là 01:30 ngày 27 ở Việt Nam.
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-26T18:30:00Z') });
  try {
    const token = (await login('guest2')).data.token;
    const book = (checkIn, checkOut) =>
      call('/bookings', { method: 'POST', token, body: { roomTypeId: 2, checkIn, checkOut, guests: 2 } });
    const past = await book('2026-12-26', '2026-12-28');
    assert.equal(past.status, 400);
    assert.match(past.message, /quá khứ/);
    assert.equal((await book('2026-12-27', '2026-12-28')).status, 201);
    // Kỳ kết thúc đúng "hôm nay" giờ VN thì đã được đánh giá.
    const { id } = db.prepare("SELECT id FROM users WHERE email='guest2@example.test'").get();
    const { lastInsertRowid: key } = db.prepare(
      `INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms)
      VALUES(?,4,'2026-12-25','2026-12-27',1,1)`,
    ).run(id);
    db.prepare("UPDATE booking_requests SET status='accepted' WHERE id=?").run(key);
    assert.equal((await call('/bookings/' + key, { token })).data.canReview, true);
  } finally {
    mock.timers.reset();
  }
});

test('Seed và reset bị từ chối khi NODE_ENV=production', () => {
  const path = join(dir, 'cli.sqlite');
  const env = { NODE_ENV: 'production', DB_PATH: path };
  assert.equal(run(['scripts/db.js', 'init'], env).status, 0);
  for (const action of ['seed', 'reset']) {
    const result = run(['scripts/db.js', action], env);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /NODE_ENV=production/);
  }
  const cli = openDatabase(path);
  try {
    assert.equal(cli.prepare('SELECT count(*) n FROM users').get().n, 0);
  } finally {
    cli.close();
  }
});

test('Header bảo mật trên phản hồi API, lỗi và ảnh tải lên', async (t) => {
  writeFileSync(join(dir, 'a.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  const expected = {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  };
  const verify = (res, hsts = null) => {
    for (const [name, value] of Object.entries(expected)) assert.equal(res.headers.get(name), value, name);
    assert.equal(res.headers.get('strict-transport-security'), hsts);
  };
  verify(await app.fetch('/api/health'));
  verify(await app.fetch('/api/khong-co'));
  const image = await app.fetch('/uploads/a.png');
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/png');
  verify(image);
  const production = config.production;
  t.after(() => (config.production = production));
  config.production = true;
  verify(await app.fetch('/api/health'), 'max-age=31536000');
});

async function proxy(t) {
  const previous = config.trustProxy;
  config.trustProxy = 1;
  const server = await start(db, dir);
  config.trustProxy = previous;
  t.after(() => server.close());
  return server;
}

test('IPv6 cùng /64 đếm chung; một email sai quá 30 lần từ nhiều IP thì bị chặn', async (t) => {
  clearAttempts();
  const server = await proxy(t);
  for (let i = 0; i < 5; i++)
    assert.equal((await login('guest3', 'Sai12345', { server, ip: `2001:db8:1:2::${i + 1}` })).status, 401);
  assert.equal((await login('guest3', 'Demo1234', { server, ip: '2001:db8:1:2:ffff::9' })).status, 429);
  assert.equal((await login('guest3', 'Demo1234', { server, ip: '2001:db8:1:3::1' })).status, 200);
  clearAttempts();
  for (let i = 0; i < 30; i++)
    assert.equal((await login('admin', 'Sai12345', { server, ip: '203.0.113.' + i })).status, 401);
  assert.equal((await login('admin', 'Demo1234', { server, ip: '198.51.100.1' })).status, 429);
  // IP từng đăng nhập đúng email này vẫn vào được; IP mới vẫn bị chặn.
  clearAttempts();
  const known = { server, ip: '2001:db8:9:9::1' };
  assert.equal((await login('admin', 'Demo1234', known)).status, 200);
  for (let i = 0; i < 30; i++)
    assert.equal((await login('admin', 'Sai12345', { server, ip: '203.0.113.' + i })).status, 401);
  assert.equal((await login('admin', 'Demo1234', { ...known, ip: '2001:db8:9:9::2' })).status, 200);
  assert.equal((await login('admin', 'Demo1234', { server, ip: '198.51.100.1' })).status, 429);
  db.prepare('UPDATE login_attempts SET at=?').run(Date.now() - 31 * 86400000);
  assert.equal((await login('admin', 'Demo1234', { server, ip: '198.51.100.1' })).status, 200);
  assert.equal(db.prepare('SELECT count(*) n FROM login_attempts').get().n, 1);
});

test('Giới hạn theo IP cho register, forgot, reset; forgot lặp không huỷ link quá 3 lần', async (t) => {
  clearAttempts();
  const server = await proxy(t);
  const links = [];
  for (let i = 0; i < 5; i++)
    links.push((await post('/auth/forgot', { email: 'guest6@example.test' }, { server, ip: '203.0.113.' + i })).data.demoLink);
  assert.equal(links.filter(Boolean).length, 3);
  const token = new URL(links[2]).searchParams.get('token');
  assert.equal((await post('/auth/reset', { token, password: 'Moi12345' })).status, 200);
  for (const [url, body, limit, status] of [
    ['/auth/register', { email: 'guest1@example.test', password: 'Demo1234', name: 'A' }, 10, 409],
    ['/auth/forgot', { email: 'khongco@example.test' }, 5, 200],
    ['/auth/reset', { token: 'a'.repeat(64), password: 'Demo1234' }, 10, 400],
  ]) {
    clearAttempts();
    for (let i = 0; i < limit; i++) assert.equal((await post(url, body)).status, status, url);
    assert.equal((await post(url, body)).status, 429, url);
  }
});

test('Tài khoản bị khoá, đúng mật khẩu: 403, không ghi thành công', async (t) => {
  clearAttempts();
  t.after(() => db.exec('UPDATE users SET locked=0'));
  db.exec("UPDATE users SET locked=1 WHERE email='guest7@example.test'");
  assert.equal((await login('guest7')).status, 403);
  assert.equal(db.prepare('SELECT count(*) n FROM login_attempts WHERE success=1').get().n, 0);
  assert.equal(db.prepare("SELECT action FROM audit_log ORDER BY id DESC").get().action, 'auth.login_failed');
});

test('Hash scrypt cũ (không ghi N) vẫn đăng nhập được và được nâng cấp', async (t) => {
  clearAttempts();
  const stored = () => db.prepare("SELECT password_hash h FROM users WHERE email='guest8@example.test'").get().h;
  const legacy = `scrypt:abc:${scryptSync('Demo1234', 'abc', 64).toString('hex')}`;
  db.prepare("UPDATE users SET password_hash=? WHERE email='guest8@example.test'").run(legacy);
  assert.equal((await login('guest8', 'Sai12345')).status, 401);
  assert.equal((await login('guest8')).status, 200);
  assert.equal(stored(), legacy); // Kiểm thử dùng N=2^14 nên không cần nâng.
  // Tiến trình riêng với N mặc định: đọc được hash 2^14 và 2^17, tạo hash mới 2^15.
  const heavy = `scrypt:abc:${scryptSync('Demo1234', 'abc', 64, { N: 2 ** 17, maxmem: 2 ** 28 }).toString('hex')}:131072`;
  const script = `import { hashPassword, matchesPassword, outdated } from './src/password.js';
    const next = await hashPassword('Demo1234');
    console.log(await matchesPassword('Demo1234', '${legacy}'), outdated('${legacy}'),
      next.split(':')[3], await matchesPassword('Demo1234', next), await matchesPassword('Demo1234', '${heavy}'));`;
  const result = run(['--input-type=module', '-e', script], { SCRYPT_LOG_N: undefined, NODE_ENV: undefined });
  assert.equal(result.stdout.trim(), 'true true 32768 true true', result.stderr);
  const logN = "import('./src/config/index.js').then(m => console.log(m.config.scryptLogN))";
  for (const [NODE_ENV, SCRYPT_LOG_N, expected] of [
    ['production', undefined, '15'],
    ['production', '14', '15'],
    ['production', '17', '17'],
    [undefined, '14', '14'],
  ])
    assert.equal(run(['-e', logN], { NODE_ENV, SCRYPT_LOG_N }).stdout.trim(), expected);
});

test('Trần ảnh, trần homestay chờ duyệt và đổi nội quy phải duyệt lại', async () => {
  clearAttempts();
  const token = (await login('owner1')).data.token;
  const home = db.prepare("SELECT h.id FROM homestays h JOIN users u ON u.id=owner_id WHERE u.email='owner1@example.test' AND status='approved'").get().id;
  const settings = async (body) =>
    (await call(`/owner/homestays/${home}/settings`, { method: 'PATCH', token, body })).data.status;
  assert.equal(await settings({ paused: true, instantBook: true, checkIn: '14:00' }), 'approved');
  assert.equal(await settings({ paused: false, rules: '' }), 'approved');
  assert.equal(await settings({ cancellation: 'Không hoàn cọc.' }), 'pending');
  db.prepare("UPDATE homestays SET status='approved' WHERE id=?").run(home);
  assert.equal(await settings({ cancellation: 'Không hoàn cọc.' }), 'approved');
  assert.equal(await settings({ rules: 'Không hút thuốc.' }), 'pending');

  db.prepare("UPDATE homestays SET status='approved' WHERE owner_id=(SELECT owner_id FROM homestays WHERE id=?)").run(home);
  const body = { name: 'Nhà mới', areaId: db.prepare('SELECT area_id a FROM homestays WHERE id=?').get(home).a,
    address: 'Số 1', description: 'Mô tả', hotline: '0000 123 456', email: 'a@example.test' };
  for (let i = 0; i < 3; i++) assert.equal((await post('/owner/homestays', body, { token })).status, 201);
  assert.equal((await post('/owner/homestays', body, { token })).status, 409);

  const add = db.prepare('INSERT INTO images(homestay_id,path) VALUES(?,?)');
  const count = () => db.prepare('SELECT count(*) n FROM images WHERE homestay_id=?').get(home).n;
  for (let i = count(); i < 20; i++) add.run(home, `/uploads/gia-${i}.png`);
  // PNG tối thiểu đủ qua bộ kiểm định dạng.
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000049444154' + '0000000049454e44ae426082', 'hex');
  const form = new FormData();
  form.set('image', new File([png], 'a.png', { type: 'image/png' }));
  const res = await app.fetch(`/api/owner/homestays/${home}/images`, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token },
    body: form,
  });
  assert.equal(res.status, 409, (await res.json()).message);
  assert.equal(count(), 20);
});

const userId = (name) => db.prepare('SELECT id FROM users WHERE email=?').get(name + '@example.test').id;
const token = async (user) => (await login(user)).data.token;
// Một homestay đã duyệt của chủ, kèm một yêu cầu đang chờ và một yêu cầu đã nhận.
function bookedHome(owner) {
  const home = db.prepare(`SELECT h.id,r.id room FROM homestays h JOIN room_types r ON r.homestay_id=h.id
    WHERE h.owner_id=? AND h.status='approved' LIMIT 1`).get(userId(owner));
  const add = () => db.prepare(`INSERT INTO booking_requests(guest_id,room_type_id,check_in,check_out,guests,rooms)
    VALUES(?,?,'2027-09-01','2027-09-02',1,1)`).run(userId('guest9'), home.room).lastInsertRowid;
  const pending = add();
  const accepted = add();
  db.prepare("UPDATE booking_requests SET status='accepted' WHERE id=?").run(accepted);
  return { ...home, pending, accepted };
}
function assertOwnerLocked({ id, pending, accepted }) {
  const status = (key) => db.prepare('SELECT status FROM booking_requests WHERE id=?').get(key).status;
  assert.equal(status(pending), 'rejected');
  assert.equal(status(accepted), 'accepted');
  assert.equal(db.prepare('SELECT status FROM homestays WHERE id=?').get(id).status, 'approved');
  const notes = db.prepare('SELECT title FROM notifications WHERE user_id=?').all(userId('guest9')).map((n) => n.title);
  for (const key of [pending, accepted])
    assert.ok(notes.some((t) => t.includes('#' + key) && t.includes('đã bị khóa')), 'thiếu thông báo #' + key);
}

test('Khoá chủ nhà: từ chối yêu cầu chờ, giữ yêu cầu đã nhận, không mở hội thoại mới', async (t) => {
  clearAttempts();
  t.after(() => db.exec('UPDATE users SET locked=0'));
  const home = bookedHome('owner2');
  const admin = await token('admin');
  const guest = await token('guest9');
  const other = await token('guest10');
  const chat = (who) => post('/conversations', { homestayId: home.id }, { token: who });
  const before = await chat(guest);
  assert.ok([200, 201].includes(before.status), before.message);
  const locked = await call(`/admin/users/${userId('owner2')}/lock`, { method: 'PATCH', token: admin, body: { locked: true } });
  assert.equal(locked.status, 200);
  assertOwnerLocked(home);
  assert.equal((await chat(other)).status, 404);
  const kept = await call(`/conversations/${before.data.id}/messages`, { token: guest });
  assert.equal(kept.status, 200);
});

test('Khoá chủ nhà khi xử lý báo cáo cũng từ chối yêu cầu chờ', async (t) => {
  clearAttempts();
  t.after(() => db.exec('UPDATE users SET locked=0'));
  const home = bookedHome('owner3');
  const { lastInsertRowid: report } = db.prepare(`INSERT INTO reports(reporter_id,target_type,target_id,reason)
    VALUES(?,'homestay',?,'spam')`).run(userId('guest9'), home.id);
  const result = await call('/admin/reports/' + report, {
    method: 'PATCH', token: await token('admin'), body: { status: 'resolved', action: 'lock', resolution: 'Vi phạm' },
  });
  assert.equal(result.status, 200, result.message);
  assertOwnerLocked(home);
});

test('Không khoá được tài khoản quản trị viên, vẫn mở khoá được', async (t) => {
  clearAttempts();
  t.after(() => db.exec("UPDATE users SET locked=0, role='guest' WHERE email='guest11@example.test'"));
  db.exec("UPDATE users SET role='admin' WHERE email='guest11@example.test'");
  const admin = await token('admin');
  const lock = (locked) =>
    call(`/admin/users/${userId('guest11')}/lock`, { method: 'PATCH', token: admin, body: { locked } });
  const denied = await lock(true);
  assert.equal(denied.status, 400);
  assert.match(denied.message, /quản trị viên/);
  db.exec("UPDATE users SET locked=1 WHERE email='guest11@example.test'");
  assert.equal((await lock(false)).status, 200);
});
