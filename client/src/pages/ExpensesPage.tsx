import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  InlineStatus,
  Modal,
  TableSkeleton,
} from '@/src/components/ui/States';
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage } from '@/src/services/api';
import { expenseService } from '@/src/services/expense.service';
import { roomService } from '@/src/services/room.service';
import {
  ExpenseCategory,
  type Building,
  type Expense,
  type ExpensePayload,
} from '@/src/types';
import {
  formatCurrency,
  formatDate,
  getCurrentBillingMonth,
  getExpenseCategoryLabel,
} from '@/src/utils/format';

function todayDateInput(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

interface ExpenseFormState {
  building_id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  description: string;
}

const EMPTY_EXPENSE_FORM: ExpenseFormState = {
  building_id: '',
  title: '',
  category: ExpenseCategory.MAINTENANCE,
  amount: 0,
  expense_date: todayDateInput(),
  description: '',
};

export function ExpensesPage() {
  const toast = useToast();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [month, setMonth] = useState(getCurrentBillingMonth());
  const [buildingFilter, setBuildingFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseFormState>(EMPTY_EXPENSE_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await expenseService.getExpenses({
        month: month || undefined,
        building_id: buildingFilter || undefined,
      });
      setExpenses(list);
    } catch (err) {
      setError(err);
      setExpenses([]);
    } finally {
      setLoading(false);
    }
  }, [month, buildingFilter]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  useEffect(() => {
    roomService
      .getBuildings()
      .then((list) => setBuildings(list))
      .catch(() => setBuildings([]));
  }, []);

  const totalAmount = useMemo(
    () => expenses.reduce((sum, item) => sum + Number(item.amount), 0),
    [expenses],
  );

  const openCreate = () => {
    setEditingExpense(null);
    setForm({
      ...EMPTY_EXPENSE_FORM,
      building_id: buildingFilter || (buildings[0] ? String(buildings[0].id) : ''),
      expense_date: todayDateInput(),
    });
    setModalOpen(true);
  };

  const openEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setForm({
      building_id: String(expense.building_id),
      title: expense.title,
      category: expense.category,
      amount: Number(expense.amount),
      expense_date: String(expense.expense_date).slice(0, 10),
      description: expense.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.building_id) {
      toast.error('Thiếu khu trọ', 'Vui lòng chọn khu trọ phát sinh chi phí.');
      return;
    }
    if (!form.title.trim()) {
      toast.error('Thiếu nội dung chi', 'Vui lòng nhập tên khoản chi phí.');
      return;
    }
    if (!Number.isFinite(form.amount) || form.amount <= 0) {
      toast.error('Số tiền không hợp lệ', 'Số tiền chi phí phải lớn hơn 0.');
      return;
    }
    if (!form.expense_date) {
      toast.error('Thiếu ngày chi', 'Vui lòng chọn ngày phát sinh chi phí.');
      return;
    }

    const payload: ExpensePayload = {
      building_id: Number(form.building_id),
      title: form.title.trim(),
      category: form.category,
      amount: form.amount,
      expense_date: form.expense_date,
      description: form.description.trim() || null,
    };

    setSaving(true);
    try {
      if (editingExpense) {
        await expenseService.updateExpense(editingExpense.id, payload);
        toast.success('Đã cập nhật chi phí', payload.title);
      } else {
        await expenseService.createExpense(payload);
        toast.success('Đã thêm khoản chi', `${payload.title} · ${formatCurrency(payload.amount)}`);
      }
      setModalOpen(false);
      await loadExpenses();
    } catch (err) {
      toast.error('Không thể lưu chi phí', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingExpense) return;
    setDeleting(true);
    try {
      await expenseService.deleteExpense(deletingExpense.id);
      toast.success('Đã xóa khoản chi', deletingExpense.title);
      setDeletingExpense(null);
      await loadExpenses();
    } catch (err) {
      toast.error('Không thể xóa chi phí', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Chọn kỳ chi phí"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-700 outline-none focus:border-emerald-600"
          />
          <select
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            aria-label="Chọn khu trọ"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-emerald-600"
          >
            <option value="">Tất cả khu trọ</option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </select>
          <span className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
            <Wallet className="h-4 w-4" />
            Tổng chi: {formatCurrency(totalAmount)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadExpenses()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Thêm khoản chi
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              error={error}
              title="Chưa tải được danh sách chi phí"
              endpointHint="GET /api/expenses"
              onRetry={() => void loadExpenses()}
            />
          </div>
        ) : expenses.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="Chưa có khoản chi phí nào trong kỳ này"
              description="Thêm chi phí bảo trì, điện chung, nước chung hoặc lương nhân sự để theo dõi lợi nhuận."
              actionLabel="Thêm khoản chi"
              onAction={openCreate}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">Ngày chi</th>
                  <th className="px-4 py-3">Khoản chi</th>
                  <th className="px-4 py-3">Khu trọ</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3 text-right">Số tiền</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatDate(expense.expense_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{expense.title}</p>
                      {expense.description && (
                        <p className="mt-0.5 text-xs text-slate-500">{expense.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {expense.building_name || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <InlineStatus tone="slate" label={getExpenseCategoryLabel(expense.category)} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(expense.amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(expense)}
                          className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label={`Sửa ${expense.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingExpense(expense)}
                          className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Xóa ${expense.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editingExpense ? 'Sửa khoản chi phí' : 'Thêm khoản chi phí'}
        description="Chi phí được dùng để tính lợi nhuận = doanh thu - chi phí trên Dashboard."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Khu trọ</label>
            <select
              value={form.building_id}
              onChange={(e) => setForm((prev) => ({ ...prev, building_id: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value="">Chọn khu trọ</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Nội dung chi phí
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Ví dụ: Sửa chữa điều hòa phòng A103"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Danh mục</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    category: e.target.value as ExpenseCategory,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              >
                {Object.values(ExpenseCategory).map((category) => (
                  <option key={category} value={category}>
                    {getExpenseCategoryLabel(category)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Ngày chi</label>
              <input
                type="date"
                value={form.expense_date}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, expense_date: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Số tiền (VND)
            </label>
            <input
              type="number"
              min={0}
              step={10000}
              value={form.amount}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, amount: Number(e.target.value) || 0 }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Ghi chú</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Chi tiết hạng mục hoặc người thực hiện..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : editingExpense ? 'Lưu thay đổi' : 'Thêm khoản chi'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingExpense)}
        title="Xác nhận xóa khoản chi"
        message={`Bạn có chắc muốn xóa "${deletingExpense?.title || ''}"?`}
        confirmLabel="Xóa khoản chi"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeletingExpense(null)}
      />
    </div>
  );
}
