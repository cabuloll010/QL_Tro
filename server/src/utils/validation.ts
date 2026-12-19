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

export const billingMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected month in YYYY-MM format')
  .refine((value) => Number(value.slice(0, 4)) >= 1900, 'Invalid year');

export function previousBillingMonth(month: string): string {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  if (monthNumber === 1) {
    return `${String(year - 1).padStart(4, '0')}-12`;
  }
  return `${String(year).padStart(4, '0')}-${String(monthNumber - 1).padStart(2, '0')}`;
}

export function dueDateForBillingMonth(month: string): Date {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  if (monthNumber === 12) {
    return new Date(Date.UTC(year + 1, 0, 10));
  }
  return new Date(Date.UTC(year, monthNumber, 10));
}
