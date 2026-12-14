import { Router } from 'express';
import { getHomestays, getHomestayBySlug } from '../controllers/homestay.controller.js';

const router = Router();
router.get('/', getHomestays);
router.get('/:slug', getHomestayBySlug);

export default router;
