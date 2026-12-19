import { createRequest, sql } from '../config/db.js';

export interface PasswordResetTokenRecord {
  id: number;
  user_id: number;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

export interface CreateResetTokenInput {
  user_id: number;
  token_hash: string;
  expires_at: Date;
}

export async function invalidateResetTokensForUser(
  userId: number,
  transaction?: sql.Transaction,
): Promise<void> {
  const request = await createRequest(transaction);
  request.input('userId', sql.Int, userId);
  await request.query(`
    UPDATE dbo.PasswordResetTokens
    SET used_at = SYSDATETIME()
    WHERE user_id = @userId AND used_at IS NULL
  `);
}

export async function createResetToken(
  input: CreateResetTokenInput,
  transaction?: sql.Transaction,
): Promise<number> {
  const request = await createRequest(transaction);
  request.input('user_id', sql.Int, input.user_id);
  request.input('token_hash', sql.NVarChar(64), input.token_hash);
  request.input('expires_at', sql.DateTime2, input.expires_at);
  const result = await request.query(`
    INSERT INTO dbo.PasswordResetTokens (user_id, token_hash, expires_at)
    OUTPUT INSERTED.id
    VALUES (@user_id, @token_hash, @expires_at)
  `);
  return result.recordset[0].id;
}

export async function findLatestUnusedResetToken(
  userId: number,
  transaction?: sql.Transaction,
): Promise<PasswordResetTokenRecord | null> {
  const request = await createRequest(transaction);
  request.input('userId', sql.Int, userId);
  const result = await request.query(`
    SELECT TOP 1 id, user_id, token_hash, expires_at, used_at, created_at
    FROM dbo.PasswordResetTokens WITH (UPDLOCK, HOLDLOCK)
    WHERE user_id = @userId AND used_at IS NULL
    ORDER BY created_at DESC, id DESC
  `);
  return result.recordset[0] ?? null;
}

export async function markResetTokenUsed(
  id: number,
  transaction?: sql.Transaction,
): Promise<void> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  await request.query('UPDATE dbo.PasswordResetTokens SET used_at = SYSDATETIME() WHERE id = @id');
}
