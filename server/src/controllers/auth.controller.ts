import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { getCurrentUser, login, register } from '../services/auth.service.js';
import { HttpError } from '../utils/httpError.js';

const phoneRegex = /^0[35789]\d{8}$/;
const usernameRegex = /^[a-zA-Z0-9._]+$/;

export const registerSchema = z.object({
  full_name: z
    .string({
      required_error: 'Vui lòng nhập họ và tên.',
      invalid_type_error: 'Họ và tên không hợp lệ.',
    })
    .trim()
    .min(2, 'Họ và tên phải từ 2 đến 100 ký tự.')
    .max(100, 'Họ và tên phải từ 2 đến 100 ký tự.'),
  username: z
    .string({
      required_error: 'Vui lòng nhập tên đăng nhập.',
      invalid_type_error: 'Tên đăng nhập không hợp lệ.',
    })
    .min(4, 'Tên đăng nhập phải từ 4 đến 30 ký tự.')
    .max(30, 'Tên đăng nhập phải từ 4 đến 30 ký tự.')
    .regex(
      usernameRegex,
      'Tên đăng nhập chỉ gồm chữ, số, dấu chấm hoặc dấu gạch dưới, không chứa khoảng trắng.',
    ),
  email: z
    .string({
      required_error: 'Vui lòng nhập email.',
      invalid_type_error: 'Email không hợp lệ.',
    })
    .trim()
    .min(1, 'Vui lòng nhập email.')
    .max(150, 'Email tối đa 150 ký tự.')
    .email('Email không đúng định dạng.')
    .transform((value) => value.toLowerCase()),
  phone: z
    .string({
      required_error: 'Vui lòng nhập số điện thoại.',
      invalid_type_error: 'Số điện thoại không hợp lệ.',
    })
    .trim()
    .regex(
      phoneRegex,
      'Số điện thoại không hợp lệ (gồm 10 số, bắt đầu bằng 03, 05, 07, 08 hoặc 09).',
    ),
  password: z
    .string({
      required_error: 'Vui lòng nhập mật khẩu.',
      invalid_type_error: 'Mật khẩu không hợp lệ.',
    })
    .min(8, 'Mật khẩu phải có tối thiểu 8 ký tự.')
    .max(128, 'Mật khẩu tối đa 128 ký tự.')
    .superRefine((value, ctx) => {
      if (/\s/.test(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Mật khẩu không được chứa khoảng trắng.',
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
      if (!/[^A-Za-z0-9]/.test(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Mật khẩu phải có ít nhất 1 ký tự đặc biệt.',
        });
      }
    }),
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
      throw new HttpError(401, 'Yêu cầu đăng nhập.');
    }
    const user = await getCurrentUser(req.user.id);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}
