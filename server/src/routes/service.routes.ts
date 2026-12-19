import { Router } from 'express';
import {
  createServiceController,
  createServiceSchema,
  deleteServiceController,
  listServicesController,
  listServicesQuerySchema,
  updateServiceController,
  updateServiceSchema,
} from '../controllers/service.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listServicesQuerySchema), listServicesController);
router.post('/', requireRole('ADMIN', 'LANDLORD'), validateBody(createServiceSchema), createServiceController);
router.put('/:id', requireRole('ADMIN', 'LANDLORD'), validateBody(updateServiceSchema), updateServiceController);
router.delete('/:id', requireRole('ADMIN', 'LANDLORD'), deleteServiceController);

export default router;
