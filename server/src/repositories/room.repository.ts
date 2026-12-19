import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';
import { toLikePattern } from '../utils/sql.js';

export type RoomStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE';

export interface RoomRecord {
  id: number;
  building_id: number;
  building_name: string;
  floor: number;
  room_code: string;
  price: number;
  area: number | null;
  max_occupants: number;
  status: RoomStatus;
  description: string | null;
}

export interface RoomFilters {
  building_id?: number;
  floor?: number;
  status?: RoomStatus;
  search?: string;
}

export interface RoomInput {
  building_id: number;
  floor: number;
  room_code: string;
  price: number;
  area: number | null;
  max_occupants: number;
  status: RoomStatus;
  description: string | null;
}

export interface RoomWithOwner {
  id: number;
  building_id: number;
  status: RoomStatus;
  owner_id: number;
}

export interface AvailableRoomRecord extends RoomRecord {
  building_address: string;
  owner_name: string;
  owner_phone: string | null;
  owner_email: string | null;
}

const roomSelect = `
  SELECT r.id, r.building_id, b.name AS building_name, r.floor, r.room_code, r.price,
         r.area, r.max_occupants, r.status, r.description
  FROM dbo.Rooms r
  JOIN dbo.Buildings b ON b.id = r.building_id
`;

export async function findRoomsForUser(userId: number, role: Role, filters: RoomFilters): Promise<RoomRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  const conditions: string[] = [];

  if (role === 'LANDLORD') {
    conditions.push('b.owner_id = @userId');
  } else if (role === 'TENANT') {
    conditions.push(`
      EXISTS (SELECT 1 FROM dbo.Contracts c WHERE c.room_id = r.id AND c.tenant_id = @userId)
    `);
  }

  if (filters.building_id !== undefined) {
    request.input('building_id', sql.Int, filters.building_id);
    conditions.push('r.building_id = @building_id');
  }
  if (filters.floor !== undefined) {
    request.input('floor', sql.Int, filters.floor);
    conditions.push('r.floor = @floor');
  }
  if (filters.status !== undefined) {
    request.input('status', sql.NVarChar(20), filters.status);
    conditions.push('r.status = @status');
  }
  if (filters.search !== undefined) {
    request.input('search', sql.NVarChar(200), toLikePattern(filters.search));
    conditions.push(`(r.room_code LIKE @search ESCAPE '\\' OR r.description LIKE @search ESCAPE '\\')`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(`${roomSelect} ${where} ORDER BY b.name, r.floor, r.room_code`);
  return result.recordset;
}

export async function findAvailableRoomsWithOwner(): Promise<AvailableRoomRecord[]> {
  const request = await createRequest();
  const result = await request.query(`
    SELECT r.id, r.building_id, b.name AS building_name, r.floor, r.room_code, r.price,
           r.area, r.max_occupants, r.status, r.description,
           b.address AS building_address, u.full_name AS owner_name,
           u.phone AS owner_phone, u.email AS owner_email
    FROM dbo.Rooms r
    JOIN dbo.Buildings b ON b.id = r.building_id
    JOIN dbo.Users u ON u.id = b.owner_id
    WHERE r.status = N'AVAILABLE'
    ORDER BY b.name, r.floor, r.room_code
  `);
  return result.recordset;
}

export async function findRoomById(id: number): Promise<RoomRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`${roomSelect} WHERE r.id = @id`);
  return result.recordset[0] ?? null;
}

export async function findRoomWithOwner(id: number, transaction?: sql.Transaction): Promise<RoomWithOwner | null> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  const result = await request.query(`
    SELECT r.id, r.building_id, r.status, b.owner_id
    FROM dbo.Rooms r WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE r.id = @id
  `);
  return result.recordset[0] ?? null;
}

export async function findRoomByCode(buildingId: number, roomCode: string): Promise<{ id: number } | null> {
  const request = await createRequest();
  request.input('buildingId', sql.Int, buildingId);
  request.input('roomCode', sql.NVarChar(20), roomCode);
  const result = await request.query(`
    SELECT id FROM dbo.Rooms WHERE building_id = @buildingId AND room_code = @roomCode
  `);
  return result.recordset[0] ?? null;
}

export async function createRoom(input: RoomInput): Promise<RoomRecord> {
  const request = await createRequest();
  request.input('building_id', sql.Int, input.building_id);
  request.input('floor', sql.Int, input.floor);
  request.input('room_code', sql.NVarChar(20), input.room_code);
  request.input('price', sql.Decimal(12, 2), input.price);
  request.input('area', sql.Decimal(8, 2), input.area);
  request.input('max_occupants', sql.Int, input.max_occupants);
  request.input('status', sql.NVarChar(20), input.status);
  request.input('description', sql.NVarChar(500), input.description);
  const result = await request.query(`
    INSERT INTO dbo.Rooms (building_id, floor, room_code, price, area, max_occupants, status, description)
    OUTPUT INSERTED.id
    VALUES (@building_id, @floor, @room_code, @price, @area, @max_occupants, @status, @description)
  `);
  const created = await findRoomById(result.recordset[0].id);
  if (!created) {
    throw new Error('Created room could not be loaded');
  }
  return created;
}

export async function updateRoom(id: number, input: RoomInput): Promise<RoomRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  request.input('building_id', sql.Int, input.building_id);
  request.input('floor', sql.Int, input.floor);
  request.input('room_code', sql.NVarChar(20), input.room_code);
  request.input('price', sql.Decimal(12, 2), input.price);
  request.input('area', sql.Decimal(8, 2), input.area);
  request.input('max_occupants', sql.Int, input.max_occupants);
  request.input('status', sql.NVarChar(20), input.status);
  request.input('description', sql.NVarChar(500), input.description);
  const result = await request.query(`
    UPDATE dbo.Rooms
    SET building_id = @building_id, floor = @floor, room_code = @room_code, price = @price,
        area = @area, max_occupants = @max_occupants, status = @status, description = @description
    OUTPUT INSERTED.id
    WHERE id = @id
  `);
  if (!result.recordset[0]) {
    return null;
  }
  return findRoomById(id);
}

export async function deleteRoom(id: number): Promise<boolean> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query('DELETE FROM dbo.Rooms WHERE id = @id');
  return (result.rowsAffected[0] ?? 0) > 0;
}

export async function updateRoomStatus(
  id: number,
  status: RoomStatus,
  transaction?: sql.Transaction,
): Promise<void> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  request.input('status', sql.NVarChar(20), status);
  await request.query('UPDATE dbo.Rooms SET status = @status WHERE id = @id');
}
