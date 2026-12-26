import './env.js';
import './clock.js';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
import { initialize, openDatabase } from '../src/db.js';
import { seed } from '../db/seed.js';
import { start } from './http.js';

const dir = mkdtempSync(join(tmpdir(), 'banstay-fixes-'));
const db = openDatabase(join(dir, 'test.sqlite'));
let app;

async function call(url, method = 'GET', token, body, code = 200) {
  const headers = token ? { authorization: 'Bearer ' + token } : {};
  if (body) headers['content-type'] = 'application/json';
  const res = await app.fetch('/api' + url, { method, headers, body: body && JSON.stringify(body) });
  const result = await res.json();
  assert.equal(res.status, code, `${method} ${url} → ${res.status} ${result.message || ''}`);
  return result;
}
const signIn = (name, code = 200, password = 'Demo1234') =>
  call('/auth/login', 'POST', null, { email: name + '@example.test', password }, code);
const userId = name => db.prepare('SELECT id FROM users WHERE email=?').get(name + '@example.test').id;
const hashOf = (password, N = 2 ** 14) => {
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(password, salt, 64, { N }).toString('hex')}:${N}`;
};
const setHash = (name, hash) => db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash, userId(name));
const sessions = name => db.prepare('SELECT count(*) n FROM sessions WHERE user_id=?').get(userId(name)).n;
// Chen thay đổi vào đúng lúc route chuẩn bị câu lệnh đứng ngay trước một lần chờ scrypt.
function during(t, match, change) {
  const prepare = db.prepare.bind(db);
  let done = false;
  const mock = t.mock.method(db, 'prepare', sql => {
    if (!done && sql.startsWith(match)) {
      done = true;
      change();
    }
    return prepare(sql);
  });
  t.after(() => mock.mock.restore());
  return mock;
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

test('Đăng nhập bằng mật khẩu cũ chạy đồng thời với đổi mật khẩu không tạo được phiên', async t => {
  const hash = hashOf('Moi12345');
  const mock = during(t, 'INSERT INTO login_attempts', () => setHash('guest1', hash));
  const before = sessions('guest1');
  await signIn('guest1', 401);
  mock.mock.restore();
  assert.equal(sessions('guest1'), before);
  const last = db.prepare('SELECT success FROM login_attempts ORDER BY id DESC').get();
  assert.equal(last.success, 0);
  assert.equal(db.prepare('SELECT action FROM audit_log ORDER BY id DESC').get().action, 'auth.login_failed');
});

test('Hash đổi giữa chừng nhưng cùng mật khẩu vẫn đăng nhập được', async t => {
  const hash = hashOf('Demo1234');
  during(t, 'INSERT INTO login_attempts', () => setHash('guest2', hash));
  assert.ok((await signIn('guest2')).data.token);
});

test('Hai lượt đăng nhập cùng nâng hash cũ đều thành công', async () => {
  // N khác tham số hiện hành nên cả hai lượt đều băm lại.
  setHash('guest3', hashOf('Demo1234', 2 ** 13));
  const results = await Promise.all([signIn('guest3'), signIn('guest3')]);
  assert.ok(results.every(r => r.data.token));
});

test('Tài khoản bị khoá trong lúc kiểm mật khẩu không nhận được phiên', async t => {
  during(t, 'INSERT INTO login_attempts', () => db.prepare('UPDATE users SET locked=1 WHERE id=?').run(userId('guest5')));
  const before = sessions('guest5');
  await signIn('guest5', 403);
  assert.equal(sessions('guest5'), before);
});

test('Đổi mật khẩu không ghi đè khi phiên bị thu hồi giữa chừng', async t => {
  const token = (await signIn('owner1')).data.token;
  const reset = hashOf('DatLai123');
  during(t, 'SELECT password_hash FROM users WHERE id=?', () => {
    setHash('owner1', reset);
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(userId('owner1'));
  });
  // Mật khẩu hiện tại được so với hash đọc sau khi chen nên đặt đúng mật khẩu mới đặt lại.
  await call('/auth/password', 'PUT', token, { currentPassword: 'DatLai123', newPassword: 'KeTanCong1' }, 401);
  assert.equal(db.prepare('SELECT password_hash FROM users WHERE id=?').get(userId('owner1')).password_hash, reset);
});

test('Nhật ký hệ thống tìm theo q trên toàn bộ dòng và lọc hành động chính xác', async () => {
  const admin = (await signIn('admin')).data.token;
  db.prepare("INSERT INTO audit_log(action,detail,ip) VALUES('t.q','Đồng Văn cũ nhất','10.9.8.7')").run();
  for (let i = 0; i < 210; i++) db.prepare("INSERT INTO audit_log(action,detail) VALUES('t.q.more','x')").run();
  const old = await call('/admin/audit?q=dong+van+cu+nhat&limit=8', 'GET', admin);
  assert.deepEqual([old.total, old.data[0].ip], [1, '10.9.8.7']);
  assert.equal((await call('/admin/audit?q=10.9.8.7', 'GET', admin)).total, 1);
  assert.equal((await call('/admin/audit?action=t.q', 'GET', admin)).total, 1);
  await signIn('admin', 401, 'SaiRoi123');
  const logins = await call('/admin/audit?action=auth.login&limit=200', 'GET', admin);
  assert.ok(logins.total && logins.data.every(r => r.action === 'auth.login'));
});

test('Số nhà theo khu vực bỏ nhà chưa có loại phòng', async () => {
  const count = async () => (await call('/areas')).data.find(a => a.id === 'dong-van').count;
  const before = await count();
  db.prepare(`INSERT INTO homestays(owner_id,slug,name,area_id,address,description,hotline,email,status,details)
    SELECT owner_id,'khong-phong','Chưa có phòng','dong-van',address,description,hotline,email,'approved',details
    FROM homestays LIMIT 1`).run();
  assert.equal(await count(), before);
  assert.equal((await call('/homestays/khong-phong')).data.slug, 'khong-phong');
});
test('Đổi mật khẩu khi đang đăng nhập làm link quên mật khẩu đã cấp trước đó không còn dùng được', async () => {
  const token = (await signIn('guest4')).data.token;
  const { demoLink } = (await call('/auth/forgot', 'POST', null, { email: 'guest4@example.test' })).data;
  const old = new URL(demoLink).searchParams.get('token');
  await call('/auth/password', 'PUT', token, { currentPassword: 'Demo1234', newPassword: 'DoiMoi1234' });
  await call('/auth/reset', 'POST', null, { token: old, password: 'KhongDuoc1' }, 400);
  await signIn('guest4', 401, 'KhongDuoc1');
  assert.ok((await signIn('guest4', 200, 'DoiMoi1234')).data.token);
});
