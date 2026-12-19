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

export const emailSchema = z
  .string({
    required_error: 'Vui lòng nhập email.',
    invalid_type_error: 'Email không hợp lệ.',
  })
  .trim()
  .min(1, 'Vui lòng nhập email.')
  .max(150, 'Email tối đa 150 ký tự.')
  .email('Email không đúng định dạng.')
  .transform((value) => value.toLowerCase());

export const strongPasswordSchema = z
  .string({
    required_error: 'Vui lòng nhập mật khẩu.',
    invalid_type_error: 'Mật khẩu không hợp lệ.',
  })
  .superRefine((value, ctx) => {
    if (value.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu phải có tối thiểu 8 ký tự.',
      });
    }
    if (value.length > 128) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu tối đa 128 ký tự.',
      });
    }
    if (!/[A-Z]/.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu phải có ít nhất 1 chữ hoa.',
      });
    }
    if (!/[a-z]/.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu phải có ít nhất 1 chữ thường.',
      });
    }
    if (!/\d/.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu phải có ít nhất 1 chữ số.',
      });
    }
    if (!/[^A-Za-z0-9\s]/.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu phải có ít nhất 1 ký tự đặc biệt.',
      });
    }
    if (/\s/.test(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mật khẩu không được chứa khoảng trắng.',
      });
    }
  });
