import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  forgotPassword,
  getCurrentUser,
  login,
  register,
  resetPassword,
} from '../services/auth.service.js';
import { HttpError } from '../utils/httpError.js';
import { emailSchema, strongPasswordSchema } from '../utils/validation.js';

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
  email: emailSchema,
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
  password: strongPasswordSchema,
  cccd: z.string().trim().max(30).optional(),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
  code: z
    .string({
      required_error: 'Vui lòng nhập mã khôi phục.',
      invalid_type_error: 'Mã khôi phục không hợp lệ.',
    })
    .trim()
    .regex(/^\d{6}$/, 'Mã khôi phục phải gồm 6 chữ số.'),
  new_password: strongPasswordSchema,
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

export async function forgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await forgotPassword(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function resetPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await resetPassword(req.body);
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
