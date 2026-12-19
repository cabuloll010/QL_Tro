import { Router } from 'express';
import {
  createRoomAssetController,
  createAssetSchema,
  deleteRoomAssetController,
  listRoomAssetsController,
  updateRoomAssetController,
  updateAssetSchema,
} from '../controllers/asset.controller.js';
import {
  createRoomController,
  createRoomSchema,
  deleteRoomController,
  listAvailableRoomsController,
  listRoomsController,
  listRoomsQuerySchema,
  updateRoomController,
  updateRoomSchema,
} from '../controllers/room.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listRoomsQuerySchema), listRoomsController);
router.get('/available', listAvailableRoomsController);
router.post('/', requireRole('ADMIN', 'LANDLORD'), validateBody(createRoomSchema), createRoomController);
router.get('/:id/assets', listRoomAssetsController);
router.post(
  '/:id/assets',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(createAssetSchema),
  createRoomAssetController,
);
router.put(
  '/:id/assets/:assetId',
  requireRole('ADMIN', 'LANDLORD'),
  validateBody(updateAssetSchema),
  updateRoomAssetController,
);
router.delete('/:id/assets/:assetId', requireRole('ADMIN', 'LANDLORD'), deleteRoomAssetController);
router.put('/:id', requireRole('ADMIN', 'LANDLORD'), validateBody(updateRoomSchema), updateRoomController);
router.delete('/:id', requireRole('ADMIN', 'LANDLORD'), deleteRoomController);

export default router;
