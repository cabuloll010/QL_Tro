import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createServiceForUser,
  deleteServiceForUser,
  listServices,
  updateServiceForUser,
} from '../services/service.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';

export const listServicesQuerySchema = z.object({
  building_id: z.coerce.number().int().positive().optional(),
});

export const createServiceSchema = z.object({
  building_id: z.number().int().positive(),
  name: z.string().trim().min(1).max(150),
  unit: z.string().trim().min(1).max(50),
  unit_price: z.number().min(0),
  is_mandatory: z.boolean().optional(),
});

export const updateServiceSchema = z
  .object({
    building_id: z.number().int().positive().optional(),
    name: z.string().trim().min(1).max(150).optional(),
    unit: z.string().trim().min(1).max(50).optional(),
    unit_price: z.number().min(0).optional(),
    is_mandatory: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const listServicesController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const { building_id } = req.query as { building_id?: number };
  const services = await listServices(user, building_id);
  res.json(services);
});

export const createServiceController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const service = await createServiceForUser(user, req.body);
  res.status(201).json(service);
});

export const updateServiceController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const service = await updateServiceForUser(user, id, req.body);
  res.json(service);
});

export const deleteServiceController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  await deleteServiceForUser(user, id);
  res.status(204).send();
});
