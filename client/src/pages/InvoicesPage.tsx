import React, { useCallback, useEffect, useState } from 'react';
import {
  Banknote,
  Download,
  FileSpreadsheet,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  InlineStatus,
  Modal,
  TableSkeleton,
} from '@/src/components/ui/States';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage } from '@/src/services/api';
import { invoiceService } from '@/src/services/invoice.service';
import { roomService } from '@/src/services/room.service';
import {
  InvoiceStatus,
  PaymentMethod,
  UserRole,
  type Building,
  type Invoice,
} from '@/src/types';
import {
  formatBillingMonth,
  formatCurrency,
  getCurrentBillingMonth,
  getInvoiceStatusLabel,
} from '@/src/utils/format';
import { downloadCsv } from '@/src/utils/csv';
import { printInvoice } from '@/src/utils/printInvoice';

export function InvoicesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isTenant = user?.role === UserRole.TENANT;

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Generate modal
  const [generateOpen, setGenerateOpen] = useState(false);
  const [genForm, setGenForm] = useState({
    billing_month: getCurrentBillingMonth(),
    building_id: '',
  });
  const [generating, setGenerating] = useState(false);

  // Payment modal
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);
  const [paymentForm, setPaymentForm] = useState<{
    amount: number;
    method: PaymentMethod;
    note: string;
  }>({
    amount: 0,
    method: PaymentMethod.BANK_TRANSFER,
    note: '',
  });
  const [recordingPayment, setRecordingPayment] = useState(false);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = isTenant
        ? await invoiceService.getMyInvoices()
        : await invoiceService.getInvoices({
            billing_month: billingMonth,
            status: statusFilter,
            search,
          });
      setInvoices(list);
    } catch (err) {
      setError(err);
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  }, [isTenant, billingMonth, statusFilter, search]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  useEffect(() => {
    if (!isTenant) {
      roomService
        .getBuildings()
        .then((list) => setBuildings(list))
        .catch(() => setBuildings([]));
    }
  }, [isTenant]);

  const handleGenerateInvoices = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const result = await invoiceService.generateMonthlyInvoices({
        billing_month: genForm.billing_month,
        building_id: genForm.building_id ? Number(genForm.building_id) : undefined,
      });
      toast.success(
        'Đã lập hóa đơn tháng',
        `Đã tạo ${result.created_count} hóa đơn, bỏ qua ${result.skipped_count} hợp đồng đã có hóa đơn kỳ ${formatBillingMonth(genForm.billing_month)}.`
      );
      setGenerateOpen(false);
      await loadInvoices();
    } catch (err) {
      toast.error('Không thể lập hóa đơn', getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const openPaymentModal = (invoice: Invoice) => {
    const remaining = Math.max(0, invoice.total_amount - invoice.paid_amount);
    setPaymentTarget(invoice);
    setPaymentForm({
      amount: remaining,
      method: PaymentMethod.BANK_TRANSFER,
      note: '',
    });
  };

  const handleExportCsv = () => {
    if (invoices.length === 0) {
      toast.info('Chưa có dữ liệu', 'Không có hóa đơn nào để xuất báo cáo.');
      return;
    }
    const headers = [
      'Mã hóa đơn',
      'Kỳ hóa đơn',
      'Khu trọ',
      'Phòng',
      'Người thuê',
      'Tiền phòng',
      'Tiền điện',
      'Tiền nước',
      'Phí dịch vụ',
      'Tổng cộng',
      'Đã thu',
      'Còn nợ',
      'Trạng thái',
      'Hạn thanh toán',
    ];
    const rows: (string | number | null | undefined)[][] = invoices.map((inv) => [
      inv.id,
      inv.billing_month,
      inv.building_name ?? '',
      inv.room_code ?? '',
      inv.tenant_name ?? '',
      Number(inv.room_fee),
      Number(inv.electric_fee),
      Number(inv.water_fee),
      Number(inv.service_fee),
      Number(inv.total_amount),
      Number(inv.paid_amount),
      Math.max(0, Number(inv.total_amount) - Number(inv.paid_amount)),
      getInvoiceStatusLabel(inv.status),
      inv.due_date ? String(inv.due_date).slice(0, 10) : '',
    ]);
    const totalAmount = invoices.reduce((sum, inv) => sum + Number(inv.total_amount), 0);
    const totalPaid = invoices.reduce((sum, inv) => sum + Number(inv.paid_amount), 0);
    const totalDebt = invoices.reduce(
      (sum, inv) => sum + Math.max(0, Number(inv.total_amount) - Number(inv.paid_amount)),
      0,
    );
    rows.push([
      'TỔNG CỘNG',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      totalAmount,
      totalPaid,
      totalDebt,
      '',
      '',
    ]);
    const period = isTenant ? 'cua-toi' : billingMonth || 'tat-ca';
    downloadCsv(`bao-cao-hoa-don-${period}.csv`, headers, rows);
    toast.success('Đã xuất báo cáo CSV', `${invoices.length} hóa đơn · UTF-8 có BOM cho Excel.`);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    if (paymentForm.amount <= 0) {
      toast.error('Số tiền không hợp lệ', 'Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }
    const remaining = paymentTarget.total_amount - paymentTarget.paid_amount;
    if (paymentForm.amount > remaining) {
      toast.error(
        'Số tiền vượt quá công nợ',
        `Số tiền còn phải thu là ${formatCurrency(remaining)}.`
      );
      return;
    }

    setRecordingPayment(true);
    try {
      await invoiceService.recordPayment(paymentTarget.id, paymentForm);
      toast.success(
        'Đã ghi nhận thanh toán',
        `${formatCurrency(paymentForm.amount)} cho phòng ${paymentTarget.room_code || ''}.`
      );
      setPaymentTarget(null);
      await loadInvoices();
    } catch (err) {
      toast.error('Không thể ghi nhận thanh toán', getErrorMessage(err));
    } finally {
      setRecordingPayment(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {!isTenant && (
            <>
              <div className="relative min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã hóa đơn, phòng..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>

              <input
                type="month"
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                aria-label="Chọn kỳ hóa đơn"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700 outline-none focus:border-emerald-600"
              />

              <div
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                role="group"
                aria-label="Lọc trạng thái hóa đơn"
              >
                {(
                  [
                    { value: '', label: 'Tất cả' },
                    { value: InvoiceStatus.UNPAID, label: 'Chưa thu' },
                    { value: InvoiceStatus.PARTIAL, label: 'Một phần' },
                    { value: InvoiceStatus.PAID, label: 'Đã thu' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value || 'ALL'}
                    type="button"
                    onClick={() => setStatusFilter(item.value)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      statusFilter === item.value
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadInvoices()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Xuất CSV
          </button>
          {!isTenant && (
            <button
              type="button"
              onClick={() => {
                setGenForm({ billing_month: billingMonth, building_id: '' });
                setGenerateOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Lập hóa đơn tháng
            </button>
          )}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <TableSkeleton rows={6} columns={8} />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              error={error}
              title="Chưa tải được danh sách hóa đơn"
              endpointHint="GET /api/invoices"
              onRetry={() => void loadInvoices()}
            />
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ReceiptText className="h-5 w-5" />}
              title="Chưa có hóa đơn nào trong kỳ này"
              description={
                isTenant
                  ? 'Hóa đơn hàng tháng của phòng bạn sẽ hiển thị tại đây ngay khi ban quản lý phát hành.'
                  : 'Nhấn "Lập hóa đơn tháng" để tổng hợp tiền phòng, điện, nước và dịch vụ cho tất cả hợp đồng đang hiệu lực.'
              }
              actionLabel={isTenant ? undefined : 'Lập hóa đơn tháng'}
              onAction={isTenant ? undefined : () => setGenerateOpen(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">Phòng / Kỳ</th>
                  <th className="px-4 py-3 text-right">Tiền phòng</th>
                  <th className="px-4 py-3 text-right">Tiền điện</th>
                  <th className="px-4 py-3 text-right">Tiền nước</th>
                  <th className="px-4 py-3 text-right">Dịch vụ</th>
                  <th className="px-4 py-3 text-right">Tổng cộng</th>
                  <th className="px-4 py-3 text-right">Đã thu</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const canPay = inv.status !== InvoiceStatus.PAID;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <p className="font-mono font-semibold text-slate-900">
                          {inv.room_code || inv.room_id}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {formatBillingMonth(inv.billing_month)}
                          {inv.tenant_name ? ` · ${inv.tenant_name}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(inv.room_fee)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(inv.electric_fee)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(inv.water_fee)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(inv.service_fee)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(inv.total_amount)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(inv.paid_amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <InlineStatus
                          tone={
                            inv.status === InvoiceStatus.PAID
                              ? 'emerald'
                              : inv.status === InvoiceStatus.PARTIAL
                                ? 'amber'
                                : 'red'
                          }
                          icon={
                            inv.status === InvoiceStatus.PAID
                              ? 'check'
                              : inv.status === InvoiceStatus.PARTIAL
                                ? 'clock'
                                : 'alert'
                          }
                          label={getInvoiceStatusLabel(inv.status)}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => printInvoice(inv)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            In / Xuất PDF
                          </button>
                          {!isTenant && (
                            <button
                              type="button"
                              disabled={!canPay}
                              onClick={() => openPaymentModal(inv)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-40 whitespace-nowrap"
                            >
                              <Banknote className="h-3.5 w-3.5" />
                              Thu tiền
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate Monthly Invoices Modal */}
      <Modal
        open={generateOpen}
        title="Lập hóa đơn tháng"
        description="Gọi POST /api/invoices/generate để tự động tạo hóa đơn từ hợp đồng và chỉ số điện nước."
        onClose={() => setGenerateOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleGenerateInvoices} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Kỳ hóa đơn (billing_month)
            </label>
            <input
              type="month"
              value={genForm.billing_month}
              onChange={(e) =>
                setGenForm((prev) => ({ ...prev, billing_month: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tòa nhà áp dụng (tùy chọn)
            </label>
            <select
              value={genForm.building_id}
              onChange={(e) =>
                setGenForm((prev) => ({ ...prev, building_id: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value="">Tất cả tòa nhà</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGenerateOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={generating}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {generating ? 'Đang lập...' : 'Tạo hóa đơn'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentTarget)}
        title={`Ghi nhận thanh toán · Phòng ${paymentTarget?.room_code || ''}`}
        description={
          paymentTarget
            ? `Còn phải thu: ${formatCurrency(paymentTarget.total_amount - paymentTarget.paid_amount)}`
            : undefined
        }
        onClose={() => setPaymentTarget(null)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Số tiền thanh toán (amount)
            </label>
            <input
              type="number"
              min={1000}
              step={1000}
              value={paymentForm.amount}
              onChange={(e) =>
                setPaymentForm((prev) => ({
                  ...prev,
                  amount: Number(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Phương thức (method)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: PaymentMethod.BANK_TRANSFER, label: 'Chuyển khoản' },
                  { value: PaymentMethod.CASH, label: 'Tiền mặt' },
                ] as const
              ).map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() =>
                    setPaymentForm((prev) => ({ ...prev, method: m.value }))
                  }
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    paymentForm.method === m.value
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Ghi chú giao dịch
            </label>
            <input
              type="text"
              value={paymentForm.note}
              onChange={(e) =>
                setPaymentForm((prev) => ({ ...prev, note: e.target.value }))
              }
              placeholder="Mã chuyển khoản hoặc người nộp..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPaymentTarget(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={recordingPayment}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {recordingPayment ? 'Đang lưu...' : 'Xác nhận đã thu'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
