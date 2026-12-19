import { getPool } from '../config/db.js';

export async function checkConnection(): Promise<boolean> {
  const pool = await getPool();
  const result = await pool.request().query('SELECT 1 AS ok');
  return result.recordset[0]?.ok === 1;
}
