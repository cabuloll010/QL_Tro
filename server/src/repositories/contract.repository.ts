import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export type ContractStatus = 'ACTIVE' | 'EXPIRING' | 'ENDED';

export interface ContractRecord {
  id: number;
  room_id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  tenant_id: number;
  tenant_name: string;
  tenant_username: string;
  start_date: Date;
  end_date: Date;
  deposit: number;
  monthly_rent: number;
  status: ContractStatus;
  created_at: Date;
}

export interface ContractFilters {
  status?: ContractStatus;
  room_id?: number;
}

export interface CreateContractInput {
  room_id: number;
  tenant_id: number;
  start_date: Date;
  end_date: Date;
  deposit: number;
  monthly_rent: number;
}

export interface ContractWithOwner {
  id: number;
  room_id: number;
  tenant_id: number;
  start_date: Date;
  end_date: Date;
  status: ContractStatus;
  owner_id: number;
}

const contractSelect = `
  SELECT c.id, c.room_id, r.room_code, r.building_id, b.name AS building_name,
         c.tenant_id, u.full_name AS tenant_name, u.username AS tenant_username,
         c.start_date, c.end_date, c.deposit, c.monthly_rent, c.status, c.created_at
  FROM dbo.Contracts c
  JOIN dbo.Rooms r ON r.id = c.room_id
  JOIN dbo.Buildings b ON b.id = r.building_id
  JOIN dbo.Users u ON u.id = c.tenant_id
`;

export async function findContractsForUser(
  userId: number,
  role: Role,
  filters: ContractFilters,
): Promise<ContractRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  const conditions: string[] = [];
  if (role === 'TENANT') {
    conditions.push('c.tenant_id = @userId');
  } else if (role === 'LANDLORD') {
    conditions.push('b.owner_id = @userId');
  }
  if (filters.status !== undefined) {
    request.input('status', sql.NVarChar(20), filters.status);
    conditions.push('c.status = @status');
  }
  if (filters.room_id !== undefined) {
    request.input('roomId', sql.Int, filters.room_id);
    conditions.push('c.room_id = @roomId');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(`${contractSelect} ${where} ORDER BY c.created_at DESC, c.id DESC`);
  return result.recordset;
}

export async function findContractById(
  id: number,
  transaction?: sql.Transaction,
): Promise<ContractRecord | null> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  const result = await request.query(`${contractSelect} WHERE c.id = @id`);
  return result.recordset[0] ?? null;
}

export async function findContractWithOwner(
  id: number,
  transaction?: sql.Transaction,
): Promise<ContractWithOwner | null> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  const result = await request.query(`
    SELECT c.id, c.room_id, c.tenant_id, c.start_date, c.end_date, c.status, b.owner_id
    FROM dbo.Contracts c WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE c.id = @id
  `);
  return result.recordset[0] ?? null;
}

export async function createContract(
  input: CreateContractInput,
  transaction?: sql.Transaction,
): Promise<number> {
  const request = await createRequest(transaction);
  request.input('room_id', sql.Int, input.room_id);
  request.input('tenant_id', sql.Int, input.tenant_id);
  request.input('start_date', sql.Date, input.start_date);
  request.input('end_date', sql.Date, input.end_date);
  request.input('deposit', sql.Decimal(12, 2), input.deposit);
  request.input('monthly_rent', sql.Decimal(12, 2), input.monthly_rent);
  const result = await request.query(`
    INSERT INTO dbo.Contracts (room_id, tenant_id, start_date, end_date, deposit, monthly_rent, status)
    OUTPUT INSERTED.id
    VALUES (@room_id, @tenant_id, @start_date, @end_date, @deposit, @monthly_rent, N'ACTIVE')
  `);
  return result.recordset[0].id;
}

export async function updateContractEndDate(
  id: number,
  endDate: Date,
  status: ContractStatus,
  transaction?: sql.Transaction,
): Promise<void> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  request.input('end_date', sql.Date, endDate);
  request.input('status', sql.NVarChar(20), status);
  await request.query('UPDATE dbo.Contracts SET end_date = @end_date, status = @status WHERE id = @id');
}

export async function endContract(id: number, transaction?: sql.Transaction): Promise<void> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  await request.query(`UPDATE dbo.Contracts SET status = N'ENDED' WHERE id = @id`);
}

export async function findActiveContractForRoom(
  roomId: number,
  tenantId?: number,
  transaction?: sql.Transaction,
): Promise<{ id: number; tenant_id: number } | null> {
  const request = await createRequest(transaction);
  request.input('roomId', sql.Int, roomId);
  let tenantCondition = '';
  if (tenantId !== undefined) {
    request.input('tenantId', sql.Int, tenantId);
    tenantCondition = 'AND tenant_id = @tenantId';
  }
  const result = await request.query(`
    SELECT TOP 1 id, tenant_id
    FROM dbo.Contracts
    WHERE room_id = @roomId AND status IN (N'ACTIVE', N'EXPIRING') ${tenantCondition}
    ORDER BY id DESC
  `);
  return result.recordset[0] ?? null;
}

export async function hasActiveContractInBuilding(tenantId: number, buildingId: number): Promise<boolean> {
  const request = await createRequest();
  request.input('tenantId', sql.Int, tenantId);
  request.input('buildingId', sql.Int, buildingId);
  const result = await request.query(`
    SELECT TOP 1 c.id
    FROM dbo.Contracts c
    JOIN dbo.Rooms r ON r.id = c.room_id
    WHERE c.tenant_id = @tenantId AND r.building_id = @buildingId
      AND c.status IN (N'ACTIVE', N'EXPIRING')
  `);
  return Boolean(result.recordset[0]);
}

export async function hasTenantContractInOwnerBuildings(tenantId: number, ownerId: number): Promise<boolean> {
  const request = await createRequest();
  request.input('tenantId', sql.Int, tenantId);
  request.input('ownerId', sql.Int, ownerId);
  const result = await request.query(`
    SELECT TOP 1 c.id
    FROM dbo.Contracts c
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE c.tenant_id = @tenantId AND b.owner_id = @ownerId
      AND c.status IN (N'ACTIVE', N'EXPIRING')
  `);
  return Boolean(result.recordset[0]);
}
