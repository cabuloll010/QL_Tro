import { z } from 'zod';

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected date in YYYY-MM-DD format')
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    if (Number.isNaN(time)) {
      return false;
    }
    return new Date(time).toISOString().slice(0, 10) === value;
  }, 'Invalid calendar date');

export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}
