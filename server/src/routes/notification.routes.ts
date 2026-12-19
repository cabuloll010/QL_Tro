import { Router } from 'express';
import {
  createNotificationController,
  createNotificationSchema,
  listNotificationsController,
  markNotificationReadController,
} from '../controllers/notification.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', listNotificationsController);
router.post(
  '/',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(createNotificationSchema),
  createNotificationController,
);
router.patch('/:id/read', markNotificationReadController);

export default router;
