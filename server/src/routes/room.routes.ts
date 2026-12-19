import { Router } from 'express';
import {
  createRoomController,
  createRoomSchema,
  deleteRoomController,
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
router.post('/', requireRole('ADMIN', 'LANDLORD'), validateBody(createRoomSchema), createRoomController);
router.put('/:id', requireRole('ADMIN', 'LANDLORD'), validateBody(updateRoomSchema), updateRoomController);
router.delete('/:id', requireRole('ADMIN', 'LANDLORD'), deleteRoomController);

export default router;
