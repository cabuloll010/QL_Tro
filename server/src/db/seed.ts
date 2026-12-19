import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(serverDir, '.env') });

type Param = [name: string, type: any, value: any];
type Role = 'ADMIN' | 'LANDLORD' | 'TENANT';

const dbHost = process.env.DB_HOST;
const dbName = process.env.DB_NAME;
const dbUser = process.env.DB_USER;
const dbPassword = process.env.DB_PASSWORD;
if (!dbHost || !dbName || !dbUser || !dbPassword) {
  throw new Error('Missing database configuration in server/.env');
}

const pool = await sql.connect({
  server: dbHost,
  port: Number(process.env.DB_PORT ?? 1433),
  database: dbName,
  user: dbUser,
  password: dbPassword,
  options: {
    encrypt: true,
    trustServerCertificate: true,
  },
});

function bind(request: sql.Request, params: Param[]): void {
  for (const [name, type, value] of params) {
    request.input(name, type, value);
  }
}

async function query<T>(text: string, params: Param[] = []): Promise<T[]> {
  const request = pool.request();
  bind(request, params);
  const result = await request.query(text);
  return result.recordset as T[];
}

async function first<T>(text: string, params: Param[] = []): Promise<T | undefined> {
  const rows = await query<T>(text, params);
  return rows[0];
}

async function exec(text: string, params: Param[] = []): Promise<void> {
  const request = pool.request();
  bind(request, params);
  await request.query(text);
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function dateOnly(date: Date): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return dateOnly(result);
}

function monthKey(offset: number): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(offset: number): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `T${date.getMonth() + 1}/${date.getFullYear()}`;
}

function monthDay(offset: number, day: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset, day));
}

function dueDateFor(offset: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset + 1, 10));
}

function paymentDateFor(offset: number): Date {
  if (offset >= 0) {
    return dateOnly(new Date());
  }
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset + 1, 8, 9, 0, 0));
}

interface SeedUser {
  username: string;
  password: string;
  full_name: string;
  phone: string;
  email: string;
  cccd: string | null;
  role: Role;
}

const seedUsers: SeedUser[] = [
  {
    username: 'admin',
    password: 'Admin@123',
    full_name: 'Quản trị viên',
    phone: '0900000001',
    email: 'admin@quanlynhatro.local',
    cccd: null,
    role: 'ADMIN',
  },
  {
    username: 'landlord',
    password: 'Landlord@123',
    full_name: 'Chủ nhà mẫu',
    phone: '0900000002',
    email: 'landlord@quanlynhatro.local',
    cccd: null,
    role: 'LANDLORD',
  },
  {
    username: 'tenant',
    password: 'Tenant@123',
    full_name: 'Người thuê mẫu',
    phone: '0900000003',
    email: 'tenant@quanlynhatro.local',
    cccd: null,
    role: 'TENANT',
  },
  {
    username: 'tenant2',
    password: 'Tenant@123',
    full_name: 'Trần Thị Bích Ngọc',
    phone: '0912345678',
    email: 'tenant2@example.com',
    cccd: null,
    role: 'TENANT',
  },
  {
    username: 'tenant3',
    password: 'Tenant@123',
    full_name: 'Lê Văn Hùng',
    phone: '0987654321',
    email: 'tenant3@example.com',
    cccd: null,
    role: 'TENANT',
  },
  {
    username: 'tenant4',
    password: 'Tenant@123',
    full_name: 'Phạm Thu Hà',
    phone: '0356789012',
    email: 'tenant4@example.com',
    cccd: null,
    role: 'TENANT',
  },
];

async function ensureUser(user: SeedUser): Promise<number> {
  const existing = await first<{ id: number }>(
    'SELECT id FROM dbo.Users WHERE username = @username',
    [['username', sql.NVarChar(100), user.username]],
  );
  if (existing) {
    return existing.id;
  }
  const hash = await bcrypt.hash(user.password, 10);
  const rows = await query<{ id: number }>(
    `
      INSERT INTO dbo.Users (username, password_hash, full_name, phone, email, cccd, role, is_active)
      OUTPUT INSERTED.id
      VALUES (@username, @password_hash, @full_name, @phone, @email, @cccd, @role, 1)
    `,
    [
      ['username', sql.NVarChar(100), user.username],
      ['password_hash', sql.NVarChar(255), hash],
      ['full_name', sql.NVarChar(150), user.full_name],
      ['phone', sql.NVarChar(30), user.phone],
      ['email', sql.NVarChar(150), user.email],
      ['cccd', sql.NVarChar(30), user.cccd],
      ['role', sql.NVarChar(20), user.role],
    ],
  );
  const id = rows[0]?.id;
  if (!id) {
    throw new Error(`Could not create user ${user.username}`);
  }
  return id;
}

async function ensureBuilding(
  name: string,
  address: string,
  ownerId: number,
  totalFloors: number,
): Promise<number> {
  const existing = await first<{ id: number }>(
    'SELECT id FROM dbo.Buildings WHERE name = @name AND owner_id = @ownerId',
    [
      ['name', sql.NVarChar(150), name],
      ['ownerId', sql.Int, ownerId],
    ],
  );
  if (existing) {
    return existing.id;
  }
  const rows = await query<{ id: number }>(
    `
      INSERT INTO dbo.Buildings (name, address, owner_id, total_floors)
      OUTPUT INSERTED.id
      VALUES (@name, @address, @owner_id, @total_floors)
    `,
    [
      ['name', sql.NVarChar(150), name],
      ['address', sql.NVarChar(300), address],
      ['owner_id', sql.Int, ownerId],
      ['total_floors', sql.Int, totalFloors],
    ],
  );
  const id = rows[0]?.id;
  if (!id) {
    throw new Error(`Could not create building ${name}`);
  }
  return id;
}

interface SeedRoom {
  buildingKey: 'hoaBinh' | 'minhAnh';
  floor: number;
  room_code: string;
  price: number;
  area: number;
  max_occupants: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE';
  description: string;
}

const seedRooms: SeedRoom[] = [
  {
    buildingKey: 'hoaBinh',
    floor: 1,
    room_code: 'A101',
    price: 2500000,
    area: 20,
    max_occupants: 2,
    status: 'OCCUPIED',
    description: 'Phòng tầng 1, có ban công',
  },
  {
    buildingKey: 'hoaBinh',
    floor: 1,
    room_code: 'A102',
    price: 2500000,
    area: 20,
    max_occupants: 2,
    status: 'OCCUPIED',
    description: 'Phòng tầng 1, gần lối vào',
  },
  {
    buildingKey: 'hoaBinh',
    floor: 1,
    room_code: 'A103',
    price: 2800000,
    area: 22,
    max_occupants: 2,
    status: 'OCCUPIED',
    description: 'Phòng tầng 1, hướng Đông',
  },
  {
    buildingKey: 'hoaBinh',
    floor: 2,
    room_code: 'A201',
    price: 3000000,
    area: 25,
    max_occupants: 3,
    status: 'OCCUPIED',
    description: 'Phòng tầng 2, cửa sổ lớn',
  },
  {
    buildingKey: 'hoaBinh',
    floor: 2,
    room_code: 'A202',
    price: 3000000,
    area: 25,
    max_occupants: 3,
    status: 'MAINTENANCE',
    description: 'Đang sửa chữa trần và sơn lại tường',
  },
  {
    buildingKey: 'hoaBinh',
    floor: 3,
    room_code: 'A301',
    price: 3300000,
    area: 28,
    max_occupants: 3,
    status: 'AVAILABLE',
    description: 'Phòng tầng 3, view thoáng',
  },
  {
    buildingKey: 'minhAnh',
    floor: 1,
    room_code: 'B101',
    price: 2600000,
    area: 21,
    max_occupants: 2,
    status: 'AVAILABLE',
    description: 'Phòng tầng 1, sát hầm để xe',
  },
  {
    buildingKey: 'minhAnh',
    floor: 2,
    room_code: 'B201',
    price: 3100000,
    area: 26,
    max_occupants: 3,
    status: 'AVAILABLE',
    description: 'Phòng tầng 2, có khu bếp riêng',
  },
  {
    buildingKey: 'minhAnh',
    floor: 2,
    room_code: 'B202',
    price: 3100000,
    area: 26,
    max_occupants: 3,
    status: 'MAINTENANCE',
    description: 'Đang thay khóa cửa và hệ thống điện',
  },
  {
    buildingKey: 'minhAnh',
    floor: 3,
    room_code: 'B301',
    price: 3400000,
    area: 30,
    max_occupants: 4,
    status: 'AVAILABLE',
    description: 'Phòng tầng 3, rộng rãi, có sân phơi',
  },
];

async function ensureRoom(buildingId: number, room: SeedRoom): Promise<number> {
  const existing = await first<{ id: number }>(
    'SELECT id FROM dbo.Rooms WHERE building_id = @buildingId AND room_code = @roomCode',
    [
      ['buildingId', sql.Int, buildingId],
      ['roomCode', sql.NVarChar(20), room.room_code],
    ],
  );
  if (existing) {
    return existing.id;
  }
  const rows = await query<{ id: number }>(
    `
      INSERT INTO dbo.Rooms (building_id, floor, room_code, price, area, max_occupants, status, description)
      OUTPUT INSERTED.id
      VALUES (@building_id, @floor, @room_code, @price, @area, @max_occupants, @status, @description)
    `,
    [
      ['building_id', sql.Int, buildingId],
      ['floor', sql.Int, room.floor],
      ['room_code', sql.NVarChar(20), room.room_code],
      ['price', sql.Decimal(12, 2), room.price],
      ['area', sql.Decimal(8, 2), room.area],
      ['max_occupants', sql.Int, room.max_occupants],
      ['status', sql.NVarChar(20), room.status],
      ['description', sql.NVarChar(500), room.description],
    ],
  );
  const id = rows[0]?.id;
  if (!id) {
    throw new Error(`Could not create room ${room.room_code}`);
  }
  return id;
}

interface SeedService {
  name: string;
  unit: string;
  unit_price: number;
  is_mandatory: boolean;
}

interface BuildingConfig {
  electricRate: number;
  waterRate: number;
  serviceFee: number;
  services: SeedService[];
}

const buildingConfigs: Record<'hoaBinh' | 'minhAnh', BuildingConfig> = {
  hoaBinh: {
    electricRate: 3500,
    waterRate: 15000,
    serviceFee: 80000,
    services: [
      { name: 'Điện', unit: 'kWh', unit_price: 3500, is_mandatory: true },
      { name: 'Nước', unit: 'm3', unit_price: 15000, is_mandatory: true },
      { name: 'Rác', unit: 'tháng', unit_price: 30000, is_mandatory: true },
      { name: 'Wifi', unit: 'tháng', unit_price: 50000, is_mandatory: true },
      { name: 'Giữ xe', unit: 'tháng', unit_price: 80000, is_mandatory: false },
    ],
  },
  minhAnh: {
    electricRate: 3800,
    waterRate: 16000,
    serviceFee: 80000,
    services: [
      { name: 'Điện', unit: 'kWh', unit_price: 3800, is_mandatory: true },
      { name: 'Nước', unit: 'm3', unit_price: 16000, is_mandatory: true },
      { name: 'Rác', unit: 'tháng', unit_price: 30000, is_mandatory: true },
      { name: 'Wifi', unit: 'tháng', unit_price: 50000, is_mandatory: true },
      { name: 'Giữ xe', unit: 'tháng', unit_price: 70000, is_mandatory: false },
    ],
  },
};

async function ensureService(buildingId: number, service: SeedService): Promise<void> {
  const existing = await first<{ id: number }>(
    'SELECT id FROM dbo.Services WHERE building_id = @buildingId AND name = @name',
    [
      ['buildingId', sql.Int, buildingId],
      ['name', sql.NVarChar(150), service.name],
    ],
  );
  if (existing) {
    return;
  }
  await exec(
    `
      INSERT INTO dbo.Services (building_id, name, unit, unit_price, is_mandatory)
      VALUES (@building_id, @name, @unit, @unit_price, @is_mandatory)
    `,
    [
      ['building_id', sql.Int, buildingId],
      ['name', sql.NVarChar(150), service.name],
      ['unit', sql.NVarChar(50), service.unit],
      ['unit_price', sql.Decimal(12, 2), service.unit_price],
      ['is_mandatory', sql.Bit, service.is_mandatory],
    ],
  );
}

interface SeedContract {
  roomCode: string;
  username: string;
  start_date: Date;
  end_date: Date;
  deposit: number;
  monthly_rent: number;
  status: 'ACTIVE' | 'EXPIRING';
}

async function ensureContract(roomId: number, tenantId: number, contract: SeedContract): Promise<number> {
  const existing = await first<{ id: number }>(
    `
      SELECT TOP 1 id FROM dbo.Contracts
      WHERE room_id = @roomId AND tenant_id = @tenantId
      ORDER BY id DESC
    `,
    [
      ['roomId', sql.Int, roomId],
      ['tenantId', sql.Int, tenantId],
    ],
  );
  if (existing) {
    await exec('UPDATE dbo.Rooms SET status = N\'OCCUPIED\' WHERE id = @roomId', [
      ['roomId', sql.Int, roomId],
    ]);
    return existing.id;
  }
  const rows = await query<{ id: number }>(
    `
      INSERT INTO dbo.Contracts (room_id, tenant_id, start_date, end_date, deposit, monthly_rent, status)
      OUTPUT INSERTED.id
      VALUES (@room_id, @tenant_id, @start_date, @end_date, @deposit, @monthly_rent, @status)
    `,
    [
      ['room_id', sql.Int, roomId],
      ['tenant_id', sql.Int, tenantId],
      ['start_date', sql.Date, contract.start_date],
      ['end_date', sql.Date, contract.end_date],
      ['deposit', sql.Decimal(12, 2), contract.deposit],
      ['monthly_rent', sql.Decimal(12, 2), contract.monthly_rent],
      ['status', sql.NVarChar(20), contract.status],
    ],
  );
  const id = rows[0]?.id;
  if (!id) {
    throw new Error(`Could not create contract for room ${contract.roomCode}`);
  }
  await exec('UPDATE dbo.Rooms SET status = N\'OCCUPIED\' WHERE id = @roomId', [
    ['roomId', sql.Int, roomId],
  ]);
  return id;
}

interface UtilityProfile {
  electricBase: number;
  waterBase: number;
  electric: number[];
  water: number[];
}

const utilityOffsets = [-4, -3, -2, -1, 0];

const utilityProfiles: Record<string, UtilityProfile> = {
  A101: {
    electricBase: 1200,
    waterBase: 120,
    electric: [95, 100, 108, 102, 175],
    water: [8, 9, 8, 9, 9],
  },
  A102: {
    electricBase: 800,
    waterBase: 80,
    electric: [120, 118, 125, 130, 128],
    water: [10, 10, 11, 10, 16],
  },
  A103: {
    electricBase: 1500,
    waterBase: 60,
    electric: [80, 85, 82, 88, 90],
    water: [6, 6, 7, 7, 7],
  },
  A201: {
    electricBase: 2000,
    waterBase: 200,
    electric: [150, 145, 155, 160, 158],
    water: [12, 13, 12, 13, 14],
  },
};

async function ensureUtilityReadings(roomId: number, profile: UtilityProfile): Promise<void> {
  let electricNew = profile.electricBase;
  let waterNew = profile.waterBase;
  let previousElectricUse: number | null = null;
  let previousWaterUse: number | null = null;

  for (let index = 0; index < utilityOffsets.length; index += 1) {
    const offset = utilityOffsets[index] ?? 0;
    const electricUse = profile.electric[index] ?? 0;
    const waterUse = profile.water[index] ?? 0;
    const isAnomaly =
      (previousElectricUse !== null && electricUse > previousElectricUse * 1.3) ||
      (previousWaterUse !== null && waterUse > previousWaterUse * 1.3);
    const electricOld = electricNew;
    const waterOld = waterNew;
    electricNew = electricOld + electricUse;
    waterNew = waterOld + waterUse;
    const month = monthKey(offset);

    const existing = await first<{ id: number }>(
      'SELECT id FROM dbo.UtilityReadings WHERE room_id = @roomId AND billing_month = @month',
      [
        ['roomId', sql.Int, roomId],
        ['month', sql.Char(7), month],
      ],
    );
    if (!existing) {
      await exec(
        `
          INSERT INTO dbo.UtilityReadings
            (room_id, billing_month, electric_old, electric_new, water_old, water_new, is_anomaly)
          VALUES
            (@room_id, @billing_month, @electric_old, @electric_new, @water_old, @water_new, @is_anomaly)
        `,
        [
          ['room_id', sql.Int, roomId],
          ['billing_month', sql.Char(7), month],
          ['electric_old', sql.Decimal(12, 2), electricOld],
          ['electric_new', sql.Decimal(12, 2), electricNew],
          ['water_old', sql.Decimal(12, 2), waterOld],
          ['water_new', sql.Decimal(12, 2), waterNew],
          ['is_anomaly', sql.Bit, isAnomaly],
        ],
      );
    }
    previousElectricUse = electricUse;
    previousWaterUse = waterUse;
  }
}

type InvoiceStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

interface InvoicePlan {
  status: InvoiceStatus;
  payRatio: number;
  method: 'CASH' | 'BANK_TRANSFER';
}

const invoicePlans: Record<string, Record<number, InvoicePlan>> = {
  A101: {
    '-2': { status: 'PAID', payRatio: 1, method: 'BANK_TRANSFER' },
    '-1': { status: 'PAID', payRatio: 1, method: 'BANK_TRANSFER' },
    '0': { status: 'PARTIAL', payRatio: 0.5, method: 'CASH' },
  },
  A102: {
    '-2': { status: 'PAID', payRatio: 1, method: 'CASH' },
    '-1': { status: 'PARTIAL', payRatio: 0.6, method: 'BANK_TRANSFER' },
    '0': { status: 'PAID', payRatio: 1, method: 'BANK_TRANSFER' },
  },
  A103: {
    '-2': { status: 'PAID', payRatio: 1, method: 'BANK_TRANSFER' },
    '-1': { status: 'PAID', payRatio: 1, method: 'CASH' },
    '0': { status: 'UNPAID', payRatio: 0, method: 'CASH' },
  },
  A201: {
    '-2': { status: 'PAID', payRatio: 1, method: 'CASH' },
    '-1': { status: 'UNPAID', payRatio: 0, method: 'BANK_TRANSFER' },
    '0': { status: 'UNPAID', payRatio: 0, method: 'BANK_TRANSFER' },
  },
};

async function ensureInvoice(
  contractId: number,
  roomId: number,
  roomCode: string,
  buildingConfig: BuildingConfig,
  monthlyRent: number,
  offset: number,
  confirmedBy: number,
): Promise<void> {
  const month = monthKey(offset);
  const existing = await first<{ id: number }>(
    'SELECT id FROM dbo.Invoices WHERE contract_id = @contractId AND billing_month = @month',
    [
      ['contractId', sql.Int, contractId],
      ['month', sql.Char(7), month],
    ],
  );
  if (existing) {
    return;
  }

  const reading = await first<{
    electric_old: number;
    electric_new: number;
    water_old: number;
    water_new: number;
  }>(
    `
      SELECT electric_old, electric_new, water_old, water_new
      FROM dbo.UtilityReadings
      WHERE room_id = @roomId AND billing_month = @month
    `,
    [
      ['roomId', sql.Int, roomId],
      ['month', sql.Char(7), month],
    ],
  );
  const electricUse = reading ? Number(reading.electric_new) - Number(reading.electric_old) : 0;
  const waterUse = reading ? Number(reading.water_new) - Number(reading.water_old) : 0;
  const roomFee = roundMoney(monthlyRent);
  const electricFee = roundMoney(electricUse * buildingConfig.electricRate);
  const waterFee = roundMoney(waterUse * buildingConfig.waterRate);
  const serviceFee = roundMoney(buildingConfig.serviceFee);
  const totalAmount = roundMoney(roomFee + electricFee + waterFee + serviceFee);
  const plan = invoicePlans[roomCode]?.[offset] ?? {
    status: 'UNPAID' as InvoiceStatus,
    payRatio: 0,
    method: 'CASH' as const,
  };
  const paidAmount =
    plan.status === 'PAID'
      ? totalAmount
      : plan.status === 'PARTIAL'
        ? roundMoney(totalAmount * plan.payRatio)
        : 0;

  const rows = await query<{ id: number }>(
    `
      INSERT INTO dbo.Invoices
        (contract_id, billing_month, room_fee, electric_fee, water_fee, service_fee,
         total_amount, paid_amount, status, due_date)
      OUTPUT INSERTED.id
      VALUES
        (@contract_id, @billing_month, @room_fee, @electric_fee, @water_fee, @service_fee,
         @total_amount, @paid_amount, @status, @due_date)
    `,
    [
      ['contract_id', sql.Int, contractId],
      ['billing_month', sql.Char(7), month],
      ['room_fee', sql.Decimal(12, 2), roomFee],
      ['electric_fee', sql.Decimal(12, 2), electricFee],
      ['water_fee', sql.Decimal(12, 2), waterFee],
      ['service_fee', sql.Decimal(12, 2), serviceFee],
      ['total_amount', sql.Decimal(12, 2), totalAmount],
      ['paid_amount', sql.Decimal(12, 2), paidAmount],
      ['status', sql.NVarChar(20), plan.status],
      ['due_date', sql.Date, dueDateFor(offset)],
    ],
  );
  const invoiceId = rows[0]?.id;
  if (!invoiceId) {
    throw new Error(`Could not create invoice for room ${roomCode}`);
  }

  if (paidAmount > 0) {
    const note =
      plan.status === 'PAID'
        ? `Thanh toán đủ hóa đơn kỳ ${month}`
        : `Thanh toán một phần hóa đơn kỳ ${month}`;
    await exec(
      `
        INSERT INTO dbo.Payments (invoice_id, amount, method, note, paid_at, confirmed_by)
        VALUES (@invoice_id, @amount, @method, @note, @paid_at, @confirmed_by)
      `,
      [
        ['invoice_id', sql.Int, invoiceId],
        ['amount', sql.Decimal(12, 2), paidAmount],
        ['method', sql.NVarChar(20), plan.method],
        ['note', sql.NVarChar(300), note],
        ['paid_at', sql.DateTime2, paymentDateFor(offset)],
        ['confirmed_by', sql.Int, confirmedBy],
      ],
    );
  }
}

interface SeedExpense {
  buildingKey: 'hoaBinh' | 'minhAnh';
  offset: number;
  day: number;
  title: string;
  category: 'MAINTENANCE' | 'ELECTRICITY' | 'WATER' | 'SALARY' | 'OTHER';
  amount: number;
  description: string;
}

const seedExpenses: SeedExpense[] = [
  {
    buildingKey: 'hoaBinh',
    offset: 0,
    day: 1,
    title: 'Lương nhân viên vệ sinh',
    category: 'SALARY',
    amount: 1200000,
    description: 'Trả lương tháng cho nhân viên vệ sinh khu Hòa Bình',
  },
  {
    buildingKey: 'hoaBinh',
    offset: 0,
    day: 5,
    title: 'Sửa chữa điều hòa phòng A103',
    category: 'MAINTENANCE',
    amount: 600000,
    description: 'Thay block và vệ sinh dàn lạnh',
  },
  {
    buildingKey: 'hoaBinh',
    offset: 0,
    day: 6,
    title: 'Chi phí điện khu vực chung',
    category: 'ELECTRICITY',
    amount: 350000,
    description: 'Điện hành lang, máy bơm nước và chiếu sáng',
  },
  {
    buildingKey: 'hoaBinh',
    offset: 0,
    day: 6,
    title: 'Chi phí nước khu vực chung',
    category: 'WATER',
    amount: 150000,
    description: 'Nước vệ sinh hành lang và tưới cây',
  },
  {
    buildingKey: 'hoaBinh',
    offset: -1,
    day: 1,
    title: 'Lương nhân viên vệ sinh',
    category: 'SALARY',
    amount: 1200000,
    description: 'Trả lương tháng cho nhân viên vệ sinh khu Hòa Bình',
  },
  {
    buildingKey: 'hoaBinh',
    offset: -1,
    day: 12,
    title: 'Bảo trì hệ thống cửa cổng',
    category: 'MAINTENANCE',
    amount: 450000,
    description: 'Thay bản lề và tra dầu khóa cổng chính',
  },
  {
    buildingKey: 'hoaBinh',
    offset: -1,
    day: 7,
    title: 'Chi phí điện khu vực chung',
    category: 'ELECTRICITY',
    amount: 320000,
    description: 'Điện hành lang và chiếu sáng sân',
  },
  {
    buildingKey: 'minhAnh',
    offset: 0,
    day: 1,
    title: 'Lương bảo vệ khu B',
    category: 'SALARY',
    amount: 800000,
    description: 'Trả lương tháng cho bảo vệ khu Minh Anh',
  },
  {
    buildingKey: 'minhAnh',
    offset: 0,
    day: 9,
    title: 'Thay khóa phòng B202',
    category: 'MAINTENANCE',
    amount: 300000,
    description: 'Thay khóa điện tử và kiểm tra đường dây',
  },
  {
    buildingKey: 'minhAnh',
    offset: -1,
    day: 1,
    title: 'Lương bảo vệ khu B',
    category: 'SALARY',
    amount: 800000,
    description: 'Trả lương tháng cho bảo vệ khu Minh Anh',
  },
  {
    buildingKey: 'minhAnh',
    offset: -1,
    day: 8,
    title: 'Chi phí điện khu vực chung',
    category: 'ELECTRICITY',
    amount: 180000,
    description: 'Điện hành lang khu B',
  },
];

async function ensureExpense(
  buildingId: number,
  expense: SeedExpense,
  createdBy: number,
): Promise<void> {
  const title = `${expense.title} - ${monthLabel(expense.offset)}`;
  const existing = await first<{ id: number }>(
    'SELECT id FROM dbo.Expenses WHERE building_id = @buildingId AND title = @title',
    [
      ['buildingId', sql.Int, buildingId],
      ['title', sql.NVarChar(200), title],
    ],
  );
  if (existing) {
    return;
  }
  await exec(
    `
      INSERT INTO dbo.Expenses (building_id, title, category, amount, expense_date, description, created_by)
      VALUES (@building_id, @title, @category, @amount, @expense_date, @description, @created_by)
    `,
    [
      ['building_id', sql.Int, buildingId],
      ['title', sql.NVarChar(200), title],
      ['category', sql.NVarChar(30), expense.category],
      ['amount', sql.Decimal(12, 2), expense.amount],
      ['expense_date', sql.Date, monthDay(expense.offset, expense.day)],
      ['description', sql.NVarChar(500), expense.description],
      ['created_by', sql.Int, createdBy],
    ],
  );
}

async function ensureAsset(
  roomId: number,
  name: string,
  category: 'TV' | 'AIR_CONDITIONER' | 'FRIDGE' | 'FURNITURE' | 'OTHER',
  quantity: number,
  condition: 'GOOD' | 'FAIR' | 'DAMAGED',
  note: string | null,
): Promise<void> {
  const existing = await first<{ id: number }>(
    'SELECT id FROM dbo.RoomAssets WHERE room_id = @roomId AND name = @name',
    [
      ['roomId', sql.Int, roomId],
      ['name', sql.NVarChar(150), name],
    ],
  );
  if (existing) {
    return;
  }
  await exec(
    `
      INSERT INTO dbo.RoomAssets (room_id, name, category, quantity, asset_condition, note)
      VALUES (@room_id, @name, @category, @quantity, @asset_condition, @note)
    `,
    [
      ['room_id', sql.Int, roomId],
      ['name', sql.NVarChar(150), name],
      ['category', sql.NVarChar(30), category],
      ['quantity', sql.Int, quantity],
      ['asset_condition', sql.NVarChar(30), condition],
      ['note', sql.NVarChar(500), note],
    ],
  );
}

async function ensureRoomAssets(roomId: number, room: SeedRoom): Promise<void> {
  const isMaintenance = room.status === 'MAINTENANCE';
  const isOccupied = room.status === 'OCCUPIED';
  await ensureAsset(
    roomId,
    'Tivi 43 inch',
    'TV',
    1,
    'GOOD',
    isOccupied ? 'Bàn giao kèm điều khiển' : null,
  );
  await ensureAsset(
    roomId,
    'Máy lạnh Daikin 1.5 HP',
    'AIR_CONDITIONER',
    1,
    isMaintenance ? 'DAMAGED' : 'GOOD',
    isMaintenance ? 'Đang chờ bảo trì' : 'Đã vệ sinh định kỳ',
  );
  await ensureAsset(
    roomId,
    'Bộ bàn ghế gỗ',
    'FURNITURE',
    room.max_occupants >= 3 ? 2 : 1,
    'GOOD',
    null,
  );
  if (room.room_code === 'A101' || room.room_code === 'A102' || room.room_code === 'B201') {
    await ensureAsset(roomId, 'Tủ lạnh mini Aqua', 'FRIDGE', 1, 'FAIR', 'Có vết xước nhỏ');
  }
  if (room.room_code === 'A202') {
    await ensureAsset(roomId, 'Quạt trần Panasonic', 'OTHER', 1, 'DAMAGED', 'Cánh quạt bị lệch');
  }
}

interface SeedIncident {
  roomCode: string;
  username: string;
  title: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  resolvedDaysAgo?: number;
}

const seedIncidents: SeedIncident[] = [
  {
    roomCode: 'A101',
    username: 'tenant',
    title: 'Rò rỉ nước dưới bồn rửa',
    description: 'Nước chảy chậm dưới chân tủ bếp, cần kiểm tra ống thoát.',
    priority: 'HIGH',
    status: 'OPEN',
  },
  {
    roomCode: 'A102',
    username: 'tenant2',
    title: 'Ổ cắm phòng bếp bị chập',
    description: 'Khi cắm nồi cơm điện có tiếng nổ nhỏ và mùi khét.',
    priority: 'MEDIUM',
    status: 'IN_PROGRESS',
  },
  {
    roomCode: 'A103',
    username: 'tenant3',
    title: 'Cửa phòng kêu cót két',
    description: 'Bản lề cửa chính bị khô dầu, mở ra kêu to.',
    priority: 'LOW',
    status: 'RESOLVED',
    resolvedDaysAgo: 5,
  },
  {
    roomCode: 'A201',
    username: 'tenant4',
    title: 'Điều hòa không mát',
    description: 'Máy lạnh chạy nhưng khí ra không lạnh, có thể thiếu gas.',
    priority: 'MEDIUM',
    status: 'OPEN',
  },
];

interface SeedNotification {
  userKey: 'tenant' | null;
  buildingKey: 'hoaBinh' | 'minhAnh' | null;
  title: string;
  content: string;
  isRead: boolean;
}

const seedNotifications: SeedNotification[] = [
  {
    userKey: null,
    buildingKey: null,
    title: 'Thông báo lịch thu tiền hàng tháng',
    content: 'Đề nghị quý cư dân thanh toán hóa đơn trước ngày 10 hàng tháng.',
    isRead: false,
  },
  {
    userKey: null,
    buildingKey: 'hoaBinh',
    title: 'Bảo trì hành lang tầng 1 khu Hòa Bình',
    content: 'Khu vực hành lang tầng 1 sẽ được sơn lại trong ngày cuối tuần.',
    isRead: false,
  },
  {
    userKey: null,
    buildingKey: 'minhAnh',
    title: 'Thay khóa cổng khu Minh Anh',
    content: 'Cổng chính khu B sẽ đổi sang khóa mới, đề nghị cư dân nhận chìa tại văn phòng.',
    isRead: true,
  },
  {
    userKey: 'tenant',
    buildingKey: null,
    title: 'Nhắc thanh toán hóa đơn phòng A101',
    content: 'Hóa đơn kỳ này của phòng A101 đã được thanh toán một phần, vui lòng hoàn tất phần còn lại.',
    isRead: false,
  },
];

async function main(): Promise<void> {
  const userIds = new Map<string, number>();
  for (const user of seedUsers) {
    const id = await ensureUser(user);
    userIds.set(user.username, id);
  }
  const landlordId = userIds.get('landlord');
  const tenantId = userIds.get('tenant');
  if (!landlordId || !tenantId) {
    throw new Error('Seed users were not created');
  }

  const buildingIds: Record<'hoaBinh' | 'minhAnh', number> = {
    hoaBinh: await ensureBuilding(
      'Nhà trọ Hòa Bình',
      '123 Đường Nguyễn Văn Cừ, Quận 5, TP.HCM',
      landlordId,
      3,
    ),
    minhAnh: await ensureBuilding(
      'Nhà trọ Minh Anh',
      '45/7 Đường Lê Văn Việt, TP. Thủ Đức, TP.HCM',
      landlordId,
      3,
    ),
  };

  for (const buildingKey of ['hoaBinh', 'minhAnh'] as const) {
    for (const service of buildingConfigs[buildingKey].services) {
      await ensureService(buildingIds[buildingKey], service);
    }
  }

  const roomIds = new Map<string, number>();
  for (const room of seedRooms) {
    const id = await ensureRoom(buildingIds[room.buildingKey], room);
    roomIds.set(room.room_code, id);
  }

  const today = new Date();
  const contractSeeds: SeedContract[] = [
    {
      roomCode: 'A101',
      username: 'tenant',
      start_date: addDays(today, -160),
      end_date: addDays(today, 12),
      deposit: 2500000,
      monthly_rent: 2500000,
      status: 'EXPIRING',
    },
    {
      roomCode: 'A102',
      username: 'tenant2',
      start_date: addDays(today, -120),
      end_date: addDays(today, 95),
      deposit: 2500000,
      monthly_rent: 2500000,
      status: 'ACTIVE',
    },
    {
      roomCode: 'A103',
      username: 'tenant3',
      start_date: addDays(today, -95),
      end_date: addDays(today, 185),
      deposit: 2800000,
      monthly_rent: 2800000,
      status: 'ACTIVE',
    },
    {
      roomCode: 'A201',
      username: 'tenant4',
      start_date: addDays(today, -75),
      end_date: addDays(today, 55),
      deposit: 3000000,
      monthly_rent: 3000000,
      status: 'ACTIVE',
    },
  ];

  const contracts = new Map<
    string,
    { id: number; roomId: number; monthlyRent: number; buildingKey: 'hoaBinh' | 'minhAnh' }
  >();
  for (const contract of contractSeeds) {
    const roomId = roomIds.get(contract.roomCode);
    const userTenantId = userIds.get(contract.username);
    if (!roomId || !userTenantId) {
      throw new Error(`Missing room or tenant for contract ${contract.roomCode}`);
    }
    const id = await ensureContract(roomId, userTenantId, contract);
    const roomSeed = seedRooms.find((room) => room.room_code === contract.roomCode);
    contracts.set(contract.roomCode, {
      id,
      roomId,
      monthlyRent: contract.monthly_rent,
      buildingKey: roomSeed?.buildingKey ?? 'hoaBinh',
    });
  }

  for (const [roomCode, profile] of Object.entries(utilityProfiles)) {
    const roomId = roomIds.get(roomCode);
    if (roomId) {
      await ensureUtilityReadings(roomId, profile);
    }
  }

  for (const [roomCode, contract] of contracts.entries()) {
    const config = buildingConfigs[contract.buildingKey];
    for (const offset of [-2, -1, 0]) {
      await ensureInvoice(
        contract.id,
        contract.roomId,
        roomCode,
        config,
        contract.monthlyRent,
        offset,
        landlordId,
      );
    }
  }

  for (const expense of seedExpenses) {
    await ensureExpense(buildingIds[expense.buildingKey], expense, landlordId);
  }

  for (const room of seedRooms) {
    const roomId = roomIds.get(room.room_code);
    if (roomId) {
      await ensureRoomAssets(roomId, room);
    }
  }

  for (const incident of seedIncidents) {
    const roomId = roomIds.get(incident.roomCode);
    const incidentTenantId = userIds.get(incident.username);
    if (!roomId || !incidentTenantId) {
      continue;
    }
    const existing = await first<{ id: number }>(
      'SELECT id FROM dbo.Incidents WHERE room_id = @roomId AND title = @title',
      [
        ['roomId', sql.Int, roomId],
        ['title', sql.NVarChar(200), incident.title],
      ],
    );
    if (!existing) {
      await exec(
        `
          INSERT INTO dbo.Incidents
            (room_id, tenant_id, title, description, priority, status, resolved_at)
          VALUES
            (@room_id, @tenant_id, @title, @description, @priority, @status, @resolved_at)
        `,
        [
          ['room_id', sql.Int, roomId],
          ['tenant_id', sql.Int, incidentTenantId],
          ['title', sql.NVarChar(200), incident.title],
          ['description', sql.NVarChar(1000), incident.description],
          ['priority', sql.NVarChar(20), incident.priority],
          ['status', sql.NVarChar(20), incident.status],
          [
            'resolved_at',
            sql.DateTime2,
            incident.resolvedDaysAgo !== undefined ? addDays(today, -incident.resolvedDaysAgo) : null,
          ],
        ],
      );
    }
  }

  for (const notification of seedNotifications) {
    const targetUserId = notification.userKey ? (userIds.get(notification.userKey) ?? null) : null;
    const targetBuildingId = notification.buildingKey
      ? (buildingIds[notification.buildingKey] ?? null)
      : null;
    const existing = await first<{ id: number }>(
      `
        SELECT id FROM dbo.Notifications
        WHERE title = @title
          AND ISNULL(user_id, 0) = ISNULL(@userId, 0)
          AND ISNULL(building_id, 0) = ISNULL(@buildingId, 0)
      `,
      [
        ['title', sql.NVarChar(200), notification.title],
        ['userId', sql.Int, targetUserId],
        ['buildingId', sql.Int, targetBuildingId],
      ],
    );
    if (!existing) {
      await exec(
        `
          INSERT INTO dbo.Notifications (user_id, building_id, title, content, is_read)
          VALUES (@user_id, @building_id, @title, @content, @is_read)
        `,
        [
          ['user_id', sql.Int, targetUserId],
          ['building_id', sql.Int, targetBuildingId],
          ['title', sql.NVarChar(200), notification.title],
          ['content', sql.NVarChar(1000), notification.content],
          ['is_read', sql.Bit, notification.isRead],
        ],
      );
    }
  }

  console.log('Seed completed');
}

try {
  await main();
} finally {
  await pool.close();
}
