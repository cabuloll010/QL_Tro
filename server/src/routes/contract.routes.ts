import { Router } from 'express';
import {
  createContractController,
  createContractSchema,
  endContractController,
  listContractsController,
  listContractsQuerySchema,
  renewContractController,
  renewContractSchema,
} from '../controllers/contract.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listContractsQuerySchema), listContractsController);
router.post('/', requireRole('ADMIN', 'LANDLORD'), validateBody(createContractSchema), createContractController);
router.patch(
  '/:id/renew',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(renewContractSchema),
  renewContractController,
);
router.patch('/:id/end', requireRole('ADMIN', 'LANDLORD'), endContractController);

export default router;
