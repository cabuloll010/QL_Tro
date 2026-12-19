export enum UserRole {
  ADMIN = 'ADMIN',
  LANDLORD = 'LANDLORD',
  TENANT = 'TENANT',
}

export enum RoomStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  MAINTENANCE = 'MAINTENANCE',
}

export enum ContractStatus {
  ACTIVE = 'ACTIVE',
  EXPIRING = 'EXPIRING',
  EXPIRED = 'EXPIRED',
  TERMINATED = 'TERMINATED',
}

export enum InvoiceStatus {
  UNPAID = 'UNPAID',
  PARTIAL = 'PARTIAL',
  PAID = 'PAID',
}

export enum PaymentMethod {
  CASH = 'CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
}

export enum IncidentPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum IncidentStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
}

export enum NotificationScope {
  ALL = 'ALL',
  BUILDING = 'BUILDING',
  TENANT = 'TENANT',
}

export interface User {
  id: string;
  username: string;
  full_name: string;
  phone: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  password: string;
  full_name: string;
  phone: string;
  email: string;
}

export interface AuthResponse {
  access_token: string;
  token_type?: string;
  user: User;
}

export interface Building {
  id: string;
  name: string;
  address: string;
  total_floors: number;
  total_rooms?: number;
  occupied_rooms?: number;
}

export interface CreateBuildingPayload {
  name: string;
  address: string;
  total_floors: number;
}

export interface Room {
  id: string;
  building_id: string;
  building_name?: string;
  floor: number;
  code: string;
  area?: number;
  price: number;
  capacity?: number;
  status: RoomStatus;
  tenant_name?: string | null;
  note?: string | null;
}

export interface RoomPayload {
  building_id: string;
  floor: number;
  code: string;
  area?: number;
  price: number;
  capacity?: number;
  status: RoomStatus;
  note?: string;
}

export interface TenantSummary {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  username?: string;
}

export interface Contract {
  id: string;
  room_id: string;
  room_code?: string;
  building_name?: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_phone?: string;
  start_date: string;
  end_date: string;
  deposit: number;
  monthly_rent: number;
  status: ContractStatus;
  notes?: string | null;
}

export interface CreateContractPayload {
  room_id: string;
  tenant_id: string;
  start_date: string;
  end_date: string;
  deposit: number;
  monthly_rent: number;
  notes?: string;
}

export interface RenewContractPayload {
  new_end_date: string;
  new_monthly_rent?: number;
}

export interface TerminateContractPayload {
  termination_date: string;
  reason?: string;
  refund_deposit?: number;
}

export interface ServiceConfig {
  id: string;
  name: string;
  code?: string;
  unit: string;
  unit_price: number;
  is_active: boolean;
  description?: string;
}

export interface ServiceConfigPayload {
  name: string;
  unit: string;
  unit_price: number;
  is_active?: boolean;
  description?: string;
}

export interface UtilityReading {
  id: string;
  room_id: string;
  room_code?: string;
  building_name?: string;
  billing_month: string; // YYYY-MM
  electric_old: number;
  electric_new: number;
  water_old: number;
  water_new: number;
  electric_usage?: number;
  water_usage?: number;
  is_anomaly: boolean;
  anomaly_reason?: string | null;
  recorded_at?: string;
}

export interface CreateUtilityReadingPayload {
  room_id: string;
  billing_month: string;
  electric_old: number;
  electric_new: number;
  water_old: number;
  water_new: number;
}

export interface PaymentRecord {
  id: string;
  invoice_id: string;
  amount: number;
  method: PaymentMethod;
  paid_at: string;
  note?: string | null;
}

export interface Invoice {
  id: string;
  invoice_code?: string;
  room_id: string;
  room_code?: string;
  building_name?: string;
  tenant_id?: string;
  tenant_name?: string;
  billing_month: string;
  room_fee: number;
  electric_fee: number;
  water_fee: number;
  service_fee: number;
  total_amount: number;
  paid_amount: number;
  status: InvoiceStatus;
  due_date?: string;
  issued_at?: string;
  payments?: PaymentRecord[];
}

export interface GenerateInvoicesPayload {
  billing_month: string;
  building_id?: string;
}

export interface RecordPaymentPayload {
  amount: number;
  method: PaymentMethod;
  note?: string;
}

export interface Incident {
  id: string;
  room_id?: string;
  room_code?: string;
  building_name?: string;
  reporter_name?: string;
  title: string;
  description: string;
  priority: IncidentPriority;
  status: IncidentStatus;
  created_at: string;
  updated_at?: string;
}

export interface CreateIncidentPayload {
  room_id?: string;
  title: string;
  description: string;
  priority: IncidentPriority;
}

export interface NotificationItem {
  id: string;
  title: string;
  content: string;
  scope: NotificationScope;
  building_id?: string | null;
  building_name?: string | null;
  tenant_id?: string | null;
  tenant_name?: string | null;
  sender_name?: string | null;
  created_at: string;
  is_read?: boolean;
}

export interface CreateNotificationPayload {
  title: string;
  content: string;
  scope: NotificationScope;
  building_id?: string;
  tenant_id?: string;
}

export interface MonthlyRevenuePoint {
  month: string; // e.g. "2026-07" or "T7/2026"
  revenue: number;
  collected?: number;
  debt?: number;
}

export interface DashboardAlert {
  id: string;
  type: 'EXPIRING_CONTRACT' | 'UTILITY_ANOMALY' | 'OVERDUE_INVOICE';
  title: string;
  description: string;
  room_code?: string;
  severity: 'WARNING' | 'CRITICAL';
  metric?: string;
  date?: string;
}

export interface DashboardSummary {
  total_rooms: number;
  occupied_rooms: number;
  monthly_revenue: number;
  total_debt: number;
  revenue_history: MonthlyRevenuePoint[];
  alerts: DashboardAlert[];
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AssistantQueryPayload {
  question: string;
  context_month?: string;
}

export interface AssistantQueryResponse {
  answer: string;
  sources?: string[];
  generated_at?: string;
}

export interface MyRoomOverview {
  contract: Contract | null;
  room: Room | null;
  latest_invoice: Invoice | null;
  latest_utility: UtilityReading | null;
  recent_incidents: Incident[];
  recent_notifications: NotificationItem[];
}

export type AppRoute =
  | 'dashboard'
  | 'my-room'
  | 'rooms'
  | 'contracts'
  | 'utilities'
  | 'invoices'
  | 'incidents'
  | 'notifications';
