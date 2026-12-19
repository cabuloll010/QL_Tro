import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export interface ServiceRecord {
  id: number;
  building_id: number;
  building_name: string;
  name: string;
  unit: string;
  unit_price: number;
  is_mandatory: boolean;
}

export interface ServiceInput {
  building_id: number;
  name: string;
  unit: string;
  unit_price: number;
  is_mandatory: boolean;
}

export interface ServiceForBilling {
  id: number;
  building_id: number;
  name: string;
  unit: string;
  unit_price: number;
  is_mandatory: boolean;
}

export interface ServiceWithOwner extends ServiceRecord {
  owner_id: number;
}

const serviceSelect = `
  SELECT s.id, s.building_id, b.name AS building_name, s.name, s.unit, s.unit_price, s.is_mandatory
  FROM dbo.Services s
  JOIN dbo.Buildings b ON b.id = s.building_id
`;

export async function findServicesForUser(
  userId: number,
  role: Role,
  buildingId?: number,
): Promise<ServiceRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  const conditions: string[] = [];
  if (role === 'LANDLORD') {
    conditions.push('b.owner_id = @userId');
  } else if (role === 'TENANT') {
    conditions.push(`
      EXISTS (
        SELECT 1 FROM dbo.Contracts c
        JOIN dbo.Rooms r ON r.id = c.room_id
        WHERE r.building_id = b.id AND c.tenant_id = @userId
      )
    `);
  }
  if (buildingId !== undefined) {
    request.input('buildingId', sql.Int, buildingId);
    conditions.push('s.building_id = @buildingId');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(`${serviceSelect} ${where} ORDER BY b.name, s.name, s.id`);
  return result.recordset;
}

export async function findServicesForBilling(
  buildingId: number,
  transaction?: sql.Transaction,
): Promise<ServiceForBilling[]> {
  const request = await createRequest(transaction);
  request.input('buildingId', sql.Int, buildingId);
  const result = await request.query(`
    SELECT id, building_id, name, unit, unit_price, is_mandatory
    FROM dbo.Services
    WHERE building_id = @buildingId
    ORDER BY id
  `);
  return result.recordset;
}

export async function findServiceById(id: number): Promise<ServiceWithOwner | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`
    SELECT s.id, s.building_id, b.name AS building_name, b.owner_id, s.name, s.unit, s.unit_price, s.is_mandatory
    FROM dbo.Services s
    JOIN dbo.Buildings b ON b.id = s.building_id
    WHERE s.id = @id
  `);
  return result.recordset[0] ?? null;
}

export async function createService(input: ServiceInput): Promise<ServiceRecord> {
  const request = await createRequest();
  request.input('building_id', sql.Int, input.building_id);
  request.input('name', sql.NVarChar(150), input.name);
  request.input('unit', sql.NVarChar(50), input.unit);
  request.input('unit_price', sql.Decimal(12, 2), input.unit_price);
  request.input('is_mandatory', sql.Bit, input.is_mandatory);
  const result = await request.query(`
    INSERT INTO dbo.Services (building_id, name, unit, unit_price, is_mandatory)
    OUTPUT INSERTED.id
    VALUES (@building_id, @name, @unit, @unit_price, @is_mandatory)
  `);
  const created = await findServiceById(result.recordset[0].id);
  if (!created) {
    throw new Error('Created service could not be loaded');
  }
  const { owner_id: _ownerId, ...service } = created;
  return service;
}

export async function deleteService(id: number): Promise<boolean> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query('DELETE FROM dbo.Services WHERE id = @id');
  return (result.rowsAffected[0] ?? 0) > 0;
}

export async function updateService(id: number, input: ServiceInput): Promise<ServiceRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  request.input('building_id', sql.Int, input.building_id);
  request.input('name', sql.NVarChar(150), input.name);
  request.input('unit', sql.NVarChar(50), input.unit);
  request.input('unit_price', sql.Decimal(12, 2), input.unit_price);
  request.input('is_mandatory', sql.Bit, input.is_mandatory);
  const result = await request.query(`
    UPDATE dbo.Services
    SET building_id = @building_id, name = @name, unit = @unit,
        unit_price = @unit_price, is_mandatory = @is_mandatory
    OUTPUT INSERTED.id
    WHERE id = @id
  `);
  if (!result.recordset[0]) {
    return null;
  }
  const updated = await findServiceById(id);
  if (!updated) {
    return null;
  }
  const { owner_id: _ownerId, ...service } = updated;
  return service;
}
