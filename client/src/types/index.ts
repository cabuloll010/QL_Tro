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
  ENDED = 'ENDED',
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

export enum ExpenseCategory {
  MAINTENANCE = 'MAINTENANCE',
  ELECTRICITY = 'ELECTRICITY',
  WATER = 'WATER',
  SALARY = 'SALARY',
  OTHER = 'OTHER',
}

export enum AssetCategory {
  TV = 'TV',
  AIR_CONDITIONER = 'AIR_CONDITIONER',
  FRIDGE = 'FRIDGE',
  FURNITURE = 'FURNITURE',
  OTHER = 'OTHER',
}

export enum AssetCondition {
  GOOD = 'GOOD',
  FAIR = 'FAIR',
  DAMAGED = 'DAMAGED',
}

export interface User {
  id: number;
  username: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  cccd?: string | null;
  role: UserRole;
  is_active?: boolean;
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
  phone?: string;
  email?: string;
  cccd?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterResponse {
  user: User;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ForgotPasswordResponse {
  message: string;
  expires_in_minutes: number;
  dev_reset_code?: string;
}

export interface ResetPasswordPayload {
  email: string;
  code: string;
  new_password: string;
}

export interface ResetPasswordResponse {
  message: string;
}

export interface Building {
  id: number;
  name: string;
  address: string;
  owner_id?: number;
  owner_name?: string;
  total_floors: number;
  created_at?: string;
}

export interface CreateBuildingPayload {
  name: string;
  address: string;
  total_floors: number;
  owner_id?: number;
}

export interface Room {
  id: number;
  building_id: number;
  building_name?: string;
  floor: number;
  room_code: string;
  price: number;
  area?: number | null;
  max_occupants?: number;
  status: RoomStatus;
  description?: string | null;
  building_address?: string;
  owner_name?: string;
  owner_phone?: string | null;
  owner_email?: string | null;
}

export interface RoomPayload {
  building_id: number;
  floor: number;
  room_code: string;
  price: number;
  area?: number | null;
  max_occupants?: number;
  status: RoomStatus;
  description?: string | null;
}

export interface RoomAsset {
  id: number;
  room_id: number;
  name: string;
  category: AssetCategory;
  quantity: number;
  condition: AssetCondition;
  note: string | null;
  created_at?: string;
}

export interface RoomAssetPayload {
  name: string;
  category: AssetCategory;
  quantity: number;
  condition: AssetCondition;
  note?: string | null;
}

export interface Expense {
  id: number;
  building_id: number;
  building_name?: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  description: string | null;
  created_by?: number | null;
  created_by_name?: string | null;
  created_at?: string;
}

export interface ExpensePayload {
  building_id: number;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  description?: string | null;
}

export interface TenantSummary {
  id: number;
  username?: string;
  full_name: string;
  phone: string | null;
  email: string | null;
}

export interface Contract {
  id: number;
  room_id: number;
  room_code?: string;
  building_id?: number;
  building_name?: string;
  tenant_id: number;
  tenant_name?: string;
  tenant_username?: string;
  start_date: string;
  end_date: string;
  deposit: number;
  monthly_rent: number;
  status: ContractStatus;
  created_at?: string;
}

export interface CreateContractPayload {
  room_id: number;
  tenant_id: number;
  start_date: string;
  end_date: string;
  deposit: number;
  monthly_rent: number;
}

export interface RenewContractPayload {
  end_date: string;
}

export interface ServiceConfig {
  id: number;
  building_id: number;
  building_name?: string;
  name: string;
  unit: string;
  unit_price: number;
  is_mandatory: boolean;
}

export interface ServiceConfigPayload {
  building_id: number;
  name: string;
  unit: string;
  unit_price: number;
  is_mandatory?: boolean;
}

export interface UtilityReading {
  id: number;
  room_id: number;
  room_code?: string;
  building_id?: number;
  building_name?: string;
  billing_month: string;
  electric_old: number;
  electric_new: number;
  water_old: number;
  water_new: number;
  electric_consumption?: number;
  water_consumption?: number;
  is_anomaly: boolean;
  recorded_at?: string;
}

export interface CreateUtilityReadingPayload {
  room_id: number;
  billing_month: string;
  electric_old: number;
  electric_new: number;
  water_old: number;
  water_new: number;
}

export interface PaymentRecord {
  id: number;
  invoice_id: number;
  amount: number;
  method: PaymentMethod;
  note?: string | null;
  paid_at: string;
  confirmed_by?: number | null;
  confirmed_by_name?: string | null;
}

export interface Invoice {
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
  due_date?: string | null;
  created_at?: string;
  room_id: number;
  room_code?: string;
  building_id?: number;
  building_name?: string;
  tenant_id?: number;
  tenant_name?: string;
  tenant_username?: string;
}

export interface GenerateInvoicesPayload {
  billing_month: string;
  building_id?: number;
}

export interface GenerateInvoicesResponse {
  billing_month: string;
  created_count: number;
  skipped_count: number;
  invoices: Invoice[];
}

export interface RecordPaymentPayload {
  amount: number;
  method: PaymentMethod;
  note?: string;
}

export interface Incident {
  id: number;
  room_id: number;
  room_code?: string;
  building_id?: number;
  building_name?: string;
  tenant_id?: number;
  tenant_name?: string;
  tenant_username?: string;
  title: string;
  description: string | null;
  priority: IncidentPriority;
  status: IncidentStatus;
  created_at: string;
  resolved_at?: string | null;
}

export interface CreateIncidentPayload {
  room_id: number;
  title: string;
  description?: string | null;
  priority?: IncidentPriority;
  tenant_id?: number;
}

export interface NotificationItem {
  id: number;
  user_id: number | null;
  user_name?: string | null;
  building_id: number | null;
  building_name?: string | null;
  title: string;
  content: string | null;
  is_read: boolean;
  created_at: string;
}

export interface CreateNotificationPayload {
  title: string;
  content?: string | null;
  user_id?: number;
  building_id?: number;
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

export interface ExpiringContract {
  id: number;
  room_id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  tenant_id: number;
  tenant_name: string;
  start_date: string;
  end_date: string;
  monthly_rent: number;
  status: ContractStatus;
  days_remaining: number;
}

export interface RevenueHistoryPoint {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface RevenueForecast {
  month: string;
  predicted_revenue: number;
  average_revenue: number;
  based_on_months: string[];
}

export interface DashboardSummary {
  current_month: string;
  total_rooms: number;
  occupied_rooms: number;
  available_rooms: number;
  maintenance_rooms: number;
  occupancy_rate: number;
  monthly_revenue: number;
  monthly_expenses: number;
  monthly_profit: number;
  outstanding_debt: number;
  open_incidents: number;
  utility_anomalies: number;
  expiring_contracts: ExpiringContract[];
  revenue_history: RevenueHistoryPoint[];
  revenue_forecast: RevenueForecast;
}

export interface AssistantAvailableRoom {
  id: number;
  room_code: string;
  building_id: number;
  building_name: string;
  floor: number;
  price: number;
  area?: number | null;
  max_occupants: number;
}

export interface AssistantOverdueInvoice {
  id: number;
  billing_month: string;
  room_code: string;
  building_name: string;
  tenant_name: string;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  due_date?: string | null;
  status: InvoiceStatus | string;
}

export interface AssistantAnomalyReading {
  id: number;
  room_code: string;
  building_name: string;
  billing_month: string;
  electric_consumption: number;
  water_consumption: number;
}

export interface AssistantOpenIncident {
  id: number;
  room_code: string;
  building_name: string;
  title: string;
  priority: IncidentPriority | string;
  status: IncidentStatus | string;
  created_at: string;
}

export interface AssistantData {
  summary: DashboardSummary;
  available_rooms: AssistantAvailableRoom[];
  overdue_invoices: AssistantOverdueInvoice[];
  unpaid_invoices: AssistantOverdueInvoice[];
  utility_anomalies: AssistantAnomalyReading[];
  open_incidents: AssistantOpenIncident[];
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AssistantQueryPayload {
  question: string;
}

export interface AssistantQueryResponse {
  answer: string;
  used_ai: boolean;
  data: AssistantData;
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
  | 'expenses'
  | 'incidents'
  | 'notifications';
