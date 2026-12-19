import type { Request, Response } from 'express';
import { z } from 'zod';
import { askAssistant, getDashboardSummary } from '../services/dashboard.service.js';
import { asyncHandler, getAuthUser } from '../utils/request.js';

export const assistantSchema = z.object({
  question: z.string().trim().min(1).max(2000),
});

export const getDashboardSummaryController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const summary = await getDashboardSummary(user);
  res.json(summary);
});

export const askAssistantController = asyncHandler(async (req: Request, res: Response) => {
  const user = getAuthUser(req);
  const result = await askAssistant(user, req.body.question);
  res.json(result);
});
