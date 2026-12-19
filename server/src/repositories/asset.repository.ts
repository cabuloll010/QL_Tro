import { createRequest, sql } from '../config/db.js';

export type AssetCategory = 'TV' | 'AIR_CONDITIONER' | 'FRIDGE' | 'FURNITURE' | 'OTHER';
export type AssetCondition = 'GOOD' | 'FAIR' | 'DAMAGED';

export interface RoomAssetRecord {
  id: number;
  room_id: number;
  name: string;
  category: AssetCategory;
  quantity: number;
  condition: AssetCondition;
  note: string | null;
  created_at: Date;
}

export interface RoomAssetInput {
  room_id: number;
  name: string;
  category: AssetCategory;
  quantity: number;
  condition: AssetCondition;
  note: string | null;
}

const assetSelect = `
  SELECT a.id, a.room_id, a.name, a.category, a.quantity,
         a.asset_condition AS condition, a.note, a.created_at
  FROM dbo.RoomAssets a
`;

export async function findAssetsByRoom(roomId: number): Promise<RoomAssetRecord[]> {
  const request = await createRequest();
  request.input('roomId', sql.Int, roomId);
  const result = await request.query(
    `${assetSelect} WHERE a.room_id = @roomId ORDER BY a.category, a.name, a.id`,
  );
  return result.recordset;
}

export async function findAssetById(id: number): Promise<RoomAssetRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`${assetSelect} WHERE a.id = @id`);
  return result.recordset[0] ?? null;
}

export async function createAsset(input: RoomAssetInput): Promise<number> {
  const request = await createRequest();
  request.input('room_id', sql.Int, input.room_id);
  request.input('name', sql.NVarChar(150), input.name);
  request.input('category', sql.NVarChar(30), input.category);
  request.input('quantity', sql.Int, input.quantity);
  request.input('asset_condition', sql.NVarChar(30), input.condition);
  request.input('note', sql.NVarChar(500), input.note);
  const result = await request.query(`
    INSERT INTO dbo.RoomAssets (room_id, name, category, quantity, asset_condition, note)
    OUTPUT INSERTED.id
    VALUES (@room_id, @name, @category, @quantity, @asset_condition, @note)
  `);
  return result.recordset[0].id;
}

export async function updateAsset(id: number, input: RoomAssetInput): Promise<RoomAssetRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  request.input('name', sql.NVarChar(150), input.name);
  request.input('category', sql.NVarChar(30), input.category);
  request.input('quantity', sql.Int, input.quantity);
  request.input('asset_condition', sql.NVarChar(30), input.condition);
  request.input('note', sql.NVarChar(500), input.note);
  await request.query(`
    UPDATE dbo.RoomAssets
    SET name = @name, category = @category, quantity = @quantity,
        asset_condition = @asset_condition, note = @note
    WHERE id = @id
  `);
  return findAssetById(id);
}

export async function deleteAsset(id: number): Promise<boolean> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query('DELETE FROM dbo.RoomAssets WHERE id = @id');
  return (result.rowsAffected[0] ?? 0) > 0;
}
