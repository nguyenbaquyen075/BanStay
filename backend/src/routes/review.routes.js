import { Router } from 'express';
import { transaction } from '../db.js';
import { fail, fields, found, id, integer, permit, string } from '../validate.js';
import { requireRole } from './auth.routes.js';
import { reviewSelect } from './booking.routes.js';
import { notify } from '../notify.js';

const router = Router();
const EDIT_DAYS = 7;
const getReview = (db, key) => found(db.prepare(reviewSelect + ' WHERE v.id=?').get(key));

const publicReview = `v.hidden=0 AND b.status='accepted' AND h.status='approved'
  AND NOT EXISTS(SELECT 1 FROM users o WHERE o.id=h.owner_id AND o.locked=1)`;
// Danh sách công khai theo homestay, bỏ đánh giá đã bị ẩn.
router.get('/homestay/:homestayId', (req, res) => {
  const key = id(req.params.homestayId);
  const data = req.db
    .prepare(`${reviewSelect} WHERE h.id=? AND ${publicReview} ORDER BY v.id DESC`)
    .all(key)
    .map(({ hiddenReason, guestId, bookingId, ...review }) => review);
  const summary = req.db
    .prepare(
      `SELECT count(*) count, round(avg(v.rating),1) average FROM reviews v JOIN booking_requests b ON b.id=v.booking_id
    JOIN room_types r ON r.id=b.room_type_id JOIN homestays h ON h.id=r.homestay_id WHERE h.id=? AND ${publicReview}`,
    )
    .get(key);
  res.json({ data, summary });
});
// Chủ xem toàn bộ đánh giá các homestay của mình (kể cả đã ẩn).
router.get('/mine', requireRole('owner'), (req, res) => {
  res.json({ data: req.db.prepare(reviewSelect + ' WHERE h.owner_id=? ORDER BY v.id DESC').all(req.user.id) });
});
router.patch('/:id', requireRole('guest'), (req, res) => {
  const { db, user } = req;
  const key = id(req.params.id);
  const body = fields(req.body, ['rating', 'comment']);
  if (body.rating !== undefined) integer(body.rating, 5);
  const comment = body.comment === undefined ? undefined : string(body.comment, 2000);
  const data = transaction(db, () => {
    const review = getReview(db, key);
    permit(review.guestId === user.id);
    const age = Date.now() - Date.parse(review.createdAt.replace(' ', 'T') + 'Z');
    if (age > EDIT_DAYS * 86400000) fail(409, `Chỉ sửa được đánh giá trong ${EDIT_DAYS} ngày.`);
    db.prepare(
      'UPDATE reviews SET rating=coalesce(?,rating),comment=coalesce(?,comment),updated_at=CURRENT_TIMESTAMP WHERE id=?',
    ).run(body.rating ?? null, comment ?? null, key);
    return getReview(db, key);
  });
  res.json({ data });
});
router.put('/:id/reply', requireRole('owner'), (req, res) => {
  const { db, user } = req;
  const key = id(req.params.id);
  const reply = string(fields(req.body, ['reply'], ['reply']).reply, 2000);
  const data = transaction(db, () => {
    const review = getReview(db, key);
    permit(review.ownerId === user.id);
    db.prepare('UPDATE reviews SET reply=?,replied_at=CURRENT_TIMESTAMP WHERE id=?').run(reply, key);
    notify(db, review.guestId, 'review', `Chủ nhà ${review.homestayName} đã phản hồi đánh giá của bạn.`, '/yeu-cau');
    return getReview(db, key);
  });
  res.json({ data });
});
export default router;
