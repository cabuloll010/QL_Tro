import { Router } from 'express';
import authRoutes from './auth.routes.js';
import buildingRoutes from './building.routes.js';
import contractRoutes from './contract.routes.js';
import healthRoutes from './health.routes.js';
import roomRoutes from './room.routes.js';
import serviceRoutes from './service.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/buildings', buildingRoutes);
router.use('/rooms', roomRoutes);
router.use('/services', serviceRoutes);
router.use('/contracts', contractRoutes);

export default router;
