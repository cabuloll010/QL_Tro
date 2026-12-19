import { Router } from 'express';
import {
  createExpenseController,
  createExpenseSchema,
  deleteExpenseController,
  listExpensesController,
  listExpensesQuerySchema,
  updateExpenseController,
  updateExpenseSchema,
} from '../controllers/expense.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN', 'LANDLORD'));

router.get('/', validateQuery(listExpensesQuerySchema), listExpensesController);
router.post('/', validateBody(createExpenseSchema), createExpenseController);
router.put('/:id', validateBody(updateExpenseSchema), updateExpenseController);
router.delete('/:id', deleteExpenseController);

export default router;
