import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/httpError.js';

function sqlErrorNumber(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null) {
    return undefined;
  }
  const number = (err as { number?: unknown }).number;
  return typeof number === 'number' ? number : undefined;
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Not found' });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json(err.details ? { error: err.message, details: err.details } : { error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ.', details });
    return;
  }

  const sqlNumber = sqlErrorNumber(err);
  if (sqlNumber === 2627 || sqlNumber === 2601) {
    res.status(409).json({ error: 'Duplicate record' });
    return;
  }
  if (sqlNumber === 547) {
    res.status(409).json({ error: 'Operation conflicts with existing related records' });
    return;
  }

  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
