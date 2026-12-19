import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export interface UtilityRecord {
  id: number;
  room_id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  billing_month: string;
  electric_old: number;
  electric_new: number;
  water_old: number;
  water_new: number;
  electric_consumption: number;
  water_consumption: number;
  is_anomaly: boolean;
  recorded_at: Date;
}

export interface UtilityFilters {
  month?: string;
  building_id?: number;
}

export interface UtilityInput {
  room_id: number;
  billing_month: string;
  electric_old: number;
  electric_new: number;
  water_old: number;
  water_new: number;
  is_anomaly: boolean;
}

const utilitySelect = `
  SELECT u.id, u.room_id, r.room_code, r.building_id, b.name AS building_name,
         u.billing_month, u.electric_old, u.electric_new, u.water_old, u.water_new,
         (u.electric_new - u.electric_old) AS electric_consumption,
         (u.water_new - u.water_old) AS water_consumption,
         u.is_anomaly, u.recorded_at
  FROM dbo.UtilityReadings u
  JOIN dbo.Rooms r ON r.id = u.room_id
  JOIN dbo.Buildings b ON b.id = r.building_id
`;

export async function findUtilitiesForUser(
  userId: number,
  role: Role,
  filters: UtilityFilters,
): Promise<UtilityRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  const conditions: string[] = [];
  if (role === 'LANDLORD') {
    conditions.push('b.owner_id = @userId');
  } else if (role === 'TENANT') {
    conditions.push(`
      EXISTS (
        SELECT 1 FROM dbo.Contracts c
        WHERE c.room_id = u.room_id AND c.tenant_id = @userId
          AND c.status IN (N'ACTIVE', N'EXPIRING')
      )
    `);
  }
  if (filters.month !== undefined) {
    request.input('month', sql.Char(7), filters.month);
    conditions.push('u.billing_month = @month');
  }
  if (filters.building_id !== undefined) {
    request.input('buildingId', sql.Int, filters.building_id);
    conditions.push('r.building_id = @buildingId');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(
    `${utilitySelect} ${where} ORDER BY u.billing_month DESC, b.name, r.floor, r.room_code`,
  );
  return result.recordset;
}

export async function findUtilityById(
  id: number,
  transaction?: sql.Transaction,
): Promise<UtilityRecord | null> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  const result = await request.query(`${utilitySelect} WHERE u.id = @id`);
  return result.recordset[0] ?? null;
}

export async function findUtilityByRoomAndMonth(
  roomId: number,
  billingMonth: string,
  transaction?: sql.Transaction,
): Promise<UtilityRecord | null> {
  const request = await createRequest(transaction);
  request.input('roomId', sql.Int, roomId);
  request.input('month', sql.Char(7), billingMonth);
  const result = await request.query(
    `${utilitySelect} WHERE u.room_id = @roomId AND u.billing_month = @month`,
  );
  return result.recordset[0] ?? null;
}

export async function createUtility(
  input: UtilityInput,
  transaction?: sql.Transaction,
): Promise<number> {
  const request = await createRequest(transaction);
  request.input('room_id', sql.Int, input.room_id);
  request.input('billing_month', sql.Char(7), input.billing_month);
  request.input('electric_old', sql.Decimal(12, 2), input.electric_old);
  request.input('electric_new', sql.Decimal(12, 2), input.electric_new);
  request.input('water_old', sql.Decimal(12, 2), input.water_old);
  request.input('water_new', sql.Decimal(12, 2), input.water_new);
  request.input('is_anomaly', sql.Bit, input.is_anomaly);
  const result = await request.query(`
    INSERT INTO dbo.UtilityReadings
      (room_id, billing_month, electric_old, electric_new, water_old, water_new, is_anomaly)
    OUTPUT INSERTED.id
    VALUES (@room_id, @billing_month, @electric_old, @electric_new, @water_old, @water_new, @is_anomaly)
  `);
  return result.recordset[0].id;
}
