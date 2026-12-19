import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createAssetForUser,
  deleteAssetForUser,
  listAssetsForUser,
  updateAssetForUser,
} from '../services/asset.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';

const assetCategorySchema = z.enum(['TV', 'AIR_CONDITIONER', 'FRIDGE', 'FURNITURE', 'OTHER']);
const assetConditionSchema = z.enum(['GOOD', 'FAIR', 'DAMAGED']);

export const createAssetSchema = z.object({
  name: z.string().trim().min(1).max(150),
  category: assetCategorySchema.default('OTHER'),
  quantity: z.number().int().min(1).default(1),
  condition: assetConditionSchema.default('GOOD'),
  note: z.string().trim().max(500).nullable().optional(),
});

export const updateAssetSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    category: assetCategorySchema.optional(),
    quantity: z.number().int().min(1).optional(),
    condition: assetConditionSchema.optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const listRoomAssetsController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const roomId = parseIdParam(req);
  const assets = await listAssetsForUser(user, roomId);
  res.json(assets);
});

export const createRoomAssetController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const roomId = parseIdParam(req);
  const asset = await createAssetForUser(user, roomId, req.body);
  res.status(201).json(asset);
});

export const updateRoomAssetController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const roomId = parseIdParam(req);
  const assetId = parseIdParam(req, 'assetId');
  const asset = await updateAssetForUser(user, roomId, assetId, req.body);
  res.json(asset);
});

export const deleteRoomAssetController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const roomId = parseIdParam(req);
  const assetId = parseIdParam(req, 'assetId');
  await deleteAssetForUser(user, roomId, assetId);
  res.status(204).send();
});
