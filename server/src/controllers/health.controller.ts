import type { NextFunction, Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service.js';

export async function getHealth(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await getHealthStatus();
    if (result.database !== 'connected') {
      res.status(503).json({ error: 'Database unavailable' });
      return;
    }
    res.json(result);
  } catch (error) {
    next(error);
  }
}
