import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { getCurrentUser, login, register } from '../services/auth.service.js';
import { HttpError } from '../utils/httpError.js';

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(100),
  password: z.string().min(6).max(128),
  full_name: z.string().trim().min(1).max(150),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(150).optional(),
  cccd: z.string().trim().max(30).optional(),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(128),
});

export async function registerController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await register(req.body);
    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

export async function loginController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await login(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function meController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new HttpError(401, 'Authentication required');
    }
    const user = await getCurrentUser(req.user.id);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}
