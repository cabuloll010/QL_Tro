import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import {
  createUser,
  findUserById,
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
  phone?: string;
  email?: string;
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
  const existing = await findUserByUsername(input.username);
  if (existing) {
    throw new HttpError(409, 'Username already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    const user = await createUser({
      username: input.username,
      password_hash: passwordHash,
      full_name: input.full_name,
      phone: input.phone ?? null,
      email: input.email ?? null,
      cccd: input.cccd ?? null,
      role: 'TENANT',
    });
    return toPublicUser(user);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HttpError(409, 'Username already exists');
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await findUserByUsername(input.username);
  if (!user) {
    throw new HttpError(401, 'Invalid username or password');
  }

  const passwordMatches = await bcrypt.compare(input.password, user.password_hash);
  if (!passwordMatches) {
    throw new HttpError(401, 'Invalid username or password');
  }

  if (!user.is_active) {
    throw new HttpError(403, 'Account is locked');
  }

  return {
    token: signToken(user),
    user: toPublicUser(user),
  };
}

export async function getCurrentUser(userId: number): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user) {
    throw new HttpError(401, 'Invalid token');
  }
  if (!user.is_active) {
    throw new HttpError(403, 'Account is locked');
  }
  return toPublicUser(user);
}
