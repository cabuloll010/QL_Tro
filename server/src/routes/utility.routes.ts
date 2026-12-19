import { Router } from 'express';
import {
  createUtilityController,
  createUtilitySchema,
  listUtilitiesController,
  listUtilitiesQuerySchema,
} from '../controllers/utility.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listUtilitiesQuerySchema), listUtilitiesController);
router.post(
  '/',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(createUtilitySchema),
  createUtilityController,
);

export default router;
