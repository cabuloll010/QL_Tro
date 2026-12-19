import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createBuildingForUser,
  deleteBuildingForUser,
  listBuildings,
  updateBuildingForUser,
} from '../services/building.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';

export const createBuildingSchema = z.object({
  name: z.string().trim().min(1).max(150),
  address: z.string().trim().min(1).max(300),
  total_floors: z.number().int().min(1).optional(),
  owner_id: z.number().int().positive().optional(),
});

export const updateBuildingSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    address: z.string().trim().min(1).max(300).optional(),
    total_floors: z.number().int().min(1).optional(),
    owner_id: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const listBuildingsController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const buildings = await listBuildings(user);
  res.json(buildings);
});

export const createBuildingController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const building = await createBuildingForUser(user, req.body);
  res.status(201).json(building);
});

export const updateBuildingController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const building = await updateBuildingForUser(user, id, req.body);
  res.json(building);
});

export const deleteBuildingController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  await deleteBuildingForUser(user, id);
  res.status(204).send();
});
