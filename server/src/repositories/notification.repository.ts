import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export interface NotificationRecord {
  id: number;
  user_id: number | null;
  user_name: string | null;
  building_id: number | null;
  building_name: string | null;
  title: string;
  content: string | null;
  is_read: boolean;
  created_at: Date;
}

export interface CreateNotificationInput {
  user_id: number | null;
  building_id: number | null;
  title: string;
  content: string | null;
}

const notificationSelect = `
  SELECT n.id, n.user_id, u.full_name AS user_name, n.building_id, b.name AS building_name,
         n.title, n.content, n.is_read, n.created_at
  FROM dbo.Notifications n
  LEFT JOIN dbo.Users u ON u.id = n.user_id
  LEFT JOIN dbo.Buildings b ON b.id = n.building_id
`;

export async function findNotificationsForUser(
  userId: number,
  role: Role,
): Promise<NotificationRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);
  request.input('role', sql.NVarChar(20), role);

  let visibility: string;
  if (role === 'ADMIN') {
    visibility = '1 = 1';
  } else if (role === 'LANDLORD') {
    visibility = `
      n.user_id = @userId
      OR (n.user_id IS NULL AND n.building_id IS NULL)
      OR (
        n.user_id IS NULL AND n.building_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM dbo.Buildings ob
          WHERE ob.id = n.building_id AND ob.owner_id = @userId
        )
      )
    `;
  } else {
    visibility = `
      n.user_id = @userId
      OR (n.user_id IS NULL AND n.building_id IS NULL)
      OR (
        n.user_id IS NULL AND n.building_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM dbo.Contracts c
          JOIN dbo.Rooms r ON r.id = c.room_id
          WHERE r.building_id = n.building_id AND c.tenant_id = @userId
            AND c.status IN (N'ACTIVE', N'EXPIRING')
        )
      )
    `;
  }

  const result = await request.query(
    `${notificationSelect} WHERE ${visibility} ORDER BY n.created_at DESC, n.id DESC`,
  );
  return result.recordset;
}

export async function findNotificationById(id: number): Promise<NotificationRecord | null> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  const result = await request.query(`${notificationSelect} WHERE n.id = @id`);
  return result.recordset[0] ?? null;
}

export async function createNotification(input: CreateNotificationInput): Promise<number> {
  const request = await createRequest();
  request.input('user_id', sql.Int, input.user_id);
  request.input('building_id', sql.Int, input.building_id);
  request.input('title', sql.NVarChar(200), input.title);
  request.input('content', sql.NVarChar(1000), input.content);
  const result = await request.query(`
    INSERT INTO dbo.Notifications (user_id, building_id, title, content)
    OUTPUT INSERTED.id
    VALUES (@user_id, @building_id, @title, @content)
  `);
  return result.recordset[0].id;
}

export async function markNotificationRead(id: number): Promise<void> {
  const request = await createRequest();
  request.input('id', sql.Int, id);
  await request.query('UPDATE dbo.Notifications SET is_read = 1 WHERE id = @id');
}
