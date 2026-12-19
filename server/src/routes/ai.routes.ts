import { Router } from 'express';
import { askAssistantController, assistantSchema } from '../controllers/dashboard.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN', 'LANDLORD'));

router.post('/ask', validateBody(assistantSchema), askAssistantController);

export default router;
