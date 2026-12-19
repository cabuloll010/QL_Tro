import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createContractForUser,
  endContractForUser,
  listContracts,
  renewContractForUser,
} from '../services/contract.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';
import { dateOnlySchema, parseDateOnly } from '../utils/validation.js';

const contractStatusSchema = z.enum(['ACTIVE', 'EXPIRING', 'ENDED']);

export const listContractsQuerySchema = z.object({
  status: contractStatusSchema.optional(),
  room_id: z.coerce.number().int().positive().optional(),
});

export const createContractSchema = z
  .object({
    room_id: z.number().int().positive(),
    tenant_id: z.number().int().positive(),
    start_date: dateOnlySchema,
    end_date: dateOnlySchema,
    deposit: z.number().min(0).optional(),
    monthly_rent: z.number().min(0),
  })
  .refine((data) => data.end_date > data.start_date, {
    path: ['end_date'],
    message: 'end_date must be after start_date',
  });

export const renewContractSchema = z.object({
  end_date: dateOnlySchema,
});

export const listContractsController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const contracts = await listContracts(user, req.query);
  res.json(contracts);
});

export const createContractController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const body = req.body;
  const contract = await createContractForUser(user, {
    room_id: body.room_id,
    tenant_id: body.tenant_id,
    start_date: parseDateOnly(body.start_date),
    end_date: parseDateOnly(body.end_date),
    deposit: body.deposit,
    monthly_rent: body.monthly_rent,
  });
  res.status(201).json(contract);
});

export const renewContractController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const contract = await renewContractForUser(user, id, parseDateOnly(req.body.end_date));
  res.json(contract);
});

export const endContractController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const contract = await endContractForUser(user, id);
  res.json(contract);
});
