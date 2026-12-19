import type { Request, Response } from 'express';
import { z } from 'zod';
import { generateInvoices, listInvoices } from '../services/invoice.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';
import { billingMonthSchema } from '../utils/validation.js';
import { createPaymentForUser } from '../services/payment.service.js';

export const listInvoicesQuerySchema = z.object({
  month: billingMonthSchema.optional(),
  status: z.enum(['UNPAID', 'PARTIAL', 'PAID']).optional(),
});

export const generateInvoicesSchema = z.object({
  billing_month: billingMonthSchema,
  building_id: z.number().int().positive().optional(),
});

export const createPaymentSchema = z.object({
  amount: z.number().finite().positive(),
  method: z.enum(['CASH', 'BANK_TRANSFER']),
  note: z.string().trim().max(300).nullable().optional(),
});

export const listInvoicesController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const invoices = await listInvoices(user, req.query);
  res.json(invoices);
});

export const generateInvoicesController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const result = await generateInvoices(user, req.body);
  res.status(201).json(result);
});

export const createPaymentController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const invoiceId = parseIdParam(req);
  const result = await createPaymentForUser(user, invoiceId, req.body);
  res.status(201).json(result);
});
