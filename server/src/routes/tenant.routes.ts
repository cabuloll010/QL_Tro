import { Router } from 'express';
import { listTenantsController, listTenantsQuerySchema } from '../controllers/tenant.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN', 'LANDLORD'));

router.get('/', validateQuery(listTenantsQuerySchema), listTenantsController);

export default router;
