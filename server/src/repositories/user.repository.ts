import { createRequest, getPool, sql } from '../config/db.js';
import type { PublicUser, Role } from '../types/auth.js';
import { toLikePattern } from '../utils/sql.js';

export interface UserRecord extends PublicUser {
  password_hash: string;
}

export interface CreateUserInput {
  username: string;
  password_hash: string;
  full_name: string;
  phone?: string | null;
  email?: string | null;
  cccd?: string | null;
  role: Role;
}

const userColumns = `
  id, username, password_hash, full_name, phone, email, cccd, role, is_active, created_at
`;

export async function findUserByUsername(username: string): Promise<UserRecord | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input('username', sql.NVarChar(100), username)
    .query(`SELECT ${userColumns} FROM dbo.Users WHERE username = @username`);
  return result.recordset[0] ?? null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input('email', sql.NVarChar(150), email)
    .query(`SELECT ${userColumns} FROM dbo.Users WHERE LOWER(email) = LOWER(@email)`);
  return result.recordset[0] ?? null;
}

export async function findUserByPhone(phone: string): Promise<UserRecord | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input('phone', sql.NVarChar(30), phone)
    .query(`SELECT ${userColumns} FROM dbo.Users WHERE phone = @phone`);
  return result.recordset[0] ?? null;
}

export async function findUserById(id: number): Promise<UserRecord | null> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input('id', sql.Int, id)
    .query(`SELECT ${userColumns} FROM dbo.Users WHERE id = @id`);
  return result.recordset[0] ?? null;
}

export async function createUser(input: CreateUserInput): Promise<UserRecord> {
  const pool = await getPool();
  const result = await pool
    .request()
    .input('username', sql.NVarChar(100), input.username)
    .input('password_hash', sql.NVarChar(255), input.password_hash)
    .input('full_name', sql.NVarChar(150), input.full_name)
    .input('phone', sql.NVarChar(30), input.phone ?? null)
    .input('email', sql.NVarChar(150), input.email ?? null)
    .input('cccd', sql.NVarChar(30), input.cccd ?? null)
    .input('role', sql.NVarChar(20), input.role)
    .query(`
      INSERT INTO dbo.Users (username, password_hash, full_name, phone, email, cccd, role)
      OUTPUT INSERTED.id, INSERTED.username, INSERTED.password_hash, INSERTED.full_name,
               INSERTED.phone, INSERTED.email, INSERTED.cccd, INSERTED.role,
               INSERTED.is_active, INSERTED.created_at
      VALUES (@username, @password_hash, @full_name, @phone, @email, @cccd, @role)
    `);
  return result.recordset[0];
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { password_hash: _passwordHash, ...publicUser } = user;
  return publicUser;
}

export async function updateUserPasswordHash(
  id: number,
  passwordHash: string,
  transaction?: sql.Transaction,
): Promise<void> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  request.input('password_hash', sql.NVarChar(255), passwordHash);
  await request.query('UPDATE dbo.Users SET password_hash = @password_hash WHERE id = @id');
}

export interface TenantSummaryRecord {
  id: number;
  username: string;
  full_name: string;
  phone: string | null;
  email: string | null;
}

export async function findTenants(search?: string): Promise<TenantSummaryRecord[]> {
  const pool = await getPool();
  const request = pool.request();
  const conditions = [`role = N'TENANT'`, 'is_active = 1'];
  if (search) {
    request.input('search', sql.NVarChar(200), toLikePattern(search));
    conditions.push(`(
      username LIKE @search ESCAPE '\\'
      OR full_name LIKE @search ESCAPE '\\'
      OR phone LIKE @search ESCAPE '\\'
      OR email LIKE @search ESCAPE '\\'
    )`);
  }
  const result = await request.query(`
    SELECT id, username, full_name, phone, email
    FROM dbo.Users
    WHERE ${conditions.join(' AND ')}
    ORDER BY full_name, id
  `);
  return result.recordset;
}
