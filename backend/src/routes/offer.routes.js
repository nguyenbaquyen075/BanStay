import { Router } from 'express';
import { detail, list } from '../controllers/offer.controller.js';

const router = Router();
router.get('/', list);
router.get('/:slug', detail);
export default router;
