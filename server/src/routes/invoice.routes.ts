import { Router } from 'express';
import {
  createPaymentController,
  createPaymentSchema,
  generateInvoicesController,
  generateInvoicesSchema,
  listInvoicesController,
  listInvoicesQuerySchema,
} from '../controllers/invoice.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listInvoicesQuerySchema), listInvoicesController);
router.post(
  '/generate',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(generateInvoicesSchema),
  generateInvoicesController,
);
router.post(
  '/:id/payments',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(createPaymentSchema),
  createPaymentController,
);

export default router;
