import { Router } from 'express';
import { statistics, transaction } from '../db.js';
import { listings } from '../services/homestay.service.js';
import { check, date, fields, found, id, integer, permit, statusChange } from '../validate.js';
import { phone, requireRole, resetLink } from './auth.routes.js';
import { createHome, homeValues } from './owner.routes.js';
import { hashPassword } from '../password.js';
import { randomBytes } from 'node:crypto';
import { notify } from '../notify.js';
import { bookingPage, bookingSelect, changeStatus, getBooking, reviewSelect } from './booking.routes.js';
import { filters, paginate } from '../paginate.js';
import { todayVN } from '../stay.js';
import { audit } from '../audit.js';
import { commissionRate, commissionStays } from '../commission.js';
import { backup } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { email, fail, string } from '../validate.js';
const roles = { guest: 'Khách hàng', owner: 'Chủ homestay', admin: 'Quản trị viên' };

const router = Router();
router.use(requireRole('admin'));
// Gọi trong transaction khi homestay bị ẩn/từ chối hoặc chủ bị khoá: từ chối yêu cầu đang chờ, giữ yêu cầu đã nhận và báo các bên.
function unlist(db, actorId, homeId, status) {
  const reason = {
    hidden: 'Homestay tạm ẩn bởi quản trị viên',
    rejected: 'Homestay bị quản trị viên từ chối',
    locked: 'Tài khoản chủ homestay đã bị khóa',
  }[status];
  const rows = db.prepare(bookingSelect + ` WHERE h.id=? AND (b.status='pending' OR b.status='accepted' AND b.check_out>?)`)
    .all(homeId, todayVN());
  for (const b of rows) {
    if (b.status === 'pending') changeStatus(db, b.id, actorId, 'pending', 'rejected', reason);
    notify(db, b.guestId, 'booking', b.status === 'pending'
      ? `Yêu cầu #${b.id} tại ${b.homestayName} bị từ chối: ${reason}.`
      : `${reason}. Yêu cầu #${b.id} đã chấp nhận tại ${b.homestayName} vẫn được giữ.`, '/yeu-cau');
  }
  const kept = rows.filter((b) => b.status === 'accepted');
  if (kept.length)
    notify(db, kept[0].ownerId, 'booking',
      `${kept[0].homestayName}: còn ${kept.length} yêu cầu đã chấp nhận (${kept.map((b) => '#' + b.id).join(', ')}), bạn vẫn cần đón khách.`,
      '/quan-ly/yeu-cau');
}
// Chủ bị khoá không xử lý được yêu cầu nữa; trạng thái kiểm duyệt của homestay giữ nguyên.
function unlistOwner(db, actorId, ownerId) {
  for (const home of db.prepare('SELECT id FROM homestays WHERE owner_id=?').all(ownerId))
    unlist(db, actorId, home.id, 'locked');
}
const announcements = `SELECT a.id,a.sender_id senderId,u.name senderName,a.audience,a.title,a.link,
  a.recipient_count recipientCount,a.created_at createdAt FROM announcements a JOIN users u ON u.id=a.sender_id`;
router.get('/announcements', (req, res) => {
  res.json({ data: req.db.prepare(announcements + ' ORDER BY a.id DESC').all() });
});
router.post('/announcements', (req, res) => {
  const { db, user } = req;
  const body = fields(req.body, ['title', 'audience', 'link'], ['title', 'audience']);
  const title = string(body.title, 200);
  const { audience } = body;
  check(['all', 'guest', 'owner'].includes(audience), 'Đối tượng nhận thông báo không hợp lệ.');
  const link = body.link == null || body.link === '' ? null : body.link;
  check(link === null || (typeof link === 'string' && /^\/(?!\/)[^\\\s\x00-\x1f]*$/.test(link)),
    'Liên kết phải là đường dẫn nội bộ bắt đầu bằng một dấu /.');
  const data = transaction(db, () => {
    const { changes } = db.prepare(`INSERT INTO notifications(user_id,type,title,link)
      SELECT id,'system',?,? FROM users WHERE locked=0 AND (?='all' OR role=?)`)
      .run(title, link, audience, audience);
    const row = db.prepare(`INSERT INTO announcements(sender_id,audience,title,link,recipient_count)
      VALUES(?,?,?,?,?)`).run(user.id, audience, title, link, changes);
    audit(req, 'announcement.create', 'announcement', row.lastInsertRowid,
      `${roles[audience] || 'Tất cả'} · ${changes} người nhận · ${title}`);
    return db.prepare(announcements + ' WHERE a.id=?').get(row.lastInsertRowid);
  });
  res.status(201).json({ data });
});

const seasons = { auto: 'Tự động theo tháng', xuan: 'Mùa xuân', ha: 'Mùa hạ', thu: 'Mùa thu', dong: 'Mùa đông' };
router.patch('/settings', (req, res) => {
  const { season } = fields(req.body, ['season'], ['season']);
  check(Object.keys(seasons).includes(season), 'Giao diện mùa không hợp lệ.');
  transaction(req.db, () => {
    req.db.prepare(`INSERT INTO settings(key,value) VALUES('season',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`).run(season);
    audit(req, 'settings.update', null, null, 'Giao diện mùa: ' + seasons[season]);
  });
  res.json({ data: { season } });
});

// Hoa hồng: chỉ ghi nhận và đối chiếu, tiền chủ nhà chuyển ngoài hệ thống.
const monthOf = (value) => {
  check(typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value), 'Tháng không hợp lệ.');
  return value;
};
router.get('/commissions', (req, res) => {
  const month = monthOf(req.query.month ?? todayVN().slice(0, 7));
  res.json({ data: {
    month, rate: commissionRate(req.db),
    // Gồm cả khách chưa trả phòng trong tháng để thấy phần dự kiến.
    stays: req.db.prepare(commissionStays + ' AND substr(b.check_out,1,7)=? ORDER BY b.check_out DESC,b.id DESC').all(month),
    payments: req.db.prepare(`SELECT homestay_id homestayId,amount,paid_at paidAt,u.name actorName
      FROM commission_payments JOIN users u ON u.id=actor_id WHERE month=?`).all(month),
    months: req.db.prepare(`SELECT s.month,sum(s.commission) amount,
      coalesce(sum(s.commission) FILTER (WHERE p.month IS NOT NULL),0) paid
      FROM (${commissionStays} AND b.check_out<=?) s
      LEFT JOIN commission_payments p ON p.homestay_id=s.homestayId AND p.month=s.month
      GROUP BY s.month ORDER BY s.month`).all(todayVN()),
  } });
});
router.patch('/commissions', (req, res) => {
  const { rate } = fields(req.body, ['rate'], ['rate']);
  check(Number.isInteger(rate) && rate >= 0 && rate <= 50, 'Tỷ lệ hoa hồng phải là số nguyên từ 0 đến 50.');
  transaction(req.db, () => {
    const old = commissionRate(req.db);
    req.db.prepare(`INSERT INTO settings(key,value) VALUES('commission',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`).run(String(rate));
    audit(req, 'commission.rate', null, null, `${old}% → ${rate}%`);
  });
  res.json({ data: { rate } });
});
router.put('/commissions/:homeId', (req, res) => {
  const key = id(req.params.homeId);
  const { month, paid } = fields(req.body, ['month', 'paid'], ['month', 'paid']);
  check(typeof paid === 'boolean', 'Trường paid phải là true hoặc false.');
  // Tháng đã qua thì khách không huỷ được nữa nên số tiền không đổi.
  check(monthOf(month) < todayVN().slice(0, 7), 'Chỉ ghi nhận hoa hồng của tháng đã kết thúc.');
  const data = transaction(req.db, () => {
    const { name } = found(req.db.prepare('SELECT name FROM homestays WHERE id=?').get(key));
    const { amount } = req.db.prepare(`SELECT coalesce(sum(commission),0) amount FROM (${commissionStays} AND h.id=?)
      WHERE month=?`).get(key, month);
    check(!paid || amount > 0, 'Homestay không có hoa hồng trong tháng này.');
    const { changes } = paid
      ? req.db.prepare('INSERT OR IGNORE INTO commission_payments(homestay_id,month,amount,actor_id) VALUES(?,?,?,?)')
        .run(key, month, amount, req.user.id)
      : req.db.prepare('DELETE FROM commission_payments WHERE homestay_id=? AND month=?').run(key, month);
    if (changes) audit(req, paid ? 'commission.paid' : 'commission.unpaid', 'homestay', key,
      `${name} · ${month.split('-').reverse().join('/')} · ${amount.toLocaleString('vi-VN')} ₫`);
    return { homestayId: key, month, paid, amount };
  });
  res.json({ data });
});

router.get('/stats', (req, res) => {
  const data = statistics(req.db);
  data.reports = Object.fromEntries(req.db.prepare('SELECT status,count(*) n FROM reports GROUP BY status').all().map(r => [r.status, r.n]));
  data.reportedReviews = req.db.prepare(`SELECT count(DISTINCT target_id) n FROM reports
    WHERE target_type='review' AND status IN ('new','processing')`).get().n;
  res.json({ data });
});
router.get('/bookings', (req, res) => {
  res.json(bookingPage(req.db, req.query));
});
router.get('/bookings/:id', (req, res) => {
  res.json({ data: getBooking(req.db, req.user, id(req.params.id)) });
});
// Lọc theo ngày Việt Nam trong khi cột thời gian lưu UTC.
function vnDays(where, column, { from, to }) {
  if (from) where.add(`${column}>=datetime(?,'-7 hours')`, date(from));
  if (to) where.add(`${column}<datetime(?,'+1 day','-7 hours')`, date(to));
}
router.get('/moderation', (req, res) => {
  const { q, status, actor, home } = req.query;
  const where = filters();
  if (home) where.add('m.homestay_id=?', id(home));
  if (status) {
    check(['approved', 'hidden', 'rejected'].includes(status), 'Trạng thái không hợp lệ.');
    where.add('m.status=?', status);
  }
  if (actor) where.add('m.actor_id=?', id(actor));
  if (q?.trim()) where.add("instr(fold(concat_ws(' ',u.name,m.homestay_name,m.reason)),fold(?))>0", q.trim());
  vnDays(where, 'm.changed_at', req.query);
  const page = paginate(req.db, req.query, `SELECT m.id,actor_id actorId,u.name actorName,homestay_id homestayId,
    homestay_name homestayName,status,reason,changed_at changedAt FROM moderation_log m
    JOIN users u ON u.id=m.actor_id${where.sql}`, where.args, 'm.id DESC');
  page.actors = req.db.prepare('SELECT DISTINCT u.id,u.name FROM moderation_log m JOIN users u ON u.id=m.actor_id').all();
  res.json(page);
});
router.get('/homestays', (req, res) => {
  const { status } = req.query;
  check(
    status === undefined || ['pending', 'approved', 'hidden', 'rejected'].includes(status),
    'Trạng thái không hợp lệ.',
  );
  res.json({ data: listings(req.db, req.user, { manage: true, status }) });
});
// Thêm homestay cho đối tác: chủ đã có tài khoản hoặc tạo tài khoản chủ mới. Nhà mới chờ duyệt để bổ sung phòng và ảnh.
router.post('/homestays', async (req, res) => {
  check(req.body && typeof req.body === 'object');
  const { ownerId, owner, ...home } = req.body;
  const values = homeValues(home);
  check((ownerId === undefined) !== (owner === undefined), 'Chọn chủ homestay đã có hoặc nhập đối tác mới.');
  let account, hash;
  if (owner !== undefined) {
    fields(owner, ['name', 'email', 'phone'], ['name', 'email']);
    account = { name: string(owner.name), email: email(owner.email), phone: phone(owner.phone ?? null) };
    // Mật khẩu ngẫu nhiên không ai biết; đối tác tự đặt qua đường dẫn kích hoạt.
    hash = await hashPassword(randomBytes(32).toString('hex'));
  } else integer(ownerId);
  const data = transaction(req.db, () => {
    let key = ownerId, inviteLink;
    if (account) {
      if (req.db.prepare('SELECT 1 FROM users WHERE email=?').get(account.email)) fail(409, 'Email này đã có tài khoản.');
      key = req.db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'owner')")
        .run(account.name, account.email, hash).lastInsertRowid;
      if (account.phone) req.db.prepare('INSERT INTO user_profiles(user_id,phone) VALUES(?,?)').run(key, account.phone);
      inviteLink = resetLink(req.db, key, 7 * 1440);
      audit(req, 'user.create', 'user', key, account.email);
    }
    check(req.db.prepare("SELECT 1 FROM users WHERE id=? AND role='owner' AND locked=0").get(key),
      'Chủ homestay không tồn tại hoặc đã bị khoá.');
    const homeId = createHome(req.db, key, values);
    audit(req, 'home.create', 'homestay', homeId, values[0]);
    notify(req.db, key, 'moderation', `Quản trị viên đã thêm homestay ${values[0]} cho bạn.`, '/quan-ly/homestay/' + homeId);
    return { ...listings(req.db, req.user, { manage: true, id: homeId })[0], ...(inviteLink && { inviteLink }) };
  });
  res.status(201).json({ data });
});
router.patch('/homestays/:id/status', (req, res) => {
  const key = id(req.params.id);
  const { status, reason } = statusChange(req.body);
  check(['approved', 'hidden', 'rejected'].includes(status), 'Trạng thái kiểm duyệt không hợp lệ.');
  transaction(req.db, () => {
    const previous = found(req.db.prepare('SELECT status FROM homestays WHERE id=?').get(key)).status;
    req.db.prepare('UPDATE homestays SET status=? WHERE id=?').run(status, key);
    if (status !== 'approved' && ['approved', 'pending'].includes(previous)) unlist(req.db, req.user.id, key, status);
    req.db.prepare(`INSERT INTO moderation_log(actor_id,homestay_id,homestay_name,status,reason)
      SELECT ?,id,name,?,? FROM homestays WHERE id=?`).run(req.user.id, status, reason, key);
    const home = req.db.prepare('SELECT owner_id,name FROM homestays WHERE id=?').get(key);
    const label = { approved: 'đã được duyệt', rejected: 'bị từ chối', hidden: 'đã bị ẩn' }[status];
    audit(req, 'moderation.' + status, 'homestay', key, home.name + (reason ? ': ' + reason : ''));
    notify(req.db, home.owner_id, 'moderation', `Homestay ${home.name} ${label}${reason ? ': ' + reason : ''}.`, '/quan-ly/homestay');
  });
  res.json({ data: listings(req.db, req.user, { manage: true, id: key })[0] });
});
const users = 'SELECT id,name,email,role,locked,is_demo isDemo,(SELECT created_at FROM user_creation WHERE user_id=users.id) createdAt FROM users';
router.get('/users', (req, res) => {
  const { q, role, locked, sort } = req.query;
  const where = filters();
  if (role) {
    check(Object.hasOwn(roles, role), 'Vai trò không hợp lệ.');
    where.add('role=?', role);
  }
  if (locked) {
    check(['0', '1'].includes(locked), 'Trạng thái không hợp lệ.');
    where.add('locked=?', Number(locked));
  }
  if (q?.trim()) where.add("instr(fold(concat_ws(' ',name,email)),fold(?))>0", q.trim());
  const sql = `${users.replace(' FROM users', `,
    (SELECT count(*) FROM homestays WHERE owner_id=users.id) homeCount,
    (SELECT count(*) FROM booking_requests WHERE guest_id=users.id) requestCount FROM users`)}${where.sql}`;
  const order = { name: 'fold(name),id', recent: 'createdAt DESC,id' }[sort] ?? 'id';
  const page = paginate(req.db, req.query, sql, where.args, order);
  page.counts = req.db.prepare(`SELECT count(*) total,count(*) FILTER (WHERE role='guest') guest,
    count(*) FILTER (WHERE role='owner') owner,count(*) FILTER (WHERE role='admin') admin,
    count(*) FILTER (WHERE locked=1) locked FROM users`).get();
  res.json(page);
});
router.get('/users/:id', (req, res) => {
  const key = id(req.params.id);
  const data = found(req.db.prepare(users + ' WHERE id=?').get(key));
  data.homes = req.db.prepare('SELECT id,name,status FROM homestays WHERE owner_id=?').all(key);
  data.requestCount = req.db.prepare(`SELECT count(*) n FROM booking_requests b JOIN room_types r ON r.id=b.room_type_id
    JOIN homestays h ON h.id=r.homestay_id WHERE b.guest_id=? OR h.owner_id=?`).get(key, key).n;
  data.logins = req.db.prepare('SELECT id,ip,success,at FROM login_attempts WHERE user_id=? ORDER BY id DESC LIMIT 20').all(key);
  data.sessions = req.db.prepare('SELECT count(*) n FROM sessions WHERE user_id=? AND expires_at>?').get(key, Date.now()).n;
  data.history = req.db.prepare(`SELECT l.id,actor_id actorId,u.name actorName,l.locked,changed_at changedAt
    FROM lock_log l JOIN users u ON u.id=l.actor_id WHERE l.user_id=? ORDER BY l.id`).all(key);
  res.json({ data });
});
router.patch('/users/:id/lock', (req, res) => {
  const key = id(req.params.id);
  const { locked } = fields(req.body, ['locked'], ['locked']);
  check(typeof locked === 'boolean', 'Trường locked phải là true hoặc false.');
  permit(key !== req.user.id);
  const data = transaction(req.db, () => {
    const previous = found(req.db.prepare(users + ' WHERE id=?').get(key));
    if (previous.locked === Number(locked)) return previous;
    check(!locked || previous.role !== 'admin', 'Không thể khoá tài khoản quản trị viên.');
    req.db.prepare('UPDATE users SET locked=? WHERE id=?').run(Number(locked), key);
    req.db.prepare('INSERT INTO lock_log(actor_id,user_id,locked) VALUES(?,?,?)')
      .run(req.user.id, key, Number(locked));
    if (locked) {
      req.db.prepare('DELETE FROM sessions WHERE user_id=?').run(key);
      unlistOwner(req.db, req.user.id, key);
    }
    audit(req, locked ? 'user.lock' : 'user.unlock', 'user', key, previous.email);
    return req.db.prepare(users + ' WHERE id=?').get(key);
  });
  res.json({ data });
});
const openReports = `(SELECT count(*) FROM reports p WHERE p.target_type='review' AND p.target_id=v.id
  AND p.status IN ('new','processing'))`;
router.get('/reviews', (req, res) => {
  const { view, home, rating, q } = req.query;
  const where = filters();
  if (view) {
    check(['reported', 'hidden'].includes(view), 'Bộ lọc không hợp lệ.');
    where.add(view === 'hidden' ? 'v.hidden=1' : openReports + '>0');
  }
  if (home) where.add('h.id=?', id(home));
  if (rating) where.add('v.rating=?', id(rating));
  if (q?.trim()) where.add("instr(fold(concat_ws(' ',h.name,u.name,v.comment)),fold(?))>0", q.trim());
  const page = paginate(req.db, req.query,
    reviewSelect.replace(' FROM reviews v', `,${openReports} reportCount FROM reviews v`) + where.sql, where.args, 'v.id DESC');
  page.counts = req.db.prepare(`SELECT count(*) total,count(*) FILTER (WHERE ${openReports}>0) reported,
    count(*) FILTER (WHERE v.hidden=1) hidden FROM reviews v`).get();
  page.homes = req.db.prepare(`SELECT DISTINCT h.id,h.name FROM reviews v JOIN booking_requests b ON b.id=v.booking_id
    JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id`).all();
  res.json(page);
});
router.patch('/reviews/:id', (req, res) => {
  const key = id(req.params.id);
  const { hidden, reason } = fields(req.body, ['hidden', 'reason'], ['hidden']);
  check(typeof hidden === 'boolean', 'Trường hidden phải là true hoặc false.');
  check(!hidden || (typeof reason === 'string' && reason.trim()), 'Cần nhập lý do khi ẩn đánh giá.');
  const data = transaction(req.db, () => {
    found(req.db.prepare('UPDATE reviews SET hidden=?,hidden_reason=? WHERE id=?')
      .run(Number(hidden), hidden ? reason.trim().slice(0, 500) : null, key).changes);
    audit(req, hidden ? 'review.hide' : 'review.show', 'review', key, hidden ? reason.trim() : null);
    return req.db.prepare(reviewSelect + ' WHERE v.id=?').get(key);
  });
  res.json({ data });
});

// Đổi vai trò: không tự đổi, luôn còn quản trị viên hoạt động, chủ còn homestay thì không hạ quyền.
router.patch('/users/:id/role', (req, res) => {
  const key = id(req.params.id);
  const { role } = fields(req.body, ['role'], ['role']);
  check(Object.hasOwn(roles, role), 'Vai trò không hợp lệ.');
  permit(key !== req.user.id);
  const data = transaction(req.db, () => {
    const old = found(req.db.prepare(users + ' WHERE id=?').get(key));
    if (old.role === role) return old;
    if (old.role === 'admin' && !req.db.prepare("SELECT count(*) n FROM users WHERE role='admin' AND locked=0 AND id<>?").get(key).n)
      fail(409, 'Hệ thống phải còn ít nhất một quản trị viên đang hoạt động.');
    if (old.role === 'owner' && req.db.prepare('SELECT 1 FROM homestays WHERE owner_id=?').get(key))
      fail(409, 'Chủ homestay còn homestay nên không thể đổi vai trò.');
    if (old.role === 'guest' && req.db.prepare(`SELECT 1 FROM booking_requests WHERE guest_id=? AND status IN ('pending','accepted')
      AND check_out>? UNION SELECT 1 FROM conversations WHERE guest_id=?`).get(key, todayVN(), key))
      fail(409, 'Khách còn yêu cầu đặt chỗ hoặc hội thoại nên không thể đổi vai trò.');
    req.db.prepare('UPDATE users SET role=? WHERE id=?').run(role, key);
    req.db.prepare('DELETE FROM sessions WHERE user_id=?').run(key);
    audit(req, 'user.role', 'user', key, `${old.email}: ${old.role} → ${role}`);
    notify(req.db, key, 'security', `Vai trò tài khoản của bạn đã được đổi thành ${roles[role]}.`, null);
    return req.db.prepare(users + ' WHERE id=?').get(key);
  });
  res.json({ data });
});
router.post('/users/:id/logout', (req, res) => {
  const key = id(req.params.id);
  permit(key !== req.user.id);
  const user = found(req.db.prepare('SELECT email FROM users WHERE id=?').get(key));
  const n = req.db.prepare('DELETE FROM sessions WHERE user_id=?').run(key).changes;
  audit(req, 'user.logout', 'user', key, `${user.email}: ${n} phiên`);
  res.json({ data: { id: key, sessions: n } });
});

// Nhật ký hoạt động hệ thống.
const auditSelect = `SELECT a.id,a.actor_id actorId,u.name actorName,a.action,a.target_type targetType,
  a.target_id targetId,a.detail,a.ip,a.created_at createdAt FROM audit_log a LEFT JOIN users u ON u.id=a.actor_id`;
router.get('/audit', (req, res) => {
  const { q, actor, action, from, to } = req.query;
  const where = filters();
  if (actor) where.add('a.actor_id=?', id(actor));
  if (action) where.add('a.action=?', string(action, 50));
  if (q?.trim()) where.add("instr(fold(concat_ws(' ',u.name,a.detail,a.ip)),fold(?))>0", q.trim());
  vnDays(where, 'a.created_at', { from, to });
  res.json(paginate(req.db, req.query, auditSelect + where.sql, where.args, 'a.id DESC'));
});

// Báo cáo vi phạm: xem nội dung bị báo cáo, xử lý và báo kết quả cho người gửi.
const reportSelect = `SELECT p.id,p.reporter_id reporterId,u.name reporterName,p.target_type targetType,p.target_id targetId,
  p.reason,p.description,p.status,p.resolution,p.handled_by handledBy,hu.name handlerName,p.handled_at handledAt,
  p.created_at createdAt,p.is_demo isDemo FROM reports p JOIN users u ON u.id=p.reporter_id LEFT JOIN users hu ON hu.id=p.handled_by`;
const targetQueries = {
  homestay: `SELECT h.id,h.name title,h.description content,h.owner_id ownerId,o.name ownerName,h.status,
    h.status='hidden' hidden FROM homestays h JOIN users o ON o.id=h.owner_id WHERE h.id`,
  review: `SELECT v.id,h.name title,v.comment content,b.guest_id ownerId,g.name ownerName,v.rating,v.hidden
    FROM reviews v JOIN booking_requests b ON b.id=v.booking_id JOIN users g ON g.id=b.guest_id
    JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id WHERE v.id`,
  message: `SELECT m.id,'Tin nhắn' title,m.content,m.sender_id ownerId,s.name ownerName,
    m.id IN (SELECT message_id FROM hidden_messages) hidden FROM messages m JOIN users s ON s.id=m.sender_id WHERE m.id`,
};
function reportTarget(db, type, key) {
  return db.prepare(targetQueries[type] + '=?').get(key);
}
router.get('/reports', (req, res) => {
  const { status, type, reason } = req.query;
  const where = filters();
  if (status) {
    check(['new', 'processing', 'resolved', 'dismissed'].includes(status), 'Trạng thái không hợp lệ.');
    where.add('p.status=?', status);
  }
  if (type) {
    check(Object.hasOwn(targetQueries, type), 'Loại nội dung không hợp lệ.');
    where.add('p.target_type=?', type);
  }
  if (reason) where.add('p.reason=?', string(reason, 30));
  const page = paginate(req.db, req.query, reportSelect + where.sql, where.args, 'p.id DESC');
  // Mỗi loại nội dung một truy vấn thay vì một truy vấn cho mỗi báo cáo.
  for (const [kind, rows] of Map.groupBy(page.data, (r) => r.targetType)) {
    const found = new Map(req.db.prepare(targetQueries[kind] + ' IN (SELECT value FROM json_each(?))')
      .all(JSON.stringify(rows.map((r) => r.targetId))).map((t) => [t.id, t]));
    for (const r of rows) r.target = found.get(r.targetId) ?? null;
  }
  page.counts = Object.fromEntries(req.db.prepare('SELECT status,count(*) n FROM reports GROUP BY status')
    .all().map((r) => [r.status, r.n]));
  res.json(page);
});
router.get('/reports/:id', (req, res) => {
  const data = found(req.db.prepare(reportSelect + ' WHERE p.id=?').get(id(req.params.id)));
  data.target = reportTarget(req.db, data.targetType, data.targetId) ?? null;
  data.related = req.db.prepare(reportSelect + ' WHERE p.target_type=? AND p.target_id=? AND p.id<>? ORDER BY p.id DESC')
    .all(data.targetType, data.targetId, data.id);
  res.json({ data });
});
const reportLabels = { processing: 'đang được xử lý', resolved: 'đã được xử lý', dismissed: 'đã bị bác bỏ' };
router.patch('/reports/:id', (req, res) => {
  const key = id(req.params.id);
  const body = fields(req.body, ['status', 'action', 'resolution'], ['status']);
  check(Object.hasOwn(reportLabels, body.status), 'Trạng thái xử lý không hợp lệ.');
  const action = body.action ?? 'none';
  check(['none', 'hide', 'lock'].includes(action), 'Hành động không hợp lệ.');
  check(body.status === 'resolved' || action === 'none', 'Chỉ ẩn nội dung hoặc khoá người dùng khi xử lý báo cáo.');
  const resolution = typeof body.resolution === 'string' ? body.resolution.trim().slice(0, 1000) : '';
  check(body.status === 'processing' || resolution, 'Cần ghi kết quả xử lý.');
  const data = transaction(req.db, () => {
    const report = found(req.db.prepare('SELECT * FROM reports WHERE id=?').get(key));
    check(!['resolved', 'dismissed'].includes(report.status), 'Báo cáo này đã được xử lý xong.');
    const target = reportTarget(req.db, report.target_type, report.target_id);
    if (action === 'hide') {
      check(target, 'Nội dung bị báo cáo không còn tồn tại.');
      if (report.target_type === 'homestay') {
        req.db.prepare("UPDATE homestays SET status='hidden' WHERE id=?").run(target.id);
        if (['approved', 'pending'].includes(target.status)) unlist(req.db, req.user.id, target.id, 'hidden');
        req.db.prepare(`INSERT INTO moderation_log(actor_id,homestay_id,homestay_name,status,reason) VALUES(?,?,?,'hidden',?)`)
          .run(req.user.id, target.id, target.title, 'Báo cáo vi phạm #' + key + ': ' + resolution);
        notify(req.db, target.ownerId, 'moderation', `Homestay ${target.title} đã bị ẩn do vi phạm: ${resolution}`, '/quan-ly/homestay');
      } else if (report.target_type === 'review')
        req.db.prepare('UPDATE reviews SET hidden=1,hidden_reason=? WHERE id=?').run(resolution.slice(0, 500), target.id);
      else req.db.prepare('INSERT OR IGNORE INTO hidden_messages(message_id,hidden_by) VALUES(?,?)').run(target.id, req.user.id);
    }
    if (action === 'lock') {
      check(target, 'Nội dung bị báo cáo không còn tồn tại.');
      permit(target.ownerId !== req.user.id);
      const owner = req.db.prepare('SELECT role,locked FROM users WHERE id=?').get(target.ownerId);
      check(owner.role !== 'admin', 'Không thể khoá tài khoản quản trị viên.');
      if (!owner.locked) {
        req.db.prepare('UPDATE users SET locked=1 WHERE id=?').run(target.ownerId);
        req.db.prepare('INSERT INTO lock_log(actor_id,user_id,locked) VALUES(?,?,1)').run(req.user.id, target.ownerId);
        req.db.prepare('DELETE FROM sessions WHERE user_id=?').run(target.ownerId);
        unlistOwner(req.db, req.user.id, target.ownerId);
      }
    }
    // Xử lý xong thì đóng luôn các báo cáo trùng nội dung đang mở.
    const ids = body.status === 'processing' ? [key] : req.db.prepare(`SELECT id FROM reports WHERE target_type=? AND target_id=?
      AND status IN ('new','processing')`).all(report.target_type, report.target_id).map(r => r.id);
    for (const reportId of ids) {
      const r = req.db.prepare('SELECT reporter_id FROM reports WHERE id=?').get(reportId);
      req.db.prepare(`UPDATE reports SET status=?,resolution=?,handled_by=?,handled_at=CURRENT_TIMESTAMP WHERE id=?`)
        .run(body.status, resolution || null, req.user.id, reportId);
      notify(req.db, r.reporter_id, 'report', `Báo cáo #${reportId} ${reportLabels[body.status]}${resolution ? ': ' + resolution : ''}.`, '/tai-khoan/bao-cao');
    }
    audit(req, 'report.' + body.status, 'report', key, [action !== 'none' && action, resolution].filter(Boolean).join(': '));
    const data = req.db.prepare(reportSelect + ' WHERE p.id=?').get(key);
    data.target = reportTarget(req.db, data.targetType, data.targetId) ?? null;
    return data;
  });
  res.json({ data });
});

// Danh mục tiện nghi. Khu vực gắn với dữ liệu điểm đến nên chỉ xem.
const categories = ['Dịch vụ', 'Sinh hoạt', 'Ẩm thực'];
function amenityValues(body, old) {
  fields(body, ['name', 'category'], old ? [] : ['name', 'category']);
  const a = { ...old, ...body };
  check(categories.includes(a.category), 'Nhóm tiện nghi không hợp lệ.');
  const name = string(a.name, 60);
  return [name, a.category];
}
function uniqueName(db, name, except = 0) {
  if (db.prepare('SELECT 1 FROM amenities WHERE name=? COLLATE NOCASE AND id<>?').get(name, except)) fail(409, 'Tên đã tồn tại.');
}
router.post('/amenities', (req, res) => {
  const values = amenityValues(req.body);
  uniqueName(req.db, values[0]);
  const row = req.db.prepare('INSERT INTO amenities(name,category) VALUES(?,?)').run(...values);
  audit(req, 'catalog.create', 'amenity', row.lastInsertRowid, values[0]);
  res.status(201).json({ data: req.db.prepare('SELECT * FROM amenities WHERE id=?').get(row.lastInsertRowid) });
});
router.patch('/amenities/:id', (req, res) => {
  const key = id(req.params.id);
  const old = found(req.db.prepare('SELECT * FROM amenities WHERE id=?').get(key));
  const values = amenityValues(req.body, old);
  uniqueName(req.db, values[0], key);
  req.db.prepare('UPDATE amenities SET name=?,category=? WHERE id=?').run(...values, key);
  audit(req, 'catalog.update', 'amenity', key, `${old.name} → ${values[0]}`);
  res.json({ data: req.db.prepare('SELECT * FROM amenities WHERE id=?').get(key) });
});
router.delete('/amenities/:id', (req, res) => {
  const key = id(req.params.id);
  const old = found(req.db.prepare('SELECT * FROM amenities WHERE id=?').get(key));
  if (req.db.prepare('SELECT 1 FROM homestay_amenities WHERE amenity_id=?').get(key)) fail(409, 'Không thể xóa vì còn dữ liệu liên quan.');
  req.db.prepare('DELETE FROM amenities WHERE id=?').run(key);
  audit(req, 'catalog.delete', 'amenity', key, old.name);
  res.json({ data: { id: key } });
});

// Sao lưu: tạo bản sao SQLite trực tuyến, liệt kê và tải về. Khôi phục chỉ bằng lệnh trên máy chủ.
const backupName = /^[a-z-]+-\d{4}-\d{2}-\d{2}T[\dZ-]+\.sqlite$/;
const backupInfo = (dir, name) => { const s = statSync(join(dir, name)); return { name, size: s.size, createdAt: s.mtime.toISOString() }; };
router.get('/backups', (req, res) => {
  const files = existsSync(req.backupDir) ? readdirSync(req.backupDir).filter(n => backupName.test(n)) : [];
  res.json({ data: files.map(n => backupInfo(req.backupDir, n)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});
router.post('/backups', async (req, res) => {
  mkdirSync(req.backupDir, { recursive: true });
  const name = `banstay-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`;
  await backup(req.db, join(req.backupDir, name));
  audit(req, 'backup.create', 'backup', null, name);
  res.status(201).json({ data: backupInfo(req.backupDir, name) });
});
router.get('/backups/:name', (req, res) => {
  const { name } = req.params;
  check(backupName.test(name), 'Tên tệp không hợp lệ.');
  found(existsSync(join(req.backupDir, name)));
  audit(req, 'backup.download', 'backup', null, name);
  res.download(join(req.backupDir, name), name);
});
export default router;
