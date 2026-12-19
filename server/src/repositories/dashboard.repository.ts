import { createRequest, sql } from '../config/db.js';

export interface RoomStats {
  total_rooms: number;
  occupied_rooms: number;
  available_rooms: number;
  maintenance_rooms: number;
}

export interface ExpiringContractRecord {
  id: number;
  room_id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  tenant_id: number;
  tenant_name: string;
  start_date: Date;
  end_date: Date;
  monthly_rent: number;
  status: string;
  days_remaining: number;
}

export interface AvailableRoomRecord {
  id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  floor: number;
  price: number;
  area: number | null;
  max_occupants: number;
}

export interface OverdueInvoiceRecord {
  id: number;
  billing_month: string;
  room_code: string;
  building_name: string;
  tenant_name: string;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  due_date: Date | null;
  status: string;
}

export interface OpenIncidentRecord {
  id: number;
  room_code: string;
  building_name: string;
  title: string;
  priority: string;
  status: string;
  created_at: Date;
}

export interface AnomalousReadingRecord {
  id: number;
  room_code: string;
  building_name: string;
  billing_month: string;
  electric_consumption: number;
  water_consumption: number;
}

function bindOwner(request: sql.Request, ownerId?: number): void {
  request.input('ownerId', sql.Int, ownerId ?? null);
}

export async function getRoomStats(ownerId?: number): Promise<RoomStats> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT COUNT(*) AS total_rooms,
           ISNULL(SUM(CASE WHEN r.status = N'OCCUPIED' THEN 1 ELSE 0 END), 0) AS occupied_rooms,
           ISNULL(SUM(CASE WHEN r.status = N'AVAILABLE' THEN 1 ELSE 0 END), 0) AS available_rooms,
           ISNULL(SUM(CASE WHEN r.status = N'MAINTENANCE' THEN 1 ELSE 0 END), 0) AS maintenance_rooms
    FROM dbo.Rooms r
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE (@ownerId IS NULL OR b.owner_id = @ownerId)
  `);
  return result.recordset[0];
}

export async function getMonthlyRevenue(month: string, ownerId?: number): Promise<number> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  request.input('month', sql.Char(7), month);
  const result = await request.query(`
    SELECT ISNULL(SUM(i.paid_amount), 0) AS monthly_revenue
    FROM dbo.Invoices i
    JOIN dbo.Contracts c ON c.id = i.contract_id
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE i.billing_month = @month
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
  `);
  return Number(result.recordset[0]?.monthly_revenue ?? 0);
}

export async function getMonthlyExpenses(month: string, ownerId?: number): Promise<number> {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const start = new Date(Date.UTC(year, monthNumber - 1, 1));
  const end = new Date(Date.UTC(year, monthNumber, 1));
  const request = await createRequest();
  bindOwner(request, ownerId);
  request.input('startDate', sql.Date, start);
  request.input('endDate', sql.Date, end);
  const result = await request.query(`
    SELECT ISNULL(SUM(e.amount), 0) AS monthly_expenses
    FROM dbo.Expenses e
    JOIN dbo.Buildings b ON b.id = e.building_id
    WHERE e.expense_date >= @startDate AND e.expense_date < @endDate
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
  `);
  return Number(result.recordset[0]?.monthly_expenses ?? 0);
}

export interface MonthlyRevenueRow {
  billing_month: string;
  revenue: number;
}

export interface MonthlyExpenseRow {
  billing_month: string;
  expenses: number;
}

export async function getRevenueByMonthRange(
  startMonth: string,
  endMonth: string,
  ownerId?: number,
): Promise<MonthlyRevenueRow[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  request.input('startMonth', sql.Char(7), startMonth);
  request.input('endMonth', sql.Char(7), endMonth);
  const result = await request.query(`
    SELECT i.billing_month, ISNULL(SUM(i.paid_amount), 0) AS revenue
    FROM dbo.Invoices i
    JOIN dbo.Contracts c ON c.id = i.contract_id
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE i.billing_month >= @startMonth AND i.billing_month <= @endMonth
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    GROUP BY i.billing_month
    ORDER BY i.billing_month
  `);
  return result.recordset;
}

export async function getExpensesByMonthRange(
  startDate: Date,
  endDate: Date,
  ownerId?: number,
): Promise<MonthlyExpenseRow[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  request.input('startDate', sql.Date, startDate);
  request.input('endDate', sql.Date, endDate);
  const result = await request.query(`
    SELECT CONVERT(char(7), e.expense_date, 23) AS billing_month, ISNULL(SUM(e.amount), 0) AS expenses
    FROM dbo.Expenses e
    JOIN dbo.Buildings b ON b.id = e.building_id
    WHERE e.expense_date >= @startDate AND e.expense_date < @endDate
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    GROUP BY CONVERT(char(7), e.expense_date, 23)
    ORDER BY CONVERT(char(7), e.expense_date, 23)
  `);
  return result.recordset;
}

export async function getOutstandingDebt(ownerId?: number): Promise<number> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT ISNULL(SUM(CASE WHEN i.total_amount > i.paid_amount
                           THEN i.total_amount - i.paid_amount ELSE 0 END), 0) AS outstanding_debt
    FROM dbo.Invoices i
    JOIN dbo.Contracts c ON c.id = i.contract_id
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE (@ownerId IS NULL OR b.owner_id = @ownerId)
  `);
  return Number(result.recordset[0]?.outstanding_debt ?? 0);
}

export async function getOpenIncidentsCount(ownerId?: number): Promise<number> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT COUNT(*) AS open_incidents
    FROM dbo.Incidents i
    JOIN dbo.Rooms r ON r.id = i.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE i.status = N'OPEN'
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
  `);
  return Number(result.recordset[0]?.open_incidents ?? 0);
}

export async function getUtilityAnomalyCount(ownerId?: number): Promise<number> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT COUNT(*) AS utility_anomalies
    FROM dbo.UtilityReadings u
    JOIN dbo.Rooms r ON r.id = u.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE u.is_anomaly = 1
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
  `);
  return Number(result.recordset[0]?.utility_anomalies ?? 0);
}

export async function findExpiringContracts(ownerId?: number): Promise<ExpiringContractRecord[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT c.id, c.room_id, r.room_code, r.building_id, b.name AS building_name,
           c.tenant_id, u.full_name AS tenant_name, c.start_date, c.end_date,
           c.monthly_rent, c.status,
           DATEDIFF(DAY, CAST(GETDATE() AS DATE), c.end_date) AS days_remaining
    FROM dbo.Contracts c
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    JOIN dbo.Users u ON u.id = c.tenant_id
    WHERE c.status IN (N'ACTIVE', N'EXPIRING')
      AND c.end_date >= CAST(GETDATE() AS DATE)
      AND c.end_date <= DATEADD(DAY, 30, CAST(GETDATE() AS DATE))
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    ORDER BY c.end_date, c.id
  `);
  return result.recordset;
}

export async function findAvailableRooms(ownerId?: number): Promise<AvailableRoomRecord[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT r.id, r.room_code, r.building_id, b.name AS building_name,
           r.floor, r.price, r.area, r.max_occupants
    FROM dbo.Rooms r
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE r.status = N'AVAILABLE'
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    ORDER BY b.name, r.floor, r.room_code
  `);
  return result.recordset;
}

export async function findOverdueInvoices(ownerId?: number): Promise<OverdueInvoiceRecord[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT i.id, i.billing_month, r.room_code, b.name AS building_name, u.full_name AS tenant_name,
           i.total_amount, i.paid_amount,
           (i.total_amount - i.paid_amount) AS outstanding_amount,
           i.due_date, i.status
    FROM dbo.Invoices i
    JOIN dbo.Contracts c ON c.id = i.contract_id
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    JOIN dbo.Users u ON u.id = c.tenant_id
    WHERE i.status IN (N'UNPAID', N'PARTIAL')
      AND i.due_date IS NOT NULL
      AND i.due_date < CAST(GETDATE() AS DATE)
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    ORDER BY i.due_date, i.id
  `);
  return result.recordset;
}

export async function findUnpaidInvoices(ownerId?: number): Promise<OverdueInvoiceRecord[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT i.id, i.billing_month, r.room_code, b.name AS building_name, u.full_name AS tenant_name,
           i.total_amount, i.paid_amount,
           (i.total_amount - i.paid_amount) AS outstanding_amount,
           i.due_date, i.status
    FROM dbo.Invoices i
    JOIN dbo.Contracts c ON c.id = i.contract_id
    JOIN dbo.Rooms r ON r.id = c.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    JOIN dbo.Users u ON u.id = c.tenant_id
    WHERE i.status IN (N'UNPAID', N'PARTIAL')
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    ORDER BY i.billing_month DESC, i.due_date, i.id
  `);
  return result.recordset;
}

export async function findOpenIncidentList(ownerId?: number): Promise<OpenIncidentRecord[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT i.id, r.room_code, b.name AS building_name, i.title, i.priority, i.status, i.created_at
    FROM dbo.Incidents i
    JOIN dbo.Rooms r ON r.id = i.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE i.status IN (N'OPEN', N'IN_PROGRESS')
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    ORDER BY i.created_at DESC, i.id DESC
  `);
  return result.recordset;
}

export async function findAnomalousReadings(ownerId?: number): Promise<AnomalousReadingRecord[]> {
  const request = await createRequest();
  bindOwner(request, ownerId);
  const result = await request.query(`
    SELECT u.id, r.room_code, b.name AS building_name, u.billing_month,
           (u.electric_new - u.electric_old) AS electric_consumption,
           (u.water_new - u.water_old) AS water_consumption
    FROM dbo.UtilityReadings u
    JOIN dbo.Rooms r ON r.id = u.room_id
    JOIN dbo.Buildings b ON b.id = r.building_id
    WHERE u.is_anomaly = 1
      AND (@ownerId IS NULL OR b.owner_id = @ownerId)
    ORDER BY u.billing_month DESC, r.room_code
  `);
  return result.recordset;
}
