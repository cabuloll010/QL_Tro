import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  CalendarClock,
  DoorClosed,
  Home,
  Loader2,
  RefreshCw,
  Send,
  TrendingUp,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { getErrorMessage } from '@/src/services/api';
import { dashboardService } from '@/src/services/dashboard.service';
import type { AssistantMessage, DashboardAlert, DashboardSummary } from '@/src/types';
import {
  formatBillingMonth,
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrentBillingMonth,
} from '@/src/utils/format';

const SUGGESTED_QUESTIONS = [
  'Phòng nào đang quá hạn thanh toán tháng này?',
  'Tóm tắt các phòng có điện nước tăng bất thường >30%.',
  'Hợp đồng nào sắp hết hạn trong 30 ngày tới?',
];

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Assistant state
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await dashboardService.getSummary();
      setSummary(data);
    } catch (err) {
      setError(err);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleAsk = async (rawQuestion?: string) => {
    const trimmed = (rawQuestion ?? question).trim();
    if (!trimmed || asking) return;

    setAssistantError(null);
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setAsking(true);

    try {
      const response = await dashboardService.askAssistant({ question: trimmed });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: response.answer,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setAssistantError(
        getErrorMessage(err, 'Không thể gửi câu hỏi tới trợ lý AI.')
      );
    } finally {
      setAsking(false);
    }
  };

  const alerts = useMemo<DashboardAlert[]>(() => {
    if (!summary) return [];
    const items: DashboardAlert[] = [];
    summary.expiring_contracts.forEach((contract) => {
      items.push({
        id: `expiring-${contract.id}`,
        type: 'EXPIRING_CONTRACT',
        title: `Hợp đồng phòng ${contract.room_code} sắp hết hạn`,
        description: `${contract.tenant_name} · ${contract.building_name} · hết hạn ${formatDate(contract.end_date)}`,
        room_code: contract.room_code,
        severity: contract.days_remaining <= 7 ? 'CRITICAL' : 'WARNING',
        metric: `Còn ${contract.days_remaining} ngày`,
        date: contract.end_date,
      });
    });
    if (summary.utility_anomalies > 0) {
      items.push({
        id: 'utility-anomalies',
        type: 'UTILITY_ANOMALY',
        title: 'Chỉ số điện nước bất thường',
        description: `${summary.utility_anomalies} bản ghi tiêu thụ điện/nước tăng hơn 30% so với kỳ trước.`,
        severity: 'WARNING',
        metric: `${summary.utility_anomalies} bản ghi`,
      });
    }
    return items;
  }, [summary]);

  const currentMonth = summary?.current_month || getCurrentBillingMonth();
  const revenueHistory = summary?.revenue_history ?? [];
  const maxChartValue = Math.max(
    1,
    ...revenueHistory.flatMap((point) => [point.revenue, point.expenses]),
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">
            Theo dõi tỷ lệ lấp đầy, doanh thu, công nợ và các cảnh báo vận hành.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-700">
            Kỳ {currentMonth}
          </span>
          <button
            type="button"
            onClick={() => void loadSummary()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      {/* KPI Row */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
              <div className="mt-4 h-7 w-32 animate-pulse rounded bg-slate-100" />
              <div className="mt-2 h-3.5 w-20 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          error={error}
          title="Chưa kết nối được API tổng quan"
          endpointHint="GET /api/dashboard/summary"
          onRetry={() => void loadSummary()}
        />
      ) : !summary ? (
        <EmptyState
          title="Chưa có dữ liệu tổng quan"
          description="Khi backend trả dữ liệu cho kỳ báo cáo này, các chỉ số KPI và biểu đồ sẽ hiển thị tại đây."
          actionLabel="Tải lại"
          onAction={() => void loadSummary()}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Tổng phòng</span>
                <Home className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatNumber(summary.total_rooms)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Trống {summary.available_rooms} · Bảo trì {summary.maintenance_rooms}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Đang thuê</span>
                <DoorClosed className="h-4 w-4 text-sky-600" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatNumber(summary.occupied_rooms)}
              </p>
              <p className="mt-1 text-xs text-sky-700 font-medium tabular-nums">
                Tỷ lệ lấp đầy {summary.occupancy_rate}%
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Doanh thu tháng</span>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(summary.monthly_revenue)}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                Kỳ {summary.current_month}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Công nợ</span>
                <Wallet className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(summary.outstanding_debt)}
              </p>
              <p className="mt-1 text-xs text-amber-700 font-medium">
                Khoản chưa thu hồi
              </p>
            </div>
          </div>

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Kết quả kinh doanh kỳ {summary.current_month}
                </h2>
                <p className="text-xs text-slate-500">
                  Lợi nhuận = Doanh thu đã thu − Chi phí phát sinh trong kỳ.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500">
                Doanh thu − Chi phí = Lợi nhuận
              </span>
            </div>
            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex items-center justify-between text-emerald-700">
                  <span className="text-sm font-medium">Doanh thu</span>
                  <TrendingUp className="h-4 w-4" />
                </div>
                <p className="mt-2 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(summary.monthly_revenue)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Tiền đã thu từ hóa đơn trong kỳ</p>
              </div>
              <span className="hidden font-mono text-xl font-semibold text-slate-400 sm:block" aria-hidden="true">
                −
              </span>
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                <div className="flex items-center justify-between text-amber-700">
                  <span className="text-sm font-medium">Chi phí</span>
                  <Wallet className="h-4 w-4" />
                </div>
                <p className="mt-2 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(summary.monthly_expenses)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Bảo trì, điện nước chung, lương...</p>
              </div>
              <span className="hidden font-mono text-xl font-semibold text-slate-400 sm:block" aria-hidden="true">
                =
              </span>
              <div
                className={`rounded-lg border p-4 ${
                  summary.monthly_profit >= 0
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-red-200 bg-red-50/40'
                }`}
              >
                <span
                  className={`text-sm font-medium ${
                    summary.monthly_profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  Lợi nhuận
                </span>
                <p
                  className={`mt-2 font-mono text-xl font-semibold tabular-nums ${
                    summary.monthly_profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatCurrency(summary.monthly_profit)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.monthly_profit >= 0 ? 'Kỳ này có lãi' : 'Kỳ này lỗ tạm thời'}
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="rounded-lg border border-slate-200 bg-white p-5 xl:col-span-2">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <BarChart3 className="h-4 w-4 text-emerald-600" />
                    Biểu đồ doanh thu & chi phí 6 tháng gần nhất
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Doanh thu đã thu từ hóa đơn so với chi phí phát sinh theo từng tháng.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Doanh thu
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                    Chi phí
                  </span>
                </div>
              </div>

              {revenueHistory.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  Chưa có dữ liệu hóa đơn để vẽ biểu đồ.
                </p>
              ) : (
                <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-4">
                  <div className="flex h-60 items-end gap-2 sm:gap-4">
                    {revenueHistory.map((point) => {
                      const revenueHeight = Math.round((point.revenue / maxChartValue) * 100);
                      const expenseHeight = Math.round((point.expenses / maxChartValue) * 100);
                      return (
                        <div
                          key={point.month}
                          className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                        >
                          <div className="flex h-48 w-full items-end justify-center gap-1 border-b border-slate-200">
                            <div
                              className="w-1/2 max-w-[24px] rounded-t bg-emerald-500 transition-all"
                              style={{
                                height: `${revenueHeight}%`,
                                minHeight: point.revenue > 0 ? '3px' : '0px',
                              }}
                              title={`Doanh thu ${formatBillingMonth(point.month)}: ${formatCurrency(point.revenue)}`}
                              aria-label={`Doanh thu ${formatBillingMonth(point.month)} ${formatCurrency(point.revenue)}`}
                            />
                            <div
                              className="w-1/2 max-w-[24px] rounded-t bg-amber-400 transition-all"
                              style={{
                                height: `${expenseHeight}%`,
                                minHeight: point.expenses > 0 ? '3px' : '0px',
                              }}
                              title={`Chi phí ${formatBillingMonth(point.month)}: ${formatCurrency(point.expenses)}`}
                              aria-label={`Chi phí ${formatBillingMonth(point.month)} ${formatCurrency(point.expenses)}`}
                            />
                          </div>
                          <span className="mt-2 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {formatBillingMonth(point.month)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Dự báo doanh thu tháng tới</span>
                <CalendarClock className="h-4 w-4 text-emerald-600" />
              </div>
              {summary && (
                <>
                  <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(summary.revenue_forecast?.predicted_revenue ?? 0)}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    Kỳ dự báo:{' '}
                    {formatBillingMonth(
                      summary.revenue_forecast?.month || currentMonth,
                    )}
                  </p>
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <p>
                      Dựa trên trung bình doanh thu đã thu của{' '}
                      <span className="font-semibold text-slate-800">
                        {summary.revenue_forecast?.based_on_months?.length ?? 0} tháng
                      </span>{' '}
                      gần nhất có phát sinh hóa đơn
                      {summary.revenue_forecast?.based_on_months?.length
                        ? ` (${summary.revenue_forecast.based_on_months
                            .map((month) => formatBillingMonth(month))
                            .join(', ')})`
                        : '.'}
                    </p>
                    <p className="font-mono text-slate-500 tabular-nums">
                      Trung bình: {formatCurrency(summary.revenue_forecast?.average_revenue ?? 0)}
                    </p>
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                      Phương pháp đơn giản: lấy trung bình tối đa 3 tháng gần nhất có hóa đơn
                      trong dữ liệu 6 tháng, phù hợp để tham khảo kế hoạch thu chi.
                    </p>
                  </div>
                </>
              )}
            </section>
          </div>

          {/* Operations & Alerts */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="rounded-lg border border-slate-200 bg-white p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Tình hình vận hành
                  </h2>
                  <p className="text-xs text-slate-500">
                    Số liệu thực tế theo phạm vi quản lý của bạn trong kỳ {summary.current_month}.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="flex items-center justify-between text-emerald-700">
                    <span className="text-sm font-medium">Phòng trống</span>
                    <Home className="h-4 w-4" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatNumber(summary.available_rooms)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Sẵn sàng cho thuê</p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
                  <div className="flex items-center justify-between text-amber-700">
                    <span className="text-sm font-medium">Phòng bảo trì</span>
                    <Wrench className="h-4 w-4" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatNumber(summary.maintenance_rooms)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Đang sửa chữa</p>
                </div>
                <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-4">
                  <div className="flex items-center justify-between text-sky-700">
                    <span className="text-sm font-medium">Sự cố đang mở</span>
                    <Wrench className="h-4 w-4" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatNumber(summary.open_incidents)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Chờ tiếp nhận xử lý</p>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/40 p-4">
                  <div className="flex items-center justify-between text-red-700">
                    <span className="text-sm font-medium">Điện nước bất thường</span>
                    <Zap className="h-4 w-4" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatNumber(summary.utility_anomalies)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Bản ghi tăng hơn 30%</p>
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Cảnh báo cần xử lý
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {alerts.length} mục
                </span>
              </div>

              {alerts.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Hiện chưa có cảnh báo nào.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {alerts.map((alert) => {
                    const isCritical = alert.severity === 'CRITICAL';
                    const Icon =
                      alert.type === 'UTILITY_ANOMALY'
                        ? Zap
                        : alert.type === 'EXPIRING_CONTRACT'
                          ? CalendarClock
                          : AlertTriangle;
                    return (
                      <li key={alert.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-start gap-2.5">
                          <Icon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              isCritical ? 'text-red-600' : 'text-amber-600'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-900">
                              {alert.title}
                            </p>
                            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                              {alert.description}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                              {alert.room_code && <span>Phòng {alert.room_code}</span>}
                              {alert.metric && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={
                                      isCritical ? 'text-red-600 font-medium' : 'text-amber-700 font-medium'
                                    }
                                  >
                                    {alert.metric}
                                  </span>
                                </>
                              )}
                              {alert.date && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatDate(alert.date)}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {/* AI Assistant Box */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Bot className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Trợ lý AI</h2>
              <p className="text-xs text-slate-500">
                Đặt câu hỏi về doanh thu, công nợ hoặc điện nước bất thường ·{' '}
                <span className="font-mono">POST /api/dashboard/assistant</span>
              </p>
            </div>
          </div>
        </div>

        <div className="p-5">
          {messages.length === 0 ? (
            <div className="mb-4">
              <p className="text-xs text-slate-500">Gợi ý câu hỏi nhanh:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SUGGESTED_QUESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => void handleAsk(item)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mb-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-xl whitespace-pre-line rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {asking && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  Đang chờ phản hồi từ máy chủ...
                </div>
              )}
            </div>
          )}

          {assistantError && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{assistantError}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Nhập câu hỏi cho Trợ lý AI..."
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              Gửi
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
