import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createExpenseForUser,
  deleteExpenseForUser,
  listExpenses,
  updateExpenseForUser,
} from '../services/expense.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';
import { billingMonthSchema, dateOnlySchema, parseDateOnly } from '../utils/validation.js';

const expenseCategorySchema = z.enum(['MAINTENANCE', 'ELECTRICITY', 'WATER', 'SALARY', 'OTHER']);

export const listExpensesQuerySchema = z.object({
  month: billingMonthSchema.optional(),
  building_id: z.coerce.number().int().positive().optional(),
});

export const createExpenseSchema = z.object({
  building_id: z.number().int().positive(),
  title: z.string().trim().min(1).max(200),
  category: expenseCategorySchema,
  amount: z.number().finite().positive(),
  expense_date: dateOnlySchema,
  description: z.string().trim().max(500).nullable().optional(),
});

export const updateExpenseSchema = z
  .object({
    building_id: z.number().int().positive().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    category: expenseCategorySchema.optional(),
    amount: z.number().finite().positive().optional(),
    expense_date: dateOnlySchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const listExpensesController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const expenses = await listExpenses(user, req.query);
  res.json(expenses);
});

export const createExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const body = req.body;
  const expense = await createExpenseForUser(user, {
    building_id: body.building_id,
    title: body.title,
    category: body.category,
    amount: body.amount,
    expense_date: parseDateOnly(body.expense_date),
    description: body.description ?? null,
  });
  res.status(201).json(expense);
});

export const updateExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const body = req.body;
  const expense = await updateExpenseForUser(user, id, {
    building_id: body.building_id,
    title: body.title,
    category: body.category,
    amount: body.amount,
    expense_date: body.expense_date !== undefined ? parseDateOnly(body.expense_date) : undefined,
    description: body.description,
  });
  res.json(expense);
});

export const deleteExpenseController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  await deleteExpenseForUser(user, id);
  res.status(204).send();
});
