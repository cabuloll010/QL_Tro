import type { Request, Response } from 'express';
import { z } from 'zod';
import { createUtilityForUser, listUtilities } from '../services/utility.service.js';
import { asyncHandler, getAuthUser } from '../utils/request.js';
import { billingMonthSchema } from '../utils/validation.js';

export const listUtilitiesQuerySchema = z.object({
  month: billingMonthSchema.optional(),
  building_id: z.coerce.number().int().positive().optional(),
});

export const createUtilitySchema = z
  .object({
    room_id: z.number().int().positive(),
    billing_month: billingMonthSchema,
    electric_old: z.number().finite().min(0),
    electric_new: z.number().finite().min(0),
    water_old: z.number().finite().min(0),
    water_new: z.number().finite().min(0),
  })
  .superRefine((data, ctx) => {
    if (data.electric_new < data.electric_old) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['electric_new'],
        message: 'electric_new must be greater than or equal to electric_old',
      });
    }
    if (data.water_new < data.water_old) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['water_new'],
        message: 'water_new must be greater than or equal to water_old',
      });
    }
  });

export const listUtilitiesController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const utilities = await listUtilities(user, req.query);
  res.json(utilities);
});

export const createUtilityController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const utility = await createUtilityForUser(user, req.body);
  res.status(201).json(utility);
});
