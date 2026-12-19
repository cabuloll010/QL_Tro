import { Router } from 'express';
import {
  createIncidentController,
  createIncidentSchema,
  listIncidentsController,
  listIncidentsQuerySchema,
  updateIncidentStatusController,
  updateIncidentStatusSchema,
} from '../controllers/incident.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listIncidentsQuerySchema), listIncidentsController);
router.post('/', validateBody(createIncidentSchema), createIncidentController);
router.patch(
  '/:id/status',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(updateIncidentStatusSchema),
  updateIncidentStatusController,
);

export default router;
