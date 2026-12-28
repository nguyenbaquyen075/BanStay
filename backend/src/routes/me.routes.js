import { Router } from 'express';
import { transaction } from '../db.js';
import { check, fields, found, id, integer, string } from '../validate.js';
import { requireRole } from './auth.routes.js';
import { listings, publicHome } from '../services/homestay.service.js';

const router = Router();
router.use(requireRole());

router.get('/favorites', (req, res) => {
  const ids = req.db
    .prepare('SELECT homestay_id id FROM favorites WHERE user_id=? ORDER BY created_at DESC')
    .all(req.user.id)
    .map((row) => row.id);
  const homes = new Map(listings(req.db, req.user, { ids }).map((home) => [home.id, home]));
  // Homestay đã bị ẩn vẫn giữ trong danh sách yêu thích nhưng không trả chi tiết.
  res.json({ data: ids.map((key) => homes.get(key) ?? { id: key, unavailable: true }) });
});
// Gộp danh sách yêu thích lưu tạm trên trình duyệt khi khách đăng nhập.
router.post('/favorites/merge', (req, res) => {
  const { slugs } = fields(req.body, ['slugs'], ['slugs']);
  check(Array.isArray(slugs) && slugs.length <= 200 && slugs.every((s) => typeof s === 'string'), 'Danh sách không hợp lệ.');
  const insert = req.db.prepare(`INSERT INTO favorites(user_id,homestay_id)
    SELECT ?,id FROM homestays h WHERE slug=? AND ${publicHome} ON CONFLICT DO NOTHING`);
  transaction(req.db, () => {
    for (const slug of slugs) insert.run(req.user.id, slug);
  });
  res.json({ data: { success: true } });
});
router.put('/favorites/:homestayId', (req, res) => {
  const key = id(req.params.homestayId);
  found(req.db.prepare(`SELECT 1 FROM homestays h WHERE id=? AND ${publicHome}`).get(key));
  req.db.prepare('INSERT INTO favorites(user_id,homestay_id) VALUES(?,?) ON CONFLICT DO NOTHING').run(req.user.id, key);
  res.json({ data: { homestayId: key, favorite: true } });
});
router.delete('/favorites/:homestayId', (req, res) => {
  const key = id(req.params.homestayId);
  req.db.prepare('DELETE FROM favorites WHERE user_id=? AND homestay_id=?').run(req.user.id, key);
  res.json({ data: { homestayId: key, favorite: false } });
});

// Homestay đã xem gần đây, lưu theo tài khoản nên đổi máy vẫn còn.
router.get('/recent', (req, res) => {
  const views = req.db
    .prepare(`SELECT v.homestay_id id,v.viewed_at viewedAt FROM recent_views v JOIN homestays h ON h.id=v.homestay_id
      WHERE v.user_id=? AND ${publicHome} ORDER BY v.viewed_at DESC LIMIT 12`)
    .all(req.user.id);
  const homes = new Map(listings(req.db, req.user, { ids: views.map((v) => v.id) }).map((home) => [home.id, home]));
  res.json({ data: views.map(({ id: key, viewedAt }) => ({ ...homes.get(key), viewedAt })) });
});
router.put('/recent/:homestayId', (req, res) => {
  const key = id(req.params.homestayId);
  found(req.db.prepare(`SELECT 1 FROM homestays h WHERE id=? AND ${publicHome}`).get(key));
  req.db.prepare(`INSERT INTO recent_views(user_id,homestay_id) VALUES(?,?)
    ON CONFLICT DO UPDATE SET viewed_at=excluded.viewed_at`).run(req.user.id, key);
  res.json({ data: { homestayId: key } });
});
router.delete('/recent', (req, res) => {
  req.db.prepare('DELETE FROM recent_views WHERE user_id=?').run(req.user.id);
  res.json({ data: { success: true } });
});

router.get('/notifications', (req, res) => {
  const limit = req.query.limit ? integer(Number(req.query.limit), 100) : 30;
  const data = req.db
    .prepare(
      `SELECT id,type,title,link,created_at createdAt,read_at readAt FROM notifications
    WHERE user_id=? ORDER BY id DESC LIMIT ?`,
    )
    .all(req.user.id, limit);
  const { unread } = req.db
    .prepare('SELECT count(*) unread FROM notifications WHERE user_id=? AND read_at IS NULL')
    .get(req.user.id);
  res.json({ data, unread });
});
router.patch('/notifications/:id/read', (req, res) => {
  const key = id(req.params.id);
  // Điều kiện user_id ngăn đánh dấu thông báo của người khác.
  found(
    req.db
      .prepare('UPDATE notifications SET read_at=coalesce(read_at,CURRENT_TIMESTAMP) WHERE id=? AND user_id=?')
      .run(key, req.user.id).changes,
  );
  res.json({ data: { id: key } });
});
router.post('/notifications/read-all', (req, res) => {
  req.db
    .prepare('UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE user_id=? AND read_at IS NULL')
    .run(req.user.id);
  res.json({ data: { success: true } });
});

const targets = {
  homestay: "SELECT 1 FROM homestays WHERE id=? AND status='approved'",
  review: 'SELECT 1 FROM reviews WHERE id=? AND hidden=0',
  // Chỉ người trong hội thoại mới báo cáo được tin nhắn của hội thoại đó.
  message: `SELECT 1 FROM messages m JOIN conversations c ON c.id=m.conversation_id
    WHERE m.id=$id AND $user IN (c.guest_id,c.owner_id) AND m.sender_id<>$user`,
};
router.post('/reports', (req, res) => {
  const body = fields(req.body, ['targetType', 'targetId', 'reason', 'description'], ['targetType', 'targetId', 'reason']);
  check(Object.hasOwn(targets, body.targetType), 'Loại nội dung không hợp lệ.');
  check(['spam', 'sai_thong_tin', 'ngon_tu', 'lua_dao', 'khac'].includes(body.reason), 'Lý do không hợp lệ.');
  integer(body.targetId);
  const description = body.description == null || body.description === '' ? null : string(body.description, 1000);
  check(body.reason !== 'khac' || description, 'Vui lòng mô tả khi chọn lý do khác.');
  const sql = targets[body.targetType];
  found(
    body.targetType === 'message'
      ? req.db.prepare(sql).get({ $id: body.targetId, $user: req.user.id })
      : req.db.prepare(sql).get(body.targetId),
  );
  const dup = req.db
    .prepare(
      "SELECT id FROM reports WHERE reporter_id=? AND target_type=? AND target_id=? AND status IN ('new','processing')",
    )
    .get(req.user.id, body.targetType, body.targetId);
  check(!dup, 'Bạn đã báo cáo nội dung này, quản trị viên đang xử lý.');
  const row = req.db
    .prepare('INSERT INTO reports(reporter_id,target_type,target_id,reason,description) VALUES(?,?,?,?,?)')
    .run(req.user.id, body.targetType, body.targetId, body.reason, description);
  res.status(201).json({ data: { id: row.lastInsertRowid, status: 'new' } });
});
router.get('/reports', (req, res) => {
  const data = req.db
    .prepare(
      `SELECT id,target_type targetType,target_id targetId,reason,description,status,resolution,created_at createdAt,
    CASE target_type
      WHEN 'homestay' THEN (SELECT name FROM homestays WHERE id=target_id)
      WHEN 'review' THEN (SELECT h.name FROM reviews v JOIN booking_requests b ON b.id=v.booking_id
        JOIN room_types t ON t.id=b.room_type_id JOIN homestays h ON h.id=t.homestay_id WHERE v.id=target_id)
      ELSE (SELECT u.name FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.id=target_id) END targetName
    FROM reports WHERE reporter_id=? ORDER BY id DESC`,
    )
    .all(req.user.id);
  res.json({ data });
});
export default router;
