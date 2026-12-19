import { Router } from 'express';
import aiRoutes from './ai.routes.js';
import authRoutes from './auth.routes.js';
import buildingRoutes from './building.routes.js';
import contractRoutes from './contract.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import expenseRoutes from './expense.routes.js';
import healthRoutes from './health.routes.js';
import incidentRoutes from './incident.routes.js';
import invoiceRoutes from './invoice.routes.js';
import notificationRoutes from './notification.routes.js';
import roomRoutes from './room.routes.js';
import serviceRoutes from './service.routes.js';
import tenantRoutes from './tenant.routes.js';
import utilityRoutes from './utility.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/buildings', buildingRoutes);
router.use('/rooms', roomRoutes);
router.use('/services', serviceRoutes);
router.use('/tenants', tenantRoutes);
router.use('/contracts', contractRoutes);
router.use('/utilities', utilityRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/incidents', incidentRoutes);
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/expenses', expenseRoutes);
router.use('/ai', aiRoutes);

export default router;
