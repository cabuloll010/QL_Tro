import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AuthUser, Role } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new HttpError(401, 'Authentication required'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next(new HttpError(401, 'Authentication required'));
    return;
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (
      typeof payload === 'string' ||
      typeof payload.id !== 'number' ||
      typeof payload.username !== 'string' ||
      (payload.role !== 'ADMIN' && payload.role !== 'LANDLORD' && payload.role !== 'TENANT')
    ) {
      next(new HttpError(401, 'Invalid token'));
      return;
    }

    const user: AuthUser = {
      id: payload.id,
      username: payload.username,
      role: payload.role as Role,
    };
    req.user = user;
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new HttpError(401, 'Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new HttpError(403, 'Forbidden'));
      return;
    }
    next();
  };
}
