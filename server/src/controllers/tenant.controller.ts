import type { Request, Response } from 'express';
import { z } from 'zod';
import { listTenants } from '../services/tenant.service.js';
import { asyncHandler } from '../utils/request.js';

export const listTenantsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

export const listTenantsController = asyncHandler(async (req: Request, res: Response) => {
  const { search } = req.query as { search?: string };
  const tenants = await listTenants(search);
  res.json(tenants);
});
