import { audit } from '../audit.js';
import { Router } from 'express';
import { createHmac, randomBytes } from 'node:crypto';
import { config } from '../config/index.js';
import { hashPassword, matchesPassword } from '../password.js';
import { check, email, fail, fields, permit, string } from '../validate.js';
import { transaction } from '../db.js';
import { rawImage, parseImage, saveImage, removeImage } from '../services/upload.js';
import { notify } from '../notify.js';

const digest = (token) => createHmac('sha256', config.secret).update(token).digest('hex');
const columns = `u.id,u.name,u.email,u.role,u.is_demo AS isDemo,u.locked,
  (SELECT phone FROM user_profiles WHERE user_id=u.id) phone,
  (SELECT avatar FROM user_profiles WHERE user_id=u.id) avatar`;
const FAIL_LIMIT = 5;
const FAIL_WINDOW = 15 * 60000;
export function authenticate(req, res, next) {
  const header = req.get('Authorization');
  if (header === undefined) return next();
  if (!/^Bearer [a-f0-9]{64}$/.test(header)) fail(401, 'Token không hợp lệ.');
  req.digest = digest(header.slice(7));
  req.user = req.db
    .prepare(
      `SELECT ${columns} FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.digest=? AND s.expires_at>?`,
    )
    .get(req.digest, Date.now());
  if (!req.user) fail(401, 'Phiên không hợp lệ hoặc đã hết hạn.');
  if (req.user.locked) fail(403, 'Tài khoản đã bị khóa.');
  next();
}
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) fail(401, 'Vui lòng đăng nhập.');
    permit(!roles.length || roles.includes(req.user.role));
    next();
  };

function strong(password) {
  check(
    typeof password === 'string' &&
      password.length >= 8 &&
      password.length <= 128 &&
      password.trim().length >= 8 &&
      /[a-zA-Z]/.test(password) &&
      /\d/.test(password),
    'Mật khẩu cần 8–128 ký tự, có cả chữ và số.',
  );
  return password;
}
function credentials(body) {
  strong(body.password);
  return email(body.email);
}
export function phone(value) {
  if (value === null || value === '') return null;
  const digits = typeof value === 'string' ? value.replace(/[\s.-]/g, '').replace(/^\+84/, '0') : '';
  check(/^0\d{9}$/.test(digits), 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.');
  return digits;
}
function session(db, userId) {
  const user = db.prepare(`SELECT ${columns} FROM users u WHERE u.id=?`).get(userId);
  if (user.locked) fail(403, 'Tài khoản đã bị khóa.');
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 7 * 86400000;
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), userId, expiresAt);
  return { token, expiresAt, user };
}

const router = Router();
router.post('/register', async (req, res) => {
  const body = fields(req.body, ['email', 'password', 'name', 'role'], ['email', 'password', 'name']);
  const address = credentials(body);
  const name = string(body.name);
  const role = body.role === undefined ? 'guest' : body.role;
  check(['guest', 'owner'].includes(role), 'Chỉ được đăng ký khách hoặc chủ nhà.');
  const hash = await hashPassword(body.password);
  const data = transaction(req.db, () => {
    const user = req.db
      .prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)')
      .run(name, address, hash, role);
    return session(req.db, user.lastInsertRowid);
  });
  res.status(201).json({ data });
});
router.post('/login', async (req, res) => {
  const body = fields(req.body, ['email', 'password'], ['email', 'password']);
  const address = email(body.email);
  check(
    typeof body.password === 'string' && body.password.length > 0 && body.password.length <= 128,
    'Cần nhập mật khẩu.',
  );
  const { db } = req;
  const since = Date.now() - FAIL_WINDOW;
  const failed = db
    .prepare(
      `SELECT count(*) n, min(at) first FROM login_attempts WHERE email=? AND success=0 AND at>?
      AND id>coalesce((SELECT max(id) FROM login_attempts WHERE email=? AND success=1),0)`,
    )
    .get(address, since, address);
  if (failed.n >= FAIL_LIMIT) {
    const minutes = Math.ceil((failed.first + FAIL_WINDOW - Date.now()) / 60000);
    fail(429, `Đăng nhập sai quá ${FAIL_LIMIT} lần. Vui lòng thử lại sau ${minutes} phút.`);
  }
  const user = db.prepare('SELECT id,password_hash FROM users WHERE email=?').get(address);
  const ok = Boolean(user && (await matchesPassword(body.password, user.password_hash)));
  db.prepare('INSERT INTO login_attempts(email,user_id,ip,success,at) VALUES(?,?,?,?,?)').run(
    address,
    user?.id ?? null,
    req.ip || '',
    Number(ok),
    Date.now(),
  );
  audit(req, ok ? 'auth.login' : 'auth.login_failed', 'user', user?.id ?? null, address, user?.id ?? null);
  if (!ok) fail(401, 'Email hoặc mật khẩu không đúng.');
  res.json({ data: transaction(db, () => session(db, user.id)) });
});
router.get('/me', requireRole(), (req, res) => res.json({ data: req.user }));
const me = (db, userId) => db.prepare(`SELECT ${columns} FROM users u WHERE u.id=?`).get(userId);
router.patch('/me', requireRole(), (req, res) => {
  const body = fields(req.body, ['name', 'phone']);
  const { db, user } = req;
  transaction(db, () => {
    if (body.name !== undefined) db.prepare('UPDATE users SET name=? WHERE id=?').run(string(body.name), user.id);
    if (body.phone !== undefined)
      db.prepare(`INSERT INTO user_profiles(user_id,phone) VALUES(?,?)
        ON CONFLICT(user_id) DO UPDATE SET phone=excluded.phone`).run(user.id, phone(body.phone));
  });
  res.json({ data: me(db, user.id) });
});
router.put('/me/avatar', requireRole(), rawImage, async (req, res) => {
  const path = saveImage(req.uploadDir, await parseImage(req));
  const old = req.db.prepare('SELECT avatar FROM user_profiles WHERE user_id=?').get(req.user.id);
  req.db.prepare(`INSERT INTO user_profiles(user_id,avatar) VALUES(?,?)
    ON CONFLICT(user_id) DO UPDATE SET avatar=excluded.avatar`).run(req.user.id, path);
  if (old?.avatar) removeImage(req.uploadDir, old.avatar);
  res.json({ data: me(req.db, req.user.id) });
});
router.get('/me/logins', requireRole(), (req, res) => {
  const data = req.db
    .prepare(`SELECT id,ip,success,at FROM login_attempts WHERE user_id=? ORDER BY id DESC LIMIT 20`)
    .all(req.user.id)
    .map((row) => ({ ...row, success: Boolean(row.success), at: new Date(row.at).toISOString() }));
  res.json({ data });
});
router.put('/password', requireRole(), async (req, res) => {
  const body = fields(req.body, ['currentPassword', 'newPassword'], ['currentPassword', 'newPassword']);
  const { db, user } = req;
  const row = db.prepare('SELECT password_hash FROM users WHERE id=?').get(user.id);
  check(typeof body.currentPassword === 'string' && body.currentPassword.length <= 128, 'Cần nhập mật khẩu hiện tại.');
  if (!(await matchesPassword(body.currentPassword, row.password_hash)))
    fail(400, 'Mật khẩu hiện tại không đúng.');
  check(strong(body.newPassword) !== body.currentPassword, 'Mật khẩu mới phải khác mật khẩu cũ.');
  const hash = await hashPassword(body.newPassword);
  transaction(db, () => {
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash, user.id);
    // Giữ phiên hiện tại, đăng xuất mọi thiết bị khác.
    db.prepare('DELETE FROM sessions WHERE user_id=? AND digest<>?').run(user.id, req.digest);
    notify(db, user.id, 'security', 'Mật khẩu tài khoản vừa được thay đổi.', '/tai-khoan');
    audit(req, 'auth.password', 'user', user.id);
  });
  res.json({ data: { success: true } });
});
router.post('/forgot', (req, res) => {
  const address = email(fields(req.body, ['email'], ['email']).email);
  const user = req.db.prepare('SELECT id FROM users WHERE email=? AND locked=0').get(address);
  let link;
  if (user) {
    const token = randomBytes(32).toString('hex');
    req.db.prepare('DELETE FROM password_resets WHERE user_id=?').run(user.id);
    req.db
      .prepare('INSERT INTO password_resets(digest,user_id,expires_at) VALUES(?,?,?)')
      .run(digest(token), user.id, Date.now() + 30 * 60000);
    link = `${config.clientUrl}/dat-lai-mat-khau?token=${token}`;
    // shortcut: chưa gửi email thật, link ghi ra log máy chủ; cần dịch vụ SMTP khi triển khai thật.
    console.log('[đặt lại mật khẩu]', address, link);
  }
  // Luôn trả cùng một câu để không lộ email nào có tài khoản.
  res.json({
    data: {
      message: 'Nếu email có trong hệ thống, đường dẫn đặt lại mật khẩu đã được gửi.',
      ...(config.demoResetLink && link && { demoLink: link }),
    },
  });
});
router.post('/reset', async (req, res) => {
  const body = fields(req.body, ['token', 'password'], ['token', 'password']);
  check(typeof body.token === 'string' && /^[a-f0-9]{64}$/.test(body.token), 'Đường dẫn không hợp lệ.');
  const hash = await hashPassword(strong(body.password));
  transaction(req.db, () => {
    const row = req.db
      .prepare('SELECT user_id FROM password_resets WHERE digest=? AND used=0 AND expires_at>?')
      .get(digest(body.token), Date.now());
    if (!row) fail(400, 'Đường dẫn đặt lại đã hết hạn hoặc đã được dùng.');
    req.db.prepare('UPDATE password_resets SET used=1 WHERE digest=?').run(digest(body.token));
    req.db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash, row.user_id);
    req.db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.user_id);
    notify(req.db, row.user_id, 'security', 'Mật khẩu đã được đặt lại.', '/tai-khoan');
    audit(req, 'auth.reset', 'user', row.user_id, null, row.user_id);
  });
  res.json({ data: { success: true } });
});
router.post('/logout', requireRole(), (req, res) => {
  req.db.prepare('DELETE FROM sessions WHERE digest=?').run(req.digest);
  res.json({ data: { success: true } });
});
export default router;
