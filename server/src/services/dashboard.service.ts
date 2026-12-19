import { env } from '../config/env.js';
import {
  findAnomalousReadings,
  findAvailableRooms,
  findExpiringContracts,
  findOpenIncidentList,
  findOverdueInvoices,
  getExpensesByMonthRange,
  getMonthlyExpenses,
  getMonthlyRevenue,
  getOpenIncidentsCount,
  getOutstandingDebt,
  getRevenueByMonthRange,
  getRoomStats,
  getUtilityAnomalyCount,
  type AnomalousReadingRecord,
  type AvailableRoomRecord,
  type ExpiringContractRecord,
  type OpenIncidentRecord,
  type OverdueInvoiceRecord,
} from '../repositories/dashboard.repository.js';
import type { AuthUser } from '../types/auth.js';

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
  expiring_contracts: ExpiringContractRecord[];
  revenue_history: RevenueHistoryPoint[];
  revenue_forecast: RevenueForecast;
}

export interface AssistantData {
  summary: Omit<DashboardSummary, 'expiring_contracts'> & {
    expiring_contracts: ExpiringContractRecord[];
  };
  available_rooms: AvailableRoomRecord[];
  overdue_invoices: OverdueInvoiceRecord[];
  utility_anomalies: AnomalousReadingRecord[];
  open_incidents: OpenIncidentRecord[];
}

export interface AssistantResult {
  answer: string;
  used_ai: boolean;
  data: AssistantData;
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function roundRate(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function scopeOwnerId(user: AuthUser): number | undefined {
  return user.role === 'LANDLORD' ? user.id : undefined;
}

function shiftBillingMonth(month: string, offset: number): string {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthStartDate(month: string): Date {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  return new Date(Date.UTC(year, monthNumber - 1, 1));
}

export async function getDashboardSummary(user: AuthUser): Promise<DashboardSummary> {
  const ownerId = scopeOwnerId(user);
  const month = currentMonth();
  const historyMonths = Array.from({ length: 6 }, (_, index) =>
    shiftBillingMonth(month, index - 5),
  );
  const startMonth = historyMonths[0] ?? month;
  const endDate = monthStartDate(shiftBillingMonth(month, 1));

  const [
    roomStats,
    monthlyRevenue,
    monthlyExpenses,
    outstandingDebt,
    openIncidents,
    utilityAnomalies,
    expiringContracts,
    revenueRows,
    expenseRows,
  ] = await Promise.all([
    getRoomStats(ownerId),
    getMonthlyRevenue(month, ownerId),
    getMonthlyExpenses(month, ownerId),
    getOutstandingDebt(ownerId),
    getOpenIncidentsCount(ownerId),
    getUtilityAnomalyCount(ownerId),
    findExpiringContracts(ownerId),
    getRevenueByMonthRange(startMonth, month, ownerId),
    getExpensesByMonthRange(monthStartDate(startMonth), endDate, ownerId),
  ]);

  const totalRooms = Number(roomStats.total_rooms);
  const occupiedRooms = Number(roomStats.occupied_rooms);
  const availableRooms = Number(roomStats.available_rooms);
  const maintenanceRooms = Number(roomStats.maintenance_rooms);
  const monthlyProfit = roundRate(monthlyRevenue - monthlyExpenses);

  const revenueByMonth = new Map(
    revenueRows.map((row) => [String(row.billing_month).trim(), Number(row.revenue)]),
  );
  const expensesByMonth = new Map(
    expenseRows.map((row) => [String(row.billing_month).trim(), Number(row.expenses)]),
  );
  const revenueHistory: RevenueHistoryPoint[] = historyMonths.map((historyMonth) => {
    const revenue = revenueByMonth.get(historyMonth) ?? 0;
    const expenses = expensesByMonth.get(historyMonth) ?? 0;
    return {
      month: historyMonth,
      revenue,
      expenses,
      profit: roundRate(revenue - expenses),
    };
  });
  const forecastBasis = revenueHistory.filter((point) => point.revenue > 0).slice(-3);
  const averageRevenue =
    forecastBasis.length > 0
      ? roundRate(
          forecastBasis.reduce((sum, point) => sum + point.revenue, 0) / forecastBasis.length,
        )
      : 0;

  return {
    current_month: month,
    total_rooms: totalRooms,
    occupied_rooms: occupiedRooms,
    available_rooms: availableRooms,
    maintenance_rooms: maintenanceRooms,
    occupancy_rate: totalRooms > 0 ? roundRate((occupiedRooms / totalRooms) * 100) : 0,
    monthly_revenue: monthlyRevenue,
    monthly_expenses: monthlyExpenses,
    monthly_profit: monthlyProfit,
    outstanding_debt: outstandingDebt,
    open_incidents: openIncidents,
    utility_anomalies: utilityAnomalies,
    expiring_contracts: expiringContracts,
    revenue_history: revenueHistory,
    revenue_forecast: {
      month: shiftBillingMonth(month, 1),
      predicted_revenue: averageRevenue,
      average_revenue: averageRevenue,
      based_on_months: forecastBasis.map((point) => point.month),
    },
  };
}

function buildFallbackAnswer(data: AssistantData): string {
  const { summary } = data;
  const availableCodes = data.available_rooms.map((room) => room.room_code);
  return [
    `Tóm tắt hiện tại (tháng ${summary.current_month}):`,
    `- Phòng: ${summary.occupied_rooms}/${summary.total_rooms} đang thuê (tỷ lệ lấp đầy ${summary.occupancy_rate}%), ${summary.available_rooms} phòng trống.`,
    `- Doanh thu tháng: ${summary.monthly_revenue}; chi phí: ${summary.monthly_expenses}; lợi nhuận: ${summary.monthly_profit}; công nợ còn lại: ${summary.outstanding_debt}.`,
    `- Nợ quá hạn: ${data.overdue_invoices.length} hóa đơn; sự cố đang mở: ${summary.open_incidents}; chỉ số điện nước bất thường: ${summary.utility_anomalies}.`,
    `- Hợp đồng sắp hết hạn trong 30 ngày: ${summary.expiring_contracts.length}.`,
    `- Dự báo doanh thu tháng ${summary.revenue_forecast.month}: ${summary.revenue_forecast.predicted_revenue} (trung bình ${summary.revenue_forecast.based_on_months.length} tháng gần nhất có hóa đơn).`,
    availableCodes.length > 0 ? `- Phòng trống: ${availableCodes.join(', ')}.` : '- Hiện không có phòng trống.',
  ].join('\n');
}

async function callDeepSeek(question: string, data: AssistantData): Promise<string> {
  const apiKey = env.deepseekApiKey?.trim();
  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY is not configured');
  }

  const response = await fetch(env.deepseekApiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: env.deepseekModel,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'Bạn là trợ lý quản lý nhà trọ. Chỉ sử dụng dữ liệu thực tế trong JSON được cung cấp, không bịa số liệu. Trả lời ngắn gọn bằng tiếng Việt, nêu rõ số liệu liên quan.',
        },
        {
          role: 'user',
          content: `Câu hỏi: ${question}\n\nDữ liệu thực tế (JSON):\n${JSON.stringify(data)}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error(`DeepSeek API returned status ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('DeepSeek API returned an empty response');
  }
  return content;
}

export async function askAssistant(user: AuthUser, question: string): Promise<AssistantResult> {
  const ownerId = scopeOwnerId(user);
  const [summary, availableRooms, overdueInvoices, anomalousReadings, openIncidents] =
    await Promise.all([
      getDashboardSummary(user),
      findAvailableRooms(ownerId),
      findOverdueInvoices(ownerId),
      findAnomalousReadings(ownerId),
      findOpenIncidentList(ownerId),
    ]);

  const data: AssistantData = {
    summary,
    available_rooms: availableRooms,
    overdue_invoices: overdueInvoices,
    utility_anomalies: anomalousReadings,
    open_incidents: openIncidents,
  };

  const fallbackAnswer = buildFallbackAnswer(data);

  if (!env.deepseekApiKey?.trim()) {
    return { answer: fallbackAnswer, used_ai: false, data };
  }

  try {
    const answer = await callDeepSeek(question, data);
    return { answer, used_ai: true, data };
  } catch (error) {
    console.error('DeepSeek assistant call failed:', error instanceof Error ? error.message : error);
    return { answer: fallbackAnswer, used_ai: false, data };
  }
}
