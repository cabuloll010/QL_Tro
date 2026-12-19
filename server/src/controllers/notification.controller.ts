import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createNotificationForUser,
  listNotifications,
  markNotificationReadForUser,
} from '../services/notification.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';

export const createNotificationSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().max(1000).nullable().optional(),
  user_id: z.number().int().positive().nullable().optional(),
  building_id: z.number().int().positive().nullable().optional(),
});

export const listNotificationsController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const notifications = await listNotifications(user);
  res.json(notifications);
});

export const createNotificationController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const notification = await createNotificationForUser(user, req.body);
  res.status(201).json(notification);
});

export const markNotificationReadController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const notification = await markNotificationReadForUser(user, id);
  res.json(notification);
});
