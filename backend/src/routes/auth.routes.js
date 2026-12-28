import { audit } from '../audit.js';
import { Router } from 'express';
import { createHmac, randomBytes } from 'node:crypto';
import { config } from '../config/index.js';
import { hashPassword, matchesPassword, outdated } from '../password.js';
import { isIPv6 } from 'node:net';
import { check, email, fail, fields, permit, string } from '../validate.js';
import { transaction } from '../db.js';
import { rawImage, parseImage, saveImage, removeImage } from '../services/upload.js';
import { notify } from '../notify.js';

const digest = (token) => createHmac('sha256', config.secret).update(token).digest('hex');
const columns = `u.id,u.name,u.email,u.role,u.is_demo AS isDemo,u.locked,
  (SELECT phone FROM user_profiles WHERE user_id=u.id) phone,
  (SELECT avatar FROM user_profiles WHERE user_id=u.id) avatar,
  (SELECT created_at FROM user_creation WHERE user_id=u.id) createdAt`;
const FAIL_LIMIT = 5;
const IP_FAIL_LIMIT = 20;
const ACCOUNT_FAIL_LIMIT = 30;
const FAIL_WINDOW = 15 * 60000;
const KEEP_ATTEMPTS = 30 * 86400000;
// Email không tồn tại vẫn chạy scrypt để thời gian trả lời không lộ tài khoản.
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

// Một máy thường có cả dải IPv6 /64 nên đếm theo /64; IPv4 bọc trong IPv6 giữ nguyên từng địa chỉ.
function clientKey(ip = '') {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!isIPv6(ip)) return ip;
  const [head, tail] = ip.split('%')[0].split('::').map((part) => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : [...head, '0', '0', '0', '0'];
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':') + '::/64';
}
// Ghi một lượt và trả false nếu đã đủ hạn mức trong 15 phút.
function allow(db, kind, key, limit) {
  const now = Date.now();
  db.prepare('DELETE FROM rate_hits WHERE at<=?').run(now - FAIL_WINDOW);
  if (db.prepare('SELECT count(*) n FROM rate_hits WHERE kind=? AND key=?').get(kind, key).n >= limit) return false;
  db.prepare('INSERT INTO rate_hits(kind,key,at) VALUES(?,?,?)').run(kind, key, now);
  return true;
}
function throttle(req, kind, limit) {
  if (!allow(req.db, kind, clientKey(req.ip), limit))
    fail(429, 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau 15 phút.');
}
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

// Cấp đường dẫn đặt mật khẩu, thay đường dẫn cũ. Chỉ lưu bản băm của token.
export function resetLink(db, userId, minutes) {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM password_resets WHERE user_id=?').run(userId);
  db.prepare('INSERT INTO password_resets(digest,user_id,expires_at) VALUES(?,?,?)')
    .run(digest(token), userId, Date.now() + minutes * 60000);
  return `${config.clientUrl}/dat-lai-mat-khau?token=${token}`;
}

const router = Router();
router.post('/register', async (req, res) => {
  const body = fields(req.body, ['email', 'password', 'name', 'role'], ['email', 'password', 'name']);
  const address = credentials(body);
  const name = string(body.name);
  const role = body.role === undefined ? 'guest' : body.role;
  check(['guest', 'owner'].includes(role), 'Chỉ được đăng ký khách hoặc chủ nhà.');
  throttle(req, 'register', 10);
  // Kiểm trùng trước khi băm để không tốn CPU; ràng buộc UNIQUE vẫn chặn hai request song song.
  if (req.db.prepare('SELECT 1 FROM users WHERE email=?').get(address)) fail(409, 'Dữ liệu đã tồn tại.');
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
  const ip = clientKey(req.ip);
  const now = Date.now();
  const since = now - FAIL_WINDOW;
  db.prepare('DELETE FROM login_attempts WHERE at<?').run(now - KEEP_ATTEMPTS);
  const block = (row, limit, label) => {
    if (row.n < limit) return;
    const minutes = Math.ceil((row.first + FAIL_WINDOW - now) / 60000);
    fail(429, `Đăng nhập sai quá ${label} lần. Vui lòng thử lại sau ${minutes} phút.`);
  };
  // Đếm và ghi giữ chỗ phải chạy liền nhau, không có await ở giữa, để request song song không lọt qua.
  // Theo cặp (email, IP) để người khác không khoá được chủ tài khoản.
  block(
    db
      .prepare(
        `SELECT count(*) n, min(at) first FROM login_attempts WHERE email=? AND ip=? AND success=0 AND at>?
        AND id>coalesce((SELECT max(id) FROM login_attempts WHERE email=? AND ip=? AND success=1),0)`,
      )
      .get(address, ip, since, address, ip),
    FAIL_LIMIT,
    FAIL_LIMIT,
  );
  // Theo IP trên mọi email, chặn thử một mật khẩu cho hàng loạt tài khoản. Đăng nhập đúng không xoá bộ đếm này.
  block(
    db.prepare('SELECT count(*) n, min(at) first FROM login_attempts WHERE ip=? AND success=0 AND at>?').get(ip, since),
    IP_FAIL_LIMIT,
    IP_FAIL_LIMIT,
  );
  // Theo tài khoản trên mọi IP, chặn dò mật khẩu từ nhiều máy.
  // shortcut: người lạ có thể khoá tạm một email 15 phút; thêm CAPTCHA hoặc xác nhận qua email khi triển khai thật.
  // IP từng đăng nhập đúng email này được miễn, để người lạ không khoá được chủ tài khoản.
  block(
    db
      .prepare(
        `SELECT count(*) n, min(at) first FROM login_attempts WHERE email=? AND success=0 AND at>?
        AND NOT EXISTS(SELECT 1 FROM login_attempts WHERE email=? AND ip=? AND success=1)`,
      )
      .get(address, since, address, ip),
    ACCOUNT_FAIL_LIMIT,
    ACCOUNT_FAIL_LIMIT,
  );
  const user = db.prepare('SELECT id,password_hash,locked FROM users WHERE email=?').get(address);
  // Lần thử được tính là sai cho đến khi kiểm xong mật khẩu.
  const { lastInsertRowid: attempt } = db
    .prepare('INSERT INTO login_attempts(email,user_id,ip,success,at) VALUES(?,?,?,0,?)')
    .run(address, user?.id ?? null, ip, now);
  const matched = await matchesPassword(body.password, user?.password_hash ?? (await dummyHash));
  // Tài khoản bị khoá không được tính là đăng nhập thành công và không xoá bộ đếm.
  const ok = Boolean(user && matched && !user.locked);
  const record = (action) => audit(req, action, 'user', user?.id ?? null, address, user?.id ?? null);
  const refuse = (status = 401, message = 'Email hoặc mật khẩu không đúng.') => {
    record('auth.login_failed');
    fail(status, message);
  };
  if (user?.locked && matched) refuse(403, 'Tài khoản đã bị khóa.');
  if (!ok) refuse();
  // Các bản băm đã biết là khớp mật khẩu này.
  const verified = new Set([user.password_hash]);
  // Nâng hash cũ lên tham số mới để mọi tài khoản tốn thời gian kiểm như nhau.
  if (outdated(user.password_hash)) {
    const next = await hashPassword(body.password);
    db.prepare('UPDATE users SET password_hash=? WHERE id=? AND password_hash=?').run(next, user.id, user.password_hash);
    verified.add(next);
  }
  // Trong lúc chờ scrypt, mật khẩu có thể đã đổi hoặc tài khoản bị khoá: đọc lại trong transaction tạo phiên.
  for (;;) {
    const { data, hash, locked } = transaction(db, () => {
      const row = db.prepare('SELECT password_hash,locked FROM users WHERE id=?').get(user.id);
      if (row.locked || !verified.has(row.password_hash)) return { hash: row.password_hash, locked: row.locked };
      db.prepare('UPDATE login_attempts SET success=1 WHERE id=?').run(attempt);
      record('auth.login');
      return { data: session(db, user.id) };
    });
    if (data) return res.json({ data });
    if (locked) refuse(403, 'Tài khoản đã bị khóa.');
    // Hash mới có thể do một lượt đăng nhập khác băm lại cùng mật khẩu.
    if (!(await matchesPassword(body.password, hash))) refuse();
    verified.add(hash);
  }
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
    // Đặt lại mật khẩu, khoá hoặc đổi mật khẩu từ máy khác trong lúc chờ scrypt đều đã thu hồi phiên này.
    if (!db.prepare('SELECT 1 FROM sessions WHERE digest=?').get(req.digest))
      fail(401, 'Phiên không hợp lệ hoặc đã hết hạn.');
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hash, user.id);
    // Giữ phiên hiện tại, đăng xuất mọi thiết bị khác.
    db.prepare('DELETE FROM sessions WHERE user_id=? AND digest<>?').run(user.id, req.digest);
    // Link quên mật khẩu đã cấp trước đó không còn dùng được, giống /forgot.
    db.prepare('DELETE FROM password_resets WHERE user_id=?').run(user.id);
    notify(db, user.id, 'security', 'Mật khẩu tài khoản vừa được thay đổi.', '/tai-khoan');
    audit(req, 'auth.password', 'user', user.id);
  });
  res.json({ data: { success: true } });
});
router.post('/forgot', (req, res) => {
  const address = email(fields(req.body, ['email'], ['email']).email);
  throttle(req, 'forgot', 5);
  const user = req.db.prepare('SELECT id FROM users WHERE email=? AND locked=0').get(address);
  let link;
  // Quá 3 lần cho một email thì lặng lẽ bỏ qua, link vừa cấp vẫn dùng được và không lộ tài khoản.
  if (user && allow(req.db, 'forgot-email', address, 3)) {
    link = resetLink(req.db, user.id, 30);
    // shortcut: chưa gửi email thật (không ghi link ra log); cần dịch vụ SMTP khi triển khai thật.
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
  strong(body.password);
  throttle(req, 'reset', 10);
  const find = () => {
    const row = req.db
      .prepare('SELECT user_id FROM password_resets WHERE digest=? AND used=0 AND expires_at>?')
      .get(digest(body.token), Date.now());
    if (!row) fail(400, 'Đường dẫn đặt lại đã hết hạn hoặc đã được dùng.');
    return row;
  };
  find(); // Token sai bị loại trước khi tốn CPU băm mật khẩu.
  const hash = await hashPassword(body.password);
  transaction(req.db, () => {
    const row = find();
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
