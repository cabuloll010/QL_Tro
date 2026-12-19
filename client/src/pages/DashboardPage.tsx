import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  DoorClosed,
  Home,
  Loader2,
  RefreshCw,
  Send,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { getErrorMessage } from '@/src/services/api';
import { dashboardService } from '@/src/services/dashboard.service';
import type {
  AssistantMessage,
  DashboardSummary,
  MonthlyRevenuePoint,
} from '@/src/types';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrentBillingMonth,
} from '@/src/utils/format';

function RevenueBarChart({ data }: { data: MonthlyRevenuePoint[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-slate-500">
        Chưa có dữ liệu doanh thu 6 tháng gần nhất.
      </div>
    );
  }

  const chartHeight = 220;
  const chartWidth = 640;
  const paddingTop = 20;
  const paddingBottom = 34;
  const paddingLeft = 58;
  const paddingRight = 18;
  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;

  const maxValue = Math.max(...data.map((d) => d.revenue), 1);
  const roundedMax = Math.ceil((maxValue * 1.15) / 1_000_000) * 1_000_000 || maxValue;
  const gridSteps = [0, 0.25, 0.5, 0.75, 1];

  const slotWidth = innerWidth / data.length;
  const barWidth = Math.min(44, Math.max(20, slotWidth * 0.52));

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="h-60 w-full overflow-visible"
        role="img"
        aria-label="Biểu đồ cột doanh thu 6 tháng gần nhất"
      >
        {gridSteps.map((step) => {
          const y = paddingTop + innerHeight * (1 - step);
          const value = roundedMax * step;
          return (
            <g key={step}>
              <line
                x1={paddingLeft}
                x2={chartWidth - paddingRight}
                y1={y}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={step === 0 ? undefined : '4 4'}
                strokeWidth="1"
              />
              <text
                x={paddingLeft - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {formatCompactCurrency(value)}
              </text>
            </g>
          );
        })}

        {data.map((point, index) => {
          const ratio = Math.max(0, Math.min(1, point.revenue / roundedMax));
          const barHeight = Math.max(ratio * innerHeight, point.revenue > 0 ? 4 : 0);
          const x = paddingLeft + index * slotWidth + (slotWidth - barWidth) / 2;
          const y = paddingTop + innerHeight - barHeight;
          const isHovered = hoveredIndex === index;

          return (
            <g
              key={point.month}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              onFocus={() => setHoveredIndex(index)}
              onBlur={() => setHoveredIndex(null)}
              tabIndex={0}
              className="cursor-pointer outline-none"
            >
              <rect
                x={paddingLeft + index * slotWidth}
                y={paddingTop}
                width={slotWidth}
                height={innerHeight}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={5}
                fill={isHovered ? '#047857' : '#059669'}
                className="transition-colors duration-150"
              />
              <text
                x={x + barWidth / 2}
                y={chartHeight - 10}
                textAnchor="middle"
                className={`font-mono text-[11px] ${
                  isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                }`}
              >
                {point.month}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIndex !== null && data[hoveredIndex] && (
        <div className="pointer-events-none mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
          <span className="font-mono font-medium text-slate-700">
            Kỳ {data[hoveredIndex].month}
          </span>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-emerald-700">
              Doanh thu: <strong>{formatCurrency(data[hoveredIndex].revenue)}</strong>
            </span>
            {data[hoveredIndex].debt !== undefined && (
              <span className="text-amber-700">
                Công nợ: <strong>{formatCurrency(data[hoveredIndex].debt)}</strong>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const SUGGESTED_QUESTIONS = [
  'Phòng nào đang quá hạn thanh toán tháng này?',
  'Tóm tắt các phòng có điện nước tăng bất thường >30%.',
  'Hợp đồng nào sắp hết hạn trong 30 ngày tới?',
];

export function DashboardPage() {
  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());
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
      const data = await dashboardService.getSummary(billingMonth);
      setSummary(data);
    } catch (err) {
      setError(err);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [billingMonth]);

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
      const response = await dashboardService.askAssistant({
        question: trimmed,
        context_month: billingMonth,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: response.answer,
          timestamp: response.generated_at || new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setAssistantError(
        getErrorMessage(err, 'Không thể gửi câu hỏi tới /api/dashboard/assistant.')
      );
    } finally {
      setAsking(false);
    }
  };

  const occupancyRate =
    summary && summary.total_rooms > 0
      ? Math.round((summary.occupied_rooms / summary.total_rooms) * 100)
      : 0;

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
          <input
            type="month"
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            aria-label="Chọn kỳ báo cáo"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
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
                Toàn bộ phòng đang quản lý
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
                Tỷ lệ lấp đầy {occupancyRate}%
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
                Kỳ {billingMonth}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Công nợ</span>
                <Wallet className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(summary.total_debt)}
              </p>
              <p className="mt-1 text-xs text-amber-700 font-medium">
                Khoản chưa thu hồi
              </p>
            </div>
          </div>

          {/* Chart & Alerts */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="rounded-lg border border-slate-200 bg-white p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Doanh thu 6 tháng gần nhất
                  </h2>
                  <p className="text-xs text-slate-500">
                    Rê chuột vào từng cột để xem chi tiết số tiền thu được.
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-400">Đơn vị: VND</span>
              </div>
              <RevenueBarChart data={summary.revenue_history || []} />
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Cảnh báo cần xử lý
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {summary.alerts?.length || 0} mục
                </span>
              </div>

              {!summary.alerts || summary.alerts.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Hiện chưa có cảnh báo nào.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {summary.alerts.map((alert) => {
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

      {/* AI Assistant Box (always visible so user can inspect and test /api/dashboard/assistant) */}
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
                    className={`max-w-xl rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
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
