import bcrypt from 'bcrypt';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import {
  createResetToken,
  findLatestUnusedResetToken,
  invalidateResetTokensForUser,
  markResetTokenUsed,
} from '../repositories/passwordReset.repository.js';
import {
  createUser,
  findUserByEmail,
  findUserById,
  findUserByPhone,
  findUserByUsername,
  toPublicUser,
  updateUserPasswordHash,
  type UserRecord,
} from '../repositories/user.repository.js';
import type { PublicUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';

const BCRYPT_COST = 10;
const RESET_CODE_TTL_MINUTES = 15;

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

export interface ForgotPasswordInput {
  email: string;
}

export interface ForgotPasswordResult {
  message: string;
  expires_in_minutes: number;
  dev_reset_code?: string;
}

export interface ResetPasswordInput {
  email: string;
  code: string;
  new_password: string;
}

export interface ResetPasswordResult {
  message: string;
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

function hashResetCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

function isDevEnvironment(): boolean {
  return process.env.NODE_ENV !== 'production';
}

function resetCodeError(message: string): HttpError {
  return new HttpError(400, message, [{ field: 'code', message }]);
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

export async function forgotPassword(input: ForgotPasswordInput): Promise<ForgotPasswordResult> {
  const email = input.email.trim().toLowerCase();
  const message = `Nếu email đã được đăng ký, mã khôi phục đã được tạo và có hiệu lực trong ${RESET_CODE_TTL_MINUTES} phút.`;
  const user = await findUserByEmail(email);
  if (!user || !user.is_active) {
    return { message, expires_in_minutes: RESET_CODE_TTL_MINUTES };
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const tokenHash = hashResetCode(code);
  const expiresAt = new Date(Date.now() + RESET_CODE_TTL_MINUTES * 60 * 1000);

  await runInTransaction(async (transaction) => {
    await invalidateResetTokensForUser(user.id, transaction);
    await createResetToken(
      {
        user_id: user.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
      },
      transaction,
    );
  });

  const result: ForgotPasswordResult = {
    message,
    expires_in_minutes: RESET_CODE_TTL_MINUTES,
  };
  if (isDevEnvironment()) {
    result.dev_reset_code = code;
    console.log(`[DEV] Password reset code for ${user.email}: ${code}`);
  }
  return result;
}

export async function resetPassword(input: ResetPasswordInput): Promise<ResetPasswordResult> {
  const email = input.email.trim().toLowerCase();
  const user = await findUserByEmail(email);
  if (!user || !user.is_active) {
    throw resetCodeError('Mã khôi phục không đúng hoặc đã hết hạn.');
  }

  return runInTransaction(async (transaction) => {
    const token = await findLatestUnusedResetToken(user.id, transaction);
    if (!token) {
      throw resetCodeError('Mã khôi phục không hợp lệ hoặc đã được sử dụng.');
    }
    if (new Date(token.expires_at).getTime() <= Date.now()) {
      throw resetCodeError('Mã khôi phục đã hết hạn. Vui lòng yêu cầu mã mới.');
    }

    const providedHash = hashResetCode(input.code.trim());
    const expectedHash = token.token_hash;
    const matches =
      providedHash.length === expectedHash.length &&
      timingSafeEqual(Buffer.from(providedHash, 'utf8'), Buffer.from(expectedHash, 'utf8'));
    if (!matches) {
      throw resetCodeError('Mã khôi phục không đúng.');
    }

    const passwordHash = await bcrypt.hash(input.new_password, BCRYPT_COST);
    await updateUserPasswordHash(user.id, passwordHash, transaction);
    await markResetTokenUsed(token.id, transaction);
    await invalidateResetTokensForUser(user.id, transaction);

    return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.' };
  });
}
