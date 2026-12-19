import { Router } from 'express';
import {
  loginController,
  loginSchema,
  meController,
  registerController,
  registerSchema,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';

const router = Router();

router.post('/register', validateBody(registerSchema), registerController);
router.post('/login', validateBody(loginSchema), loginController);
router.get('/me', requireAuth, meController);

export default router;
