import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarPlus,
  FileText,
  FileX2,
  Plus,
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
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage } from '@/src/services/api';
import { contractService } from '@/src/services/contract.service';
import { roomService } from '@/src/services/room.service';
import {
  ContractStatus,
  type Contract,
  type CreateContractPayload,
  type Room,
  type TenantSummary,
} from '@/src/types';
import {
  formatCurrency,
  formatDate,
  getContractStatusLabel,
} from '@/src/utils/format';

const EMPTY_CONTRACT_FORM: CreateContractPayload = {
  room_id: '',
  tenant_id: '',
  start_date: '',
  end_date: '',
  deposit: 0,
  monthly_rent: 0,
  notes: '',
};

export function ContractsPage() {
  const toast = useToast();

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);

  const [statusFilter, setStatusFilter] = useState<ContractStatus | ''>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateContractPayload>(EMPTY_CONTRACT_FORM);
  const [submitting, setSubmitting] = useState(false);

  // Renew modal
  const [renewTarget, setRenewTarget] = useState<Contract | null>(null);
  const [renewForm, setRenewForm] = useState({
    new_end_date: '',
    new_monthly_rent: 0,
  });

  // Terminate modal
  const [terminateTarget, setTerminateTarget] = useState<Contract | null>(null);
  const [terminateForm, setTerminateForm] = useState({
    termination_date: new Date().toISOString().slice(0, 10),
    refund_deposit: 0,
    reason: '',
  });

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await contractService.getContracts({
        status: statusFilter,
        search,
      });
      setContracts(list);
    } catch (err) {
      setError(err);
      setContracts([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadContracts();
  }, [loadContracts]);

  const loadFormOptions = async () => {
    try {
      const [roomList, tenantList] = await Promise.all([
        roomService.getRooms(),
        contractService.getTenants(),
      ]);
      setRooms(roomList);
      setTenants(tenantList);
    } catch {
      // Allow manual ID entry if options endpoint is not yet connected
    }
  };

  const openCreateModal = () => {
    setForm(EMPTY_CONTRACT_FORM);
    setCreateOpen(true);
    void loadFormOptions();
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.room_id.trim() || !form.tenant_id.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng chọn hoặc nhập room_id và tenant_id.');
      return;
    }
    if (!form.start_date || !form.end_date) {
      toast.error('Thiếu ngày hợp đồng', 'Vui lòng chọn ngày bắt đầu và ngày kết thúc.');
      return;
    }
    if (form.end_date < form.start_date) {
      toast.error('Ngày không hợp lệ', 'Ngày kết thúc phải sau ngày bắt đầu.');
      return;
    }

    setSubmitting(true);
    try {
      await contractService.createContract(form);
      toast.success('Đã lập hợp đồng mới');
      setCreateOpen(false);
      await loadContracts();
    } catch (err) {
      toast.error('Không thể lập hợp đồng', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTarget || !renewForm.new_end_date) {
      toast.error('Thiếu ngày gia hạn', 'Vui lòng chọn ngày kết thúc mới.');
      return;
    }
    setSubmitting(true);
    try {
      await contractService.renewContract(renewTarget.id, {
        new_end_date: renewForm.new_end_date,
        new_monthly_rent: renewForm.new_monthly_rent || undefined,
      });
      toast.success('Đã gia hạn hợp đồng');
      setRenewTarget(null);
      await loadContracts();
    } catch (err) {
      toast.error('Không thể gia hạn', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTerminateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminateTarget) return;
    setSubmitting(true);
    try {
      await contractService.terminateContract(terminateTarget.id, terminateForm);
      toast.success('Đã thanh lý hợp đồng');
      setTerminateTarget(null);
      await loadContracts();
    } catch (err) {
      toast.error('Không thể thanh lý', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm phòng, tên hoặc SĐT khách..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="group"
            aria-label="Lọc trạng thái hợp đồng"
          >
            {(
              [
                { value: '', label: 'Tất cả' },
                { value: ContractStatus.ACTIVE, label: 'Đang hiệu lực' },
                { value: ContractStatus.EXPIRING, label: 'Sắp hết hạn' },
                { value: ContractStatus.TERMINATED, label: 'Đã thanh lý' },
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
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadContracts()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Lập hợp đồng mới
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              error={error}
              title="Chưa tải được danh sách hợp đồng"
              endpointHint="GET /api/contracts"
              onRetry={() => void loadContracts()}
            />
          </div>
        ) : contracts.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="Chưa có hợp đồng thuê nào"
              description="Bắt đầu bằng cách lập hợp đồng gắn phòng trọ với người thuê, kèm thời hạn, tiền cọc và giá thuê hàng tháng."
              actionLabel="Lập hợp đồng mới"
              onAction={openCreateModal}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Phòng</th>
                  <th className="px-5 py-3">Người thuê</th>
                  <th className="px-5 py-3">Thời hạn</th>
                  <th className="px-5 py-3 text-right">Tiền cọc</th>
                  <th className="px-5 py-3 text-right">Giá thuê/tháng</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((contract) => {
                  const canManage =
                    contract.status !== ContractStatus.TERMINATED &&
                    contract.status !== ContractStatus.EXPIRED;
                  return (
                    <tr
                      key={contract.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-mono font-semibold text-slate-900">
                          {contract.room_code || contract.room_id}
                        </p>
                        {contract.building_name && (
                          <p className="text-xs text-slate-500">
                            {contract.building_name}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">
                          {contract.tenant_name || contract.tenant_id}
                        </p>
                        {contract.tenant_phone && (
                          <p className="font-mono text-xs text-slate-500 tabular-nums">
                            {contract.tenant_phone}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDate(contract.start_date)} – {formatDate(contract.end_date)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(contract.deposit)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(contract.monthly_rent)}
                      </td>
                      <td className="px-5 py-3.5">
                        <InlineStatus
                          tone={
                            contract.status === ContractStatus.ACTIVE
                              ? 'emerald'
                              : contract.status === ContractStatus.EXPIRING
                                ? 'amber'
                                : contract.status === ContractStatus.TERMINATED
                                  ? 'slate'
                                  : 'red'
                          }
                          icon={
                            contract.status === ContractStatus.EXPIRING
                              ? 'clock'
                              : contract.status === ContractStatus.ACTIVE
                                ? 'check'
                                : 'none'
                          }
                          label={getContractStatusLabel(contract.status)}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canManage}
                            onClick={() => {
                              setRenewTarget(contract);
                              setRenewForm({
                                new_end_date: contract.end_date,
                                new_monthly_rent: contract.monthly_rent,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                          >
                            <CalendarPlus className="h-3.5 w-3.5 text-emerald-600" />
                            Gia hạn
                          </button>
                          <button
                            type="button"
                            disabled={!canManage}
                            onClick={() => {
                              setTerminateTarget(contract);
                              setTerminateForm({
                                termination_date: new Date().toISOString().slice(0, 10),
                                refund_deposit: contract.deposit,
                                reason: '',
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-40 whitespace-nowrap"
                          >
                            <FileX2 className="h-3.5 w-3.5" />
                            Thanh lý
                          </button>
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

      {/* Create Contract Modal */}
      <Modal
        open={createOpen}
        title="Lập hợp đồng thuê mới"
        description="Gửi yêu cầu tạo hợp đồng tới POST /api/contracts."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Phòng (room_id)
              </label>
              {rooms.length > 0 ? (
                <select
                  value={form.room_id}
                  onChange={(e) => {
                    const selected = rooms.find((r) => r.id === e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      room_id: e.target.value,
                      monthly_rent: selected?.price ?? prev.monthly_rent,
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="">Chọn phòng</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.code} — {formatCurrency(room.price)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.room_id}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, room_id: e.target.value }))
                  }
                  placeholder="Nhập mã room_id"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Người thuê (tenant_id)
              </label>
              {tenants.length > 0 ? (
                <select
                  value={form.tenant_id}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, tenant_id: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="">Chọn người thuê</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.phone})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.tenant_id}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, tenant_id: e.target.value }))
                  }
                  placeholder="Nhập mã tenant_id"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Ngày bắt đầu (start_date)
              </label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, start_date: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Ngày kết thúc (end_date)
              </label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, end_date: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Tiền đặt cọc (deposit)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={form.deposit}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    deposit: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Giá thuê tháng (monthly_rent)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={form.monthly_rent}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    monthly_rent: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Ghi chú điều khoản
            </label>
            <textarea
              rows={2}
              value={form.notes || ''}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? 'Đang lưu...' : 'Tạo hợp đồng'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Renew Contract Modal */}
      <Modal
        open={Boolean(renewTarget)}
        title={`Gia hạn hợp đồng phòng ${renewTarget?.room_code || ''}`}
        onClose={() => setRenewTarget(null)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRenewSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Ngày kết thúc mới
            </label>
            <input
              type="date"
              value={renewForm.new_end_date}
              onChange={(e) =>
                setRenewForm((prev) => ({ ...prev, new_end_date: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Giá thuê mới (tùy chọn)
            </label>
            <input
              type="number"
              min={0}
              step={100000}
              value={renewForm.new_monthly_rent}
              onChange={(e) =>
                setRenewForm((prev) => ({
                  ...prev,
                  new_monthly_rent: Number(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRenewTarget(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? 'Đang xử lý...' : 'Xác nhận gia hạn'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Terminate Contract Modal */}
      <Modal
        open={Boolean(terminateTarget)}
        title={`Thanh lý hợp đồng phòng ${terminateTarget?.room_code || ''}`}
        onClose={() => setTerminateTarget(null)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleTerminateSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Ngày thanh lý
            </label>
            <input
              type="date"
              value={terminateForm.termination_date}
              onChange={(e) =>
                setTerminateForm((prev) => ({
                  ...prev,
                  termination_date: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tiền cọc hoàn trả (VND)
            </label>
            <input
              type="number"
              min={0}
              step={100000}
              value={terminateForm.refund_deposit}
              onChange={(e) =>
                setTerminateForm((prev) => ({
                  ...prev,
                  refund_deposit: Number(e.target.value) || 0,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Lý do thanh lý
            </label>
            <textarea
              rows={2}
              value={terminateForm.reason}
              onChange={(e) =>
                setTerminateForm((prev) => ({ ...prev, reason: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTerminateTarget(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
            >
              {submitting ? 'Đang xử lý...' : 'Xác nhận thanh lý'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
