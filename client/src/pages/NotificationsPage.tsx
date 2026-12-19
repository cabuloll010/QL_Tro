import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check, RefreshCw, Send } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from '@/src/components/ui/States';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage } from '@/src/services/api';
import { contractService } from '@/src/services/contract.service';
import { notificationService } from '@/src/services/notification.service';
import { roomService } from '@/src/services/room.service';
import {
  NotificationScope,
  UserRole,
  type Building,
  type CreateNotificationPayload,
  type NotificationItem,
  type TenantSummary,
} from '@/src/types';
import { formatDateTime, getNotificationScopeLabel } from '@/src/utils/format';

function getNotificationScope(item: NotificationItem): NotificationScope {
  if (item.user_id !== null) return NotificationScope.TENANT;
  if (item.building_id !== null) return NotificationScope.BUILDING;
  return NotificationScope.ALL;
}

export function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const canSend = user?.role === UserRole.ADMIN || user?.role === UserRole.LANDLORD;
  const isLandlord = user?.role === UserRole.LANDLORD;

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [scopeFilter, setScopeFilter] = useState<NotificationScope | ''>('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [form, setForm] = useState({
    title: '',
    content: '',
    scope: isLandlord ? NotificationScope.BUILDING : NotificationScope.ALL,
    building_id: '',
    tenant_id: '',
  });
  const [sending, setSending] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await notificationService.getNotifications({
        scope: scopeFilter,
      });
      setNotifications(list);
    } catch (err) {
      setError(err);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [scopeFilter]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!canSend) return;
    roomService
      .getBuildings()
      .then((list) => setBuildings(list))
      .catch(() => setBuildings([]));
    contractService
      .getTenants()
      .then((list) => setTenants(list))
      .catch(() => setTenants([]));
  }, [canSend]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      toast.error('Thiếu nội dung', 'Vui lòng nhập tiêu đề và nội dung thông báo.');
      return;
    }
    if (form.scope === NotificationScope.BUILDING && !form.building_id) {
      toast.error('Chưa chọn tòa nhà', 'Vui lòng chọn khu trọ nhận thông báo.');
      return;
    }
    if (form.scope === NotificationScope.TENANT && !form.tenant_id) {
      toast.error('Chưa chọn người thuê', 'Vui lòng chọn người thuê nhận thông báo.');
      return;
    }
    if (isLandlord && form.scope === NotificationScope.ALL) {
      toast.error('Chưa chọn phạm vi', 'Chủ trọ cần gửi theo tòa nhà hoặc người thuê.');
      return;
    }

    const payload: CreateNotificationPayload = {
      title: form.title.trim(),
      content: form.content.trim() || null,
      ...(form.scope === NotificationScope.BUILDING
        ? { building_id: Number(form.building_id) }
        : {}),
      ...(form.scope === NotificationScope.TENANT
        ? { user_id: Number(form.tenant_id) }
        : {}),
    };

    setSending(true);
    try {
      await notificationService.createNotification(payload);
      toast.success('Đã gửi thông báo');
      setForm({
        title: '',
        content: '',
        scope: isLandlord ? NotificationScope.BUILDING : NotificationScope.ALL,
        building_id: '',
        tenant_id: '',
      });
      await loadNotifications();
    } catch (err) {
      toast.error('Không thể gửi thông báo', getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
      );
    } catch (err) {
      toast.error('Không thể cập nhật trạng thái đọc', getErrorMessage(err));
    }
  };

  return (
    <div className={`grid grid-cols-1 gap-6 ${canSend ? 'xl:grid-cols-3' : ''}`}>
      {/* Send Form (ADMIN/LANDLORD) */}
      {canSend && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 xl:col-span-1">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Gửi thông báo mới
            </h2>
            <p className="text-xs text-slate-500">
              Gửi tới toàn khu trọ, một tòa nhà hoặc từng người thuê cụ thể.
            </p>
          </div>

          <form onSubmit={handleSend} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phạm vi gửi
              </label>
              <select
                value={form.scope}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    scope: e.target.value as NotificationScope,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              >
                {!isLandlord && (
                  <option value={NotificationScope.ALL}>Toàn bộ khu trọ</option>
                )}
                <option value={NotificationScope.BUILDING}>Theo tòa nhà</option>
                <option value={NotificationScope.TENANT}>Từng người thuê</option>
              </select>
            </div>

            {form.scope === NotificationScope.BUILDING && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Chọn tòa nhà
                </label>
                {buildings.length > 0 ? (
                  <select
                    value={form.building_id || ''}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, building_id: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    <option value="">Chọn tòa nhà</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={form.building_id || ''}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, building_id: e.target.value }))
                    }
                    placeholder="Nhập mã building_id"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
                  />
                )}
              </div>
            )}

            {form.scope === NotificationScope.TENANT && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Người thuê nhận tin
                </label>
                {tenants.length > 0 ? (
                  <select
                    value={form.tenant_id || ''}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tenant_id: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    <option value="">Chọn người thuê</option>
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}{t.phone ? ` (${t.phone})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={form.tenant_id || ''}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tenant_id: e.target.value }))
                    }
                    placeholder="Nhập mã tenant_id"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
                  />
                )}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Tiêu đề
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Ví dụ: Lịch bảo trì máy bơm nước"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nội dung thông báo
              </label>
              <textarea
                rows={4}
                value={form.content}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, content: e.target.value }))
                }
                placeholder="Nhập thông tin cần gửi tới cư dân..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sending ? 'Đang gửi...' : 'Phát hành thông báo'}
            </button>
          </form>
        </section>
      )}

      {/* Notifications Feed */}
      <section
        className={`overflow-hidden rounded-lg border border-slate-200 bg-white ${
          canSend ? 'xl:col-span-2' : ''
        }`}
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Danh sách thông báo
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={scopeFilter}
              onChange={(e) =>
                setScopeFilter(e.target.value as NotificationScope | '')
              }
              aria-label="Lọc phạm vi thông báo"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-emerald-600"
            >
              <option value="">Tất cả phạm vi</option>
              <option value={NotificationScope.ALL}>Toàn bộ khu trọ</option>
              <option value={NotificationScope.BUILDING}>Theo tòa nhà</option>
              <option value={NotificationScope.TENANT}>Cá nhân</option>
            </select>
            <button
              type="button"
              onClick={() => void loadNotifications()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={5} columns={3} />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              error={error}
              title="Chưa tải được danh sách thông báo"
              endpointHint="GET /api/notifications"
              onRetry={() => void loadNotifications()}
            />
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title="Chưa có thông báo nào"
              description="Các thông báo về lịch thu tiền, bảo trì điện nước hoặc quy định khu trọ sẽ hiển thị tại đây."
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notifications.map((note) => (
              <li
                key={note.id}
                className={`p-5 transition-colors hover:bg-slate-50/70 ${
                  !note.is_read ? 'bg-emerald-50/25' : ''
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-emerald-700">
                        {getNotificationScopeLabel(getNotificationScope(note))}
                      </span>
                      {note.building_name && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{note.building_name}</span>
                        </>
                      )}
                      {note.user_name && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{note.user_name}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatDateTime(note.created_at)}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900">
                      {note.title}
                    </h3>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                      {note.content || ''}
                    </p>
                  </div>

                  {!note.is_read && (
                    <button
                      type="button"
                      onClick={() => void handleMarkAsRead(note.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Đánh dấu đã đọc
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
