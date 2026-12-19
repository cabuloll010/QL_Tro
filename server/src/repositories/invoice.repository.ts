import { createRequest, sql } from '../config/db.js';
import type { Role } from '../types/auth.js';

export type InvoiceStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface InvoiceRecord {
  id: number;
  contract_id: number;
  billing_month: string;
  room_fee: number;
  electric_fee: number;
  water_fee: number;
  service_fee: number;
  total_amount: number;
  paid_amount: number;
  status: InvoiceStatus;
  due_date: Date | null;
  created_at: Date;
  room_id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  tenant_id: number;
  tenant_name: string;
  tenant_username: string;
}

export interface InvoiceFilters {
  month?: string;
  status?: InvoiceStatus;
}

export interface BillableContract {
  contract_id: number;
  room_id: number;
  tenant_id: number;
  monthly_rent: number;
  building_id: number;
}

export interface InvoiceInput {
  contract_id: number;
  billing_month: string;
  room_fee: number;
  electric_fee: number;
  water_fee: number;
  service_fee: number;
  total_amount: number;
  due_date: Date;
}

export interface InvoiceForPayment {
  id: number;
  contract_id: number;
  billing_month: string;
  total_amount: number;
  paid_amount: number;
  status: InvoiceStatus;
  owner_id: number;
}

const invoiceSelect = `
  SELECT i.id, i.contract_id, i.billing_month, i.room_fee, i.electric_fee, i.water_fee,
         i.service_fee, i.total_amount, i.paid_amount, i.status, i.due_date, i.created_at,
         r.id AS room_id, r.room_code, r.building_id, b.name AS building_name,
         c.tenant_id, u.full_name AS tenant_name, u.username AS tenant_username
  FROM dbo.Invoices i
  JOIN dbo.Contracts c ON c.id = i.contract_id
  JOIN dbo.Rooms r ON r.id = c.room_id
  JOIN dbo.Buildings b ON b.id = r.building_id
  JOIN dbo.Users u ON u.id = c.tenant_id
`;

export async function findInvoicesForUser(
  userId: number,
  role: Role,
  filters: InvoiceFilters,
): Promise<InvoiceRecord[]> {
  const request = await createRequest();
  request.input('userId', sql.Int, userId);

  const conditions: string[] = [];
  if (role === 'TENANT') {
    conditions.push('c.tenant_id = @userId');
  } else if (role === 'LANDLORD') {
    conditions.push('b.owner_id = @userId');
  }
  if (filters.month !== undefined) {
    request.input('month', sql.Char(7), filters.month);
    conditions.push('i.billing_month = @month');
  }
  if (filters.status !== undefined) {
    request.input('status', sql.NVarChar(20), filters.status);
    conditions.push('i.status = @status');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(
    `${invoiceSelect} ${where} ORDER BY i.billing_month DESC, i.id DESC`,
  );
  return result.recordset;
}

export async function findInvoiceById(
  id: number,
  transaction?: sql.Transaction,
): Promise<InvoiceRecord | null> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  const result = await request.query(`${invoiceSelect} WHERE i.id = @id`);
  return result.recordset[0] ?? null;
}

export async function findInvoiceForPayment(
  id: number,
  transaction: sql.Transaction,
): Promise<InvoiceForPayment | null> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  const result = await request.query(`
    SELECT i.id, i.contract_id, i.billing_month, i.total_amount, i.paid_amount, i.status, b.owner_id
    FROM dbo.Invoices i WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.Contracts c ON c.id = i.contract_id
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE i.id = @id
  `);
  return result.recordset[0] ?? null;
}

export async function findBillableContracts(
  scope: { buildingId?: number; ownerId?: number },
  transaction: sql.Transaction,
): Promise<BillableContract[]> {
  const request = await createRequest(transaction);
  const conditions = [
    `c.status IN (N'ACTIVE', N'EXPIRING')`,
  ];
  if (scope.buildingId !== undefined) {
    request.input('buildingId', sql.Int, scope.buildingId);
    conditions.push('r.building_id = @buildingId');
  }
  if (scope.ownerId !== undefined) {
    request.input('ownerId', sql.Int, scope.ownerId);
    conditions.push('b.owner_id = @ownerId');
  }
  const result = await request.query(`
    SELECT c.id AS contract_id, c.room_id, c.tenant_id, c.monthly_rent, r.building_id
    FROM dbo.Contracts c WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY c.id
  `);
  return result.recordset;
}

export async function findExistingInvoiceContractIds(
  billingMonth: string,
  transaction: sql.Transaction,
): Promise<Set<number>> {
  const request = await createRequest(transaction);
  request.input('month', sql.Char(7), billingMonth);
  const result = await request.query(`
    SELECT contract_id
    FROM dbo.Invoices WITH (UPDLOCK, HOLDLOCK)
    WHERE billing_month = @month
  `);
  return new Set(result.recordset.map((row: { contract_id: number }) => row.contract_id));
}

export async function createInvoice(input: InvoiceInput, transaction: sql.Transaction): Promise<number> {
  const request = await createRequest(transaction);
  request.input('contract_id', sql.Int, input.contract_id);
  request.input('billing_month', sql.Char(7), input.billing_month);
  request.input('room_fee', sql.Decimal(12, 2), input.room_fee);
  request.input('electric_fee', sql.Decimal(12, 2), input.electric_fee);
  request.input('water_fee', sql.Decimal(12, 2), input.water_fee);
  request.input('service_fee', sql.Decimal(12, 2), input.service_fee);
  request.input('total_amount', sql.Decimal(12, 2), input.total_amount);
  request.input('due_date', sql.Date, input.due_date);
  const result = await request.query(`
    INSERT INTO dbo.Invoices
      (contract_id, billing_month, room_fee, electric_fee, water_fee, service_fee,
       total_amount, paid_amount, status, due_date)
    OUTPUT INSERTED.id
    VALUES (@contract_id, @billing_month, @room_fee, @electric_fee, @water_fee, @service_fee,
            @total_amount, 0, N'UNPAID', @due_date)
  `);
  return result.recordset[0].id;
}

export async function updateInvoicePayment(
  id: number,
  paidAmount: number,
  status: InvoiceStatus,
  transaction: sql.Transaction,
): Promise<void> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  request.input('paid_amount', sql.Decimal(12, 2), paidAmount);
  request.input('status', sql.NVarChar(20), status);
  await request.query(`
    UPDATE dbo.Invoices SET paid_amount = @paid_amount, status = @status WHERE id = @id
  `);
}
