import { env } from '../config/env.js';
import {
  findAnomalousReadings,
  findAvailableRooms,
  findExpiringContracts,
  findOpenIncidentList,
  findOverdueInvoices,
  getMonthlyExpenses,
  getMonthlyRevenue,
  getOpenIncidentsCount,
  getOutstandingDebt,
  getRoomStats,
  getUtilityAnomalyCount,
  type AnomalousReadingRecord,
  type AvailableRoomRecord,
  type ExpiringContractRecord,
  type OpenIncidentRecord,
  type OverdueInvoiceRecord,
} from '../repositories/dashboard.repository.js';
import type { AuthUser } from '../types/auth.js';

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

export async function getDashboardSummary(user: AuthUser): Promise<DashboardSummary> {
  const ownerId = scopeOwnerId(user);
  const month = currentMonth();

  const [
    roomStats,
    monthlyRevenue,
    monthlyExpenses,
    outstandingDebt,
    openIncidents,
    utilityAnomalies,
    expiringContracts,
  ] = await Promise.all([
    getRoomStats(ownerId),
    getMonthlyRevenue(month, ownerId),
    getMonthlyExpenses(month, ownerId),
    getOutstandingDebt(ownerId),
    getOpenIncidentsCount(ownerId),
    getUtilityAnomalyCount(ownerId),
    findExpiringContracts(ownerId),
  ]);

  const totalRooms = Number(roomStats.total_rooms);
  const occupiedRooms = Number(roomStats.occupied_rooms);
  const availableRooms = Number(roomStats.available_rooms);
  const maintenanceRooms = Number(roomStats.maintenance_rooms);
  const monthlyProfit = roundRate(monthlyRevenue - monthlyExpenses);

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
