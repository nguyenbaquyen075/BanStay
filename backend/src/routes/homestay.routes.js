import { Router } from 'express';
import { getHomestays, getHomestayBySlug, getAvailability } from '../controllers/homestay.controller.js';

const router = Router();
router.get('/', getHomestays);
router.get('/:slug', getHomestayBySlug);
router.get('/:slug/availability', getAvailability);

export default router;
