import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Search, Wrench } from 'lucide-react';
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
import { incidentService } from '@/src/services/incident.service';
import { roomService } from '@/src/services/room.service';
import {
  IncidentPriority,
  IncidentStatus,
  UserRole,
  type Incident,
  type Room,
} from '@/src/types';
import {
  formatDateTime,
  getIncidentPriorityLabel,
  getIncidentStatusLabel,
} from '@/src/utils/format';

export function IncidentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canChangeStatus =
    user?.role === UserRole.ADMIN || user?.role === UserRole.LANDLORD;

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | ''>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: IncidentPriority.MEDIUM as IncidentPriority,
    room_id: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await incidentService.getIncidents({
        status: statusFilter,
        search,
      });
      setIncidents(list);
    } catch (err) {
      setError(err);
      setIncidents([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    roomService
      .getRooms()
      .then((list) => setRooms(list))
      .catch(() => setRooms([]));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Thiếu tiêu đề', 'Vui lòng nhập tiêu đề sự cố.');
      return;
    }
    if (!form.room_id.trim()) {
      toast.error('Thiếu phòng', 'Vui lòng chọn phòng gặp sự cố.');
      return;
    }

    setSubmitting(true);
    try {
      await incidentService.createIncident({
        title: form.title.trim(),
        description: form.description.trim() || null,
        priority: form.priority,
        room_id: Number(form.room_id),
      });
      toast.success('Đã gửi báo hỏng', 'Ban quản lý sẽ tiếp nhận và phản hồi sớm.');
      setCreateOpen(false);
      setForm({
        title: '',
        description: '',
        priority: IncidentPriority.MEDIUM,
        room_id: '',
      });
      await loadIncidents();
    } catch (err) {
      toast.error('Không thể gửi báo hỏng', getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: number, nextStatus: IncidentStatus) => {
    setUpdatingId(id);
    try {
      await incidentService.updateIncidentStatus(id, nextStatus);
      setIncidents((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: nextStatus } : item
        )
      );
      toast.success('Đã cập nhật trạng thái', getIncidentStatusLabel(nextStatus));
    } catch (err) {
      toast.error('Không thể cập nhật trạng thái', getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tiêu đề, mã phòng..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="group"
            aria-label="Lọc trạng thái sự cố"
          >
            {(
              [
                { value: '', label: 'Tất cả' },
                { value: IncidentStatus.OPEN, label: 'Mới tiếp nhận' },
                { value: IncidentStatus.IN_PROGRESS, label: 'Đang xử lý' },
                { value: IncidentStatus.RESOLVED, label: 'Đã xong' },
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
            onClick={() => void loadIncidents()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Gửi báo hỏng
          </button>
        </div>
      </div>

      {/* Incident List */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <TableSkeleton rows={5} columns={5} />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              error={error}
              title="Chưa tải được danh sách sự cố"
              endpointHint="GET /api/incidents"
              onRetry={() => void loadIncidents()}
            />
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Wrench className="h-5 w-5" />}
              title="Chưa có yêu cầu sửa chữa nào"
              description="Khi phát hiện hỏng hóc thiết bị, rò rỉ nước hoặc sự cố điện, hãy gửi yêu cầu để ban quản lý theo dõi và xử lý."
              actionLabel="Gửi báo hỏng đầu tiên"
              onAction={() => setCreateOpen(true)}
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {incidents.map((item) => {
              const priorityTone =
                item.priority === IncidentPriority.HIGH
                  ? 'red'
                  : item.priority === IncidentPriority.MEDIUM
                    ? 'amber'
                    : 'slate';
              const nextStatus =
                item.status === IncidentStatus.OPEN
                  ? IncidentStatus.IN_PROGRESS
                  : item.status === IncidentStatus.IN_PROGRESS
                    ? IncidentStatus.RESOLVED
                    : null;
              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-4 p-5 transition-colors hover:bg-slate-50/60 md:flex-row md:items-start md:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {item.room_code && (
                        <>
                          <span className="font-mono font-semibold text-slate-700">
                            Phòng {item.room_code}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <InlineStatus
                        tone={priorityTone}
                        label={`Ưu tiên: ${getIncidentPriorityLabel(item.priority)}`}
                      />
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatDateTime(item.created_at)}</span>
                      {item.tenant_name && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Người báo: {item.tenant_name}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      {item.description || 'Không có mô tả chi tiết.'}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {canChangeStatus ? (
                      <div className="inline-flex rounded-lg bg-slate-100 p-1">
                        {(
                          [
                            { value: IncidentStatus.OPEN, label: 'Mới' },
                            { value: IncidentStatus.IN_PROGRESS, label: 'Đang làm' },
                            { value: IncidentStatus.RESOLVED, label: 'Xong' },
                          ] as const
                        ).map((st) => {
                          const active = item.status === st.value;
                          return (
                            <button
                              key={st.value}
                              type="button"
                              disabled={
                                updatingId === item.id ||
                                active ||
                                st.value !== nextStatus
                              }
                              onClick={() => void handleStatusChange(item.id, st.value)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                                active
                                  ? st.value === IncidentStatus.RESOLVED
                                    ? 'bg-emerald-600 text-white'
                                    : st.value === IncidentStatus.IN_PROGRESS
                                      ? 'bg-sky-600 text-white'
                                      : 'bg-amber-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <InlineStatus
                        tone={
                          item.status === IncidentStatus.RESOLVED
                            ? 'emerald'
                            : item.status === IncidentStatus.IN_PROGRESS
                              ? 'sky'
                              : 'amber'
                        }
                        icon={
                          item.status === IncidentStatus.RESOLVED
                            ? 'check'
                            : item.status === IncidentStatus.IN_PROGRESS
                              ? 'wrench'
                              : 'clock'
                        }
                        label={getIncidentStatusLabel(item.status)}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Create Incident Modal */}
      <Modal
        open={createOpen}
        title="Gửi yêu cầu báo hỏng"
        description="Thông tin được gửi tới POST /api/incidents."
        onClose={() => setCreateOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tiêu đề sự cố (title)
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Ví dụ: Vòi nước phòng tắm bị rò rỉ"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Mức độ ưu tiên (priority)
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    priority: e.target.value as IncidentPriority,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              >
                <option value={IncidentPriority.LOW}>Thấp (LOW)</option>
                <option value={IncidentPriority.MEDIUM}>Trung bình (MEDIUM)</option>
                <option value={IncidentPriority.HIGH}>Cao (HIGH)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Phòng xảy ra sự cố
              </label>
              {rooms.length > 0 ? (
                <select
                  value={form.room_id}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, room_id: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="">Chọn phòng</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.room_code}
                      {room.building_name ? ` · ${room.building_name}` : ''}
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
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Mô tả chi tiết (description)
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Ghi rõ vị trí, tình trạng và thời gian có thể vào sửa..."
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
              {submitting ? 'Đang gửi...' : 'Gửi báo hỏng'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
