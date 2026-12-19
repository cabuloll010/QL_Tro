import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export interface BuildingRecord {
  id: number;
  name: string;
  address: string;
  owner_id: number;
  owner_name: string;
  total_floors: number;
  created_at: Date;
}

export interface BuildingInput {
  name: string;
  address: string;
  owner_id: number;
  total_floors: number;
}

export async function findBuildingsForUser(userId: number, role: Role): Promise<BuildingRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  let scope = '';
  if (role === 'LANDLORD') {
    scope = 'AND b.owner_id = @userId';
  } else if (role === 'TENANT') {
    scope = `
      AND EXISTS (
        SELECT 1 FROM dbo.Contracts c
        JOIN dbo.Rooms r ON r.id = c.room_id
        WHERE r.building_id = b.id AND c.tenant_id = @userId
      )
    `;
  }

  const result = await request.query(`
    SELECT b.id, b.name, b.address, b.owner_id, u.full_name AS owner_name, b.total_floors, b.created_at
    FROM dbo.Buildings b
    JOIN dbo.Users u ON u.id = b.owner_id
    WHERE 1 = 1 ${scope}
    ORDER BY b.name, b.id
  `);
  return result.recordset;
}

export async function findBuildingById(id: number): Promise<BuildingRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`
    SELECT b.id, b.name, b.address, b.owner_id, u.full_name AS owner_name, b.total_floors, b.created_at
    FROM dbo.Buildings b
    JOIN dbo.Users u ON u.id = b.owner_id
    WHERE b.id = @id
  `);
  return result.recordset[0] ?? null;
}

export async function createBuilding(input: BuildingInput): Promise<BuildingRecord> {
  const request = await createRequest();
  request.input('name', sql.NVarChar(150), input.name);
  request.input('address', sql.NVarChar(300), input.address);
  request.input('owner_id', sql.Int, input.owner_id);
  request.input('total_floors', sql.Int, input.total_floors);
  const result = await request.query(`
    INSERT INTO dbo.Buildings (name, address, owner_id, total_floors)
    OUTPUT INSERTED.id
    VALUES (@name, @address, @owner_id, @total_floors)
  `);
  const created = await findBuildingById(result.recordset[0].id);
  if (!created) {
    throw new Error('Created building could not be loaded');
  }
  return created;
}

export async function updateBuilding(id: number, input: BuildingInput): Promise<BuildingRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  request.input('name', sql.NVarChar(150), input.name);
  request.input('address', sql.NVarChar(300), input.address);
  request.input('owner_id', sql.Int, input.owner_id);
  request.input('total_floors', sql.Int, input.total_floors);
  const result = await request.query(`
    UPDATE dbo.Buildings
    SET name = @name, address = @address, owner_id = @owner_id, total_floors = @total_floors
    OUTPUT INSERTED.id
    WHERE id = @id
  `);
  if (!result.recordset[0]) {
    return null;
  }
  return findBuildingById(id);
}

export async function deleteBuilding(id: number): Promise<boolean> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query('DELETE FROM dbo.Buildings WHERE id = @id');
  return (result.rowsAffected[0] ?? 0) > 0;
}
