import experienceRoutes from './experience.routes.js';
import offerRoutes from './offer.routes.js';
import destinationRoutes from './destination.routes.js';
import { Router } from 'express';
import homestayRoutes from './homestay.routes.js';
import { getAreas } from '../controllers/homestay.controller.js';

const router = Router();
router.use(experienceRoutes);
router.use('/offers', offerRoutes);
router.use('/destinations', destinationRoutes);
router.use('/homestays', homestayRoutes);
router.get('/areas', getAreas);

export default router;
