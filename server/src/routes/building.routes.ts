import { Router } from 'express';
import {
  createBuildingController,
  createBuildingSchema,
  deleteBuildingController,
  listBuildingsController,
  updateBuildingController,
  updateBuildingSchema,
} from '../controllers/building.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', listBuildingsController);
router.post('/', requireRole('ADMIN', 'LANDLORD'), validateBody(createBuildingSchema), createBuildingController);
router.put('/:id', requireRole('ADMIN', 'LANDLORD'), validateBody(updateBuildingSchema), updateBuildingController);
router.delete('/:id', requireRole('ADMIN', 'LANDLORD'), deleteBuildingController);

export default router;
