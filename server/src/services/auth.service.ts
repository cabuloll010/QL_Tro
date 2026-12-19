import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import {
  createUser,
  findUserByEmail,
  findUserById,
  findUserByPhone,
  findUserByUsername,
  toPublicUser,
  type UserRecord,
} from '../repositories/user.repository.js';
import type { PublicUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';

const BCRYPT_COST = 10;

export interface RegisterInput {
  username: string;
  password: string;
  full_name: string;
  phone: string;
  email: string;
  cccd?: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const number = (error as { number?: unknown }).number;
  return number === 2627 || number === 2601;
}

function signToken(user: UserRecord): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign({ id: user.id, username: user.username, role: user.role }, env.jwtSecret, options);
}

export async function register(input: RegisterInput): Promise<PublicUser> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedPhone = input.phone.trim();

  const [existingUsername, existingEmail, existingPhone] = await Promise.all([
    findUserByUsername(input.username),
    findUserByEmail(normalizedEmail),
    findUserByPhone(normalizedPhone),
  ]);

  const conflicts: { field: string; message: string }[] = [];
  if (existingUsername) {
    conflicts.push({ field: 'username', message: 'Tên đăng nhập đã được sử dụng.' });
  }
  if (existingEmail) {
    conflicts.push({ field: 'email', message: 'Email đã được sử dụng.' });
  }
  if (existingPhone) {
    conflicts.push({ field: 'phone', message: 'Số điện thoại đã được sử dụng.' });
  }
  if (conflicts.length > 0) {
    throw new HttpError(409, conflicts[0]?.message ?? 'Thông tin đăng ký đã tồn tại.', conflicts);
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    const user = await createUser({
      username: input.username,
      password_hash: passwordHash,
      full_name: input.full_name.trim(),
      phone: normalizedPhone,
      email: normalizedEmail,
      cccd: input.cccd ?? null,
      role: 'TENANT',
    });
    return toPublicUser(user);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const detail = [{ field: 'username', message: 'Tên đăng nhập đã được sử dụng.' }];
      throw new HttpError(409, detail[0]?.message ?? 'Tên đăng nhập đã được sử dụng.', detail);
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await findUserByUsername(input.username);
  if (!user) {
    throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu không đúng.');
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password_hash);
  if (!passwordMatches) {
    throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu không đúng.');
  }

  if (!user.is_active) {
    throw new HttpError(403, 'Tài khoản đã bị khóa.');
  }

  return {
    token: signToken(user),
    user: toPublicUser(user),
  };
}

export async function getCurrentUser(userId: number): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user) {
    throw new HttpError(401, 'Phiên đăng nhập không hợp lệ.');
  }
  if (!user.is_active) {
    throw new HttpError(403, 'Tài khoản đã bị khóa.');
  }
  return toPublicUser(user);
}
