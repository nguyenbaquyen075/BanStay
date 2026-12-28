import { Router } from 'express';
import auth from './auth.routes.js';
import bookings from './booking.routes.js';
import conversations from './conversation.routes.js';
import owner from './owner.routes.js';
import admin from './admin.routes.js';
import me from './me.routes.js';
import reviews from './review.routes.js';
import experienceRoutes from './experience.routes.js';
import destinationRoutes from './destination.routes.js';
import homestayRoutes from './homestay.routes.js';
import { getAreas } from '../controllers/homestay.controller.js';

const router = Router();
router.use('/auth', auth);
router.use('/bookings', bookings);
router.use('/conversations', conversations);
router.use('/owner', owner);
router.use('/admin', admin);
router.use('/me', me);
router.use('/reviews', reviews);
router.use(experienceRoutes);
router.use('/destinations', destinationRoutes);
router.use('/homestays', homestayRoutes);
router.get('/areas', getAreas);
// Công khai để trang đăng nhập cũng đổi theo mùa quản trị viên chọn.
router.get('/settings', (req, res) =>
  res.json({ data: { season: req.db.prepare("SELECT value FROM settings WHERE key='season'").get()?.value ?? 'auto' } }),
);
router.get('/amenities', (req, res) =>
  res.json({ data: req.db.prepare('SELECT * FROM amenities ORDER BY id').all() }),
);
export default router;
