import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createRoomForUser,
  deleteRoomForUser,
  listAvailableRooms,
  listRooms,
  updateRoomForUser,
} from '../services/room.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';

const roomStatusSchema = z.enum(['AVAILABLE', 'OCCUPIED', 'MAINTENANCE']);

export const listRoomsQuerySchema = z.object({
  building_id: z.coerce.number().int().positive().optional(),
  floor: z.coerce.number().int().optional(),
  status: roomStatusSchema.optional(),
  search: z.string().trim().max(100).optional(),
});

export const createRoomSchema = z.object({
  building_id: z.number().int().positive(),
  floor: z.number().int().min(1),
  room_code: z.string().trim().min(1).max(20),
  price: z.number().min(0),
  area: z.number().min(0).nullable().optional(),
  max_occupants: z.number().int().min(1).optional(),
  status: roomStatusSchema.optional(),
  description: z.string().trim().max(500).nullable().optional(),
});

export const updateRoomSchema = z
  .object({
    building_id: z.number().int().positive().optional(),
    floor: z.number().int().min(1).optional(),
    room_code: z.string().trim().min(1).max(20).optional(),
    price: z.number().min(0).optional(),
    area: z.number().min(0).nullable().optional(),
    max_occupants: z.number().int().min(1).optional(),
    status: roomStatusSchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const listRoomsController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const rooms = await listRooms(user, req.query);
  res.json(rooms);
});

export const listAvailableRoomsController = asyncHandler(async (_req: Request, res: Response) => {
  const rooms = await listAvailableRooms();
  res.json(rooms);
});

export const createRoomController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const room = await createRoomForUser(user, req.body);
  res.status(201).json(room);
});

export const updateRoomController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const room = await updateRoomForUser(user, id, req.body);
  res.json(room);
});

export const deleteRoomController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  await deleteRoomForUser(user, id);
  res.status(204).send();
});
