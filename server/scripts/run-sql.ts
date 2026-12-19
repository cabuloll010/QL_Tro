import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(serverDir, '.env') });

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('Usage: tsx scripts/run-sql.ts <sql-file>');
  process.exit(1);
}

const sqlPath = path.resolve(serverDir, fileArg);
const script = await fs.readFile(sqlPath, 'utf8');
const batches = script
  .split(/^\s*GO\s*$/im)
  .map((batch) => batch.trim())
  .filter((batch) => batch.length > 0);

const isInit = path.basename(sqlPath) === 'init.sql';
const config: sql.config = {
  server: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 1433),
  database: isInit ? 'master' : process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: true,
    trustServerCertificate: true,
  },
};

const pool = await sql.connect(config);
try {
  for (const batch of batches) {
    await pool.request().batch(batch);
  }
  console.log(`Executed ${batches.length} batches from ${path.basename(sqlPath)}`);
} finally {
  await pool.close();
}
