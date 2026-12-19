import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  createIncidentForUser,
  listIncidents,
  updateIncidentStatusForUser,
} from '../services/incident.service.js';
import { asyncHandler, getAuthUser, parseIdParam } from '../utils/request.js';

const incidentStatusSchema = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']);
const incidentPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);

export const listIncidentsQuerySchema = z.object({
  status: incidentStatusSchema.optional(),
  room_id: z.coerce.number().int().positive().optional(),
});

export const createIncidentSchema = z.object({
  room_id: z.number().int().positive(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  priority: incidentPrioritySchema.optional(),
  tenant_id: z.number().int().positive().optional(),
});

export const updateIncidentStatusSchema = z.object({
  status: incidentStatusSchema,
});

export const listIncidentsController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const incidents = await listIncidents(user, req.query);
  res.json(incidents);
});

export const createIncidentController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const incident = await createIncidentForUser(user, req.body);
  res.status(201).json(incident);
});

export const updateIncidentStatusController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const id = parseIdParam(req);
  const incident = await updateIncidentStatusForUser(user, id, req.body.status);
  res.json(incident);
});
