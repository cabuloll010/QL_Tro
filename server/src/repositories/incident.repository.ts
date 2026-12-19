import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export type IncidentPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type IncidentStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface IncidentRecord {
  id: number;
  room_id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  tenant_id: number;
  tenant_name: string;
  tenant_username: string;
  title: string;
  description: string | null;
  priority: IncidentPriority;
  status: IncidentStatus;
  created_at: Date;
  resolved_at: Date | null;
}

export interface IncidentFilters {
  status?: IncidentStatus;
  room_id?: number;
}

export interface CreateIncidentInput {
  room_id: number;
  tenant_id: number;
  title: string;
  description: string | null;
  priority: IncidentPriority;
}

export interface IncidentOwnership {
  id: number;
  room_id: number;
  status: IncidentStatus;
  owner_id: number;
}

const incidentSelect = `
  SELECT i.id, i.room_id, r.room_code, r.building_id, b.name AS building_name,
         i.tenant_id, u.full_name AS tenant_name, u.username AS tenant_username,
         i.title, i.description, i.priority, i.status, i.created_at, i.resolved_at
  FROM dbo.Incidents i
  JOIN dbo.Rooms r ON r.id = i.room_id
  JOIN dbo.Buildings b ON b.id = r.building_id
  JOIN dbo.Users u ON u.id = i.tenant_id
`;

export async function findIncidentsForUser(
  userId: number,
  role: Role,
  filters: IncidentFilters,
): Promise<IncidentRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  const conditions: string[] = [];
  if (role === 'LANDLORD') {
    conditions.push('b.owner_id = @userId');
  } else if (role === 'TENANT') {
    conditions.push(`
      (
        i.tenant_id = @userId
        OR EXISTS (
          SELECT 1 FROM dbo.Contracts c
          WHERE c.room_id = i.room_id AND c.tenant_id = @userId
            AND c.status IN (N'ACTIVE', N'EXPIRING')
        )
      )
    `);
  }
  if (filters.status !== undefined) {
    request.input('status', sql.NVarChar(20), filters.status);
    conditions.push('i.status = @status');
  }
  if (filters.room_id !== undefined) {
    request.input('roomId', sql.Int, filters.room_id);
    conditions.push('i.room_id = @roomId');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(`${incidentSelect} ${where} ORDER BY i.created_at DESC, i.id DESC`);
  return result.recordset;
}

export async function findIncidentById(id: number): Promise<IncidentRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`${incidentSelect} WHERE i.id = @id`);
  return result.recordset[0] ?? null;
}

export async function findIncidentOwnership(id: number): Promise<IncidentOwnership | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`
    SELECT i.id, i.room_id, i.status, b.owner_id
    FROM dbo.Incidents i
    JOIN dbo.Rooms r ON r.id = i.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE i.id = @id
  `);
  return result.recordset[0] ?? null;
}

export async function createIncident(input: CreateIncidentInput): Promise<number> {
  const request = await createRequest();
  request.input('room_id', sql.Int, input.room_id);
  request.input('tenant_id', sql.Int, input.tenant_id);
  request.input('title', sql.NVarChar(200), input.title);
  request.input('description', sql.NVarChar(1000), input.description);
  request.input('priority', sql.NVarChar(20), input.priority);
  const result = await request.query(`
    INSERT INTO dbo.Incidents (room_id, tenant_id, title, description, priority, status)
    OUTPUT INSERTED.id
    VALUES (@room_id, @tenant_id, @title, @description, @priority, N'OPEN')
  `);
  return result.recordset[0].id;
}

export async function updateIncidentStatus(id: number, status: IncidentStatus): Promise<boolean> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  request.input('status', sql.NVarChar(20), status);
  const result = await request.query(`
    UPDATE dbo.Incidents
    SET status = @status,
        resolved_at = CASE WHEN @status = N'RESOLVED' THEN SYSDATETIME() ELSE NULL END
    WHERE id = @id
  `);
  return (result.rowsAffected[0] ?? 0) > 0;
}
