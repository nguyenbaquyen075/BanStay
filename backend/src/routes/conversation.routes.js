import { Router } from 'express';
import { transaction } from '../db.js';
import { fields, found, id, integer, permit, string } from '../validate.js';
import { requireRole } from './auth.routes.js';
import { notify } from '../notify.js';
import { publicHome } from '../services/homestay.service.js';
import { paginate } from '../paginate.js';
import { fail } from '../validate.js';

const router = Router();
const select = `SELECT c.id,c.guest_id guestId,c.owner_id ownerId,c.homestay_id homestayId,
  h.name homestayName,g.name guestName,o.name ownerName,c.is_demo isDemo,
  CASE WHEN ${publicHome} THEN h.slug END slug,h.area_id areaId,
  CASE WHEN ${publicHome} THEN (SELECT path FROM images WHERE homestay_id=h.id ORDER BY id LIMIT 1) END image,
  (SELECT count(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_id<>$user
    AND m.id>coalesce((SELECT last_id FROM message_reads WHERE conversation_id=c.id AND user_id=$user),0)) unread
  FROM conversations c JOIN homestays h ON h.id=c.homestay_id
  JOIN users g ON g.id=c.guest_id JOIN users o ON o.id=c.owner_id`;
// Tin bị quản trị ẩn do vi phạm không trả nội dung gốc cho hai bên.
const messages = `SELECT id,conversation_id conversationId,sender_id senderId,
  CASE WHEN id IN (SELECT message_id FROM hidden_messages) THEN 'Tin nhắn đã bị ẩn do vi phạm quy định.' ELSE content END content,
  id IN (SELECT message_id FROM hidden_messages) hidden,created_at createdAt FROM messages`;
router.use(requireRole('guest', 'owner'));
router.get('/', (req, res) => {
  const data = req.db
    .prepare(select + ' WHERE $user IN (c.guest_id,c.owner_id) ORDER BY c.id DESC')
    .all({ $user: req.user.id });
  // Tin cuối của mọi hội thoại trong một truy vấn; data đã chỉ gồm hội thoại của người gọi.
  const last = new Map(req.db
    .prepare(messages + ` WHERE id IN (SELECT max(id) FROM messages
      WHERE conversation_id IN (SELECT value FROM json_each(?)) GROUP BY conversation_id)`)
    .all(JSON.stringify(data.map((c) => c.id)))
    .map((m) => [m.conversationId, m]));
  res.json({ data: data.map((c) => ({ ...c, lastMessage: last.get(c.id) ?? null })) });
});
router.post('/', requireRole('guest'), (req, res) => {
  const { db, user } = req;
  const home = integer(fields(req.body, ['homestayId'], ['homestayId']).homestayId);
  const result = transaction(db, () => {
    const { owner_id: owner } = found(
      db.prepare(`SELECT h.owner_id FROM homestays h WHERE h.id=? AND ${publicHome}`).get(home),
    );
    const { changes } = db
      .prepare(
        `INSERT INTO conversations(guest_id,owner_id,homestay_id) VALUES(?,?,?)
      ON CONFLICT(guest_id,homestay_id) DO NOTHING`,
      )
      .run(user.id, owner, home);
    return {
      changes,
      data: db.prepare(select + ' WHERE c.guest_id=? AND c.homestay_id=?').get({ $user: user.id }, user.id, home),
    };
  });
  res.status(result.changes ? 201 : 200).json({ data: result.data });
});
router
  .route('/:id/messages')
  .all((req, res, next) => {
    req.chatId = id(req.params.id);
    const chat = found(req.db.prepare('SELECT * FROM conversations WHERE id=?').get(req.chatId));
    permit([chat.guest_id, chat.owner_id].includes(req.user.id));
    req.chat = chat;
    next();
  })
  .get((req, res) => {
    // Trang 1 là các tin mới nhất; trong một trang vẫn xếp theo thời gian tăng dần.
    const page = paginate(req.db, req.query, messages + ' WHERE conversation_id=?', [req.chatId], 'id DESC');
    res.json({ ...page, data: page.data.reverse() });
  })
  .patch((req, res) => {
    const last = integer(fields(req.body, ['lastId'], ['lastId']).lastId);
    found(req.db.prepare('SELECT 1 FROM messages WHERE id=? AND conversation_id=?').get(last, req.chatId));
    req.db.prepare(`INSERT INTO message_reads VALUES(?,?,?) ON CONFLICT(conversation_id,user_id)
      DO UPDATE SET last_id=max(last_id,excluded.last_id)`).run(req.chatId, req.user.id, last);
    res.json({ data: { success: true } });
  })
  .post((req, res) => {
    const content = string(fields(req.body, ['content'], ['content']).content, 2000);
    // Chống gửi dồn: tối đa 10 tin mỗi phút cho một người.
    const { n } = req.db
      .prepare("SELECT count(*) n FROM messages WHERE sender_id=? AND created_at>datetime('now','-1 minute')")
      .get(req.user.id);
    if (n >= 10) fail(429, 'Bạn gửi tin quá nhanh, vui lòng chờ một chút.');
    const row = req.db
      .prepare('INSERT INTO messages(conversation_id,sender_id,content) VALUES(?,?,?)')
      .run(req.chatId, req.user.id, content);
    const to = req.user.id === req.chat.guest_id ? req.chat.owner_id : req.chat.guest_id;
    notify(req.db, to, 'message', `Tin nhắn mới từ ${req.user.name}.`, `/tin-nhan?c=${req.chatId}`);
    res.status(201).json({ data: req.db.prepare(messages + ' WHERE id=?').get(row.lastInsertRowid) });
  });
export default router;
