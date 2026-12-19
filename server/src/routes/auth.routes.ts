import { Router } from 'express';
import {
  forgotPasswordController,
  forgotPasswordSchema,
  loginController,
  loginSchema,
  meController,
  registerController,
  registerSchema,
  resetPasswordController,
  resetPasswordSchema,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';

const router = Router();

router.post('/register', validateBody(registerSchema), registerController);
router.post('/login', validateBody(loginSchema), loginController);
router.post('/forgot-password', validateBody(forgotPasswordSchema), forgotPasswordController);
router.post('/reset-password', validateBody(resetPasswordSchema), resetPasswordController);
router.get('/me', requireAuth, meController);

export default router;
