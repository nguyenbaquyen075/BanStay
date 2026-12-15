import { Router } from 'express';
import { experienceController, tourController } from '../controllers/experience.controller.js';

const router = Router();
router.get('/experiences', experienceController.list);
router.get('/experiences/:slug', experienceController.detail);
router.get('/tours', tourController.list);
router.get('/tours/:slug', tourController.detail);
export default router;
