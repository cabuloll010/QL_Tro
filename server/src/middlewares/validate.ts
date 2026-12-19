import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { HttpError } from '../utils/httpError.js';

function formatIssues(issues: { path: (string | number)[]; message: string }[]) {
  return issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(new HttpError(400, 'Dữ liệu gửi lên không hợp lệ.', formatIssues(result.error.issues)));
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(new HttpError(400, 'Dữ liệu gửi lên không hợp lệ.', formatIssues(result.error.issues)));
      return;
    }
    req.query = result.data;
    next();
  };
}
