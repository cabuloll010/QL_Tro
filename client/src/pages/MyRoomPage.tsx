import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  DoorOpen,
  Gauge,
  Mail,
  Phone,
  ReceiptText,
  RefreshCw,
  Send,
  Wrench,
} from 'lucide-react';
import { EmptyState, ErrorState, InlineStatus, Modal } from '@/src/components/ui/States';
import { contractService } from '@/src/services/contract.service';
import { roomService } from '@/src/services/room.service';
import {
  IncidentStatus,
  InvoiceStatus,
  RoomStatus,
  type AppRoute,
  type MyRoomOverview,
  type Room,
} from '@/src/types';
import {
  formatBillingMonth,
  formatCurrency,
  formatDate,
  formatNumber,
  getIncidentStatusLabel,
  getInvoiceStatusLabel,
  getRoomStatusLabel,
} from '@/src/utils/format';

export function MyRoomPage({
  onNavigate,
}: {
  onNavigate: (route: AppRoute) => void;
}) {
  const [overview, setOverview] = useState<MyRoomOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [availableLoading, setAvailableLoading] = useState(false);
  const [availableError, setAvailableError] = useState<unknown>(null);
  const [contactRoom, setContactRoom] = useState<Room | null>(null);

  const loadAvailableRooms = useCallback(async () => {
    setAvailableLoading(true);
    setAvailableError(null);
    try {
      const rooms = await roomService.getAvailableRooms();
      setAvailableRooms(rooms);
    } catch (err) {
      setAvailableError(err);
      setAvailableRooms([]);
    } finally {
      setAvailableLoading(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await contractService.getMyRoomOverview();
      setOverview(data);
      if (!data.contract && !data.room) {
        void loadAvailableRooms();
      } else {
        setAvailableRooms([]);
      }
    } catch (err) {
      setError(err);
      setOverview(null);
    } finally {
      setLoading(false);
    }
  }, [loadAvailableRooms]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          Tóm tắt thông tin phòng đang thuê, hóa đơn kỳ này, chỉ số điện nước và báo hỏng.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => onNavigate('incidents')}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Wrench className="h-4 w-4" />
            Báo hỏng nhanh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="h-4 w-28 animate-pulse rounded bg-slate-100" />
              <div className="mt-4 h-7 w-40 animate-pulse rounded bg-slate-100" />
              <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          error={error}
          title="Chưa tải được thông tin phòng của bạn"
          endpointHint="GET /api/contracts · /api/invoices · /api/utilities"
          onRetry={() => void loadData()}
        />
      ) : !overview || (!overview.room && !overview.contract) ? (
        <div className="space-y-6">
          <EmptyState
            icon={<DoorOpen className="h-5 w-5" />}
            title="Chưa có hợp đồng thuê phòng đang hiệu lực"
            description="Khi chủ trọ lập hợp đồng gắn với tài khoản của bạn, thông tin phòng, hóa đơn và chỉ số điện nước sẽ hiển thị tại đây."
            actionLabel="Xem thông báo"
            onAction={() => onNavigate('notifications')}
          />

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <Building2 className="h-4 w-4 text-emerald-600" />
                  Xem phòng còn trống
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Danh sách phòng đang ở trạng thái AVAILABLE. Chọn phòng phù hợp để liên hệ chủ trọ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadAvailableRooms()}
                disabled={availableLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${availableLoading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            </div>

            {availableLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 p-4">
                    <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
                    <div className="mt-3 h-6 w-32 animate-pulse rounded bg-slate-100" />
                    <div className="mt-2 h-3.5 w-3/4 animate-pulse rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : availableError ? (
              <ErrorState
                error={availableError}
                title="Chưa tải được danh sách phòng trống"
                endpointHint="GET /api/rooms/available"
                onRetry={() => void loadAvailableRooms()}
              />
            ) : availableRooms.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Hiện chưa có phòng trống nào. Vui lòng quay lại sau hoặc theo dõi thông báo.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {availableRooms.map((room) => (
                  <article
                    key={room.id}
                    className="flex flex-col justify-between rounded-lg border border-emerald-200 bg-emerald-50/30 p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-mono text-lg font-bold text-slate-900">
                            {room.room_code}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {room.building_name || 'Khu trọ'}
                            {room.floor !== undefined ? ` · Tầng ${room.floor}` : ''}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                          {getRoomStatusLabel(RoomStatus.AVAILABLE)}
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(room.price)}
                        <span className="font-sans text-xs font-normal text-slate-500"> / tháng</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {room.area ? `${room.area} m²` : 'Chưa cập nhật diện tích'}
                        {room.max_occupants ? ` · Tối đa ${room.max_occupants} người` : ''}
                      </p>
                      {room.building_address && (
                        <p className="mt-1 text-xs text-slate-500">{room.building_address}</p>
                      )}
                      {room.description && (
                        <p className="mt-2 text-xs text-slate-700">{room.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setContactRoom(room)}
                      className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Gửi yêu cầu / Liên hệ
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Room / Contract card */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Thông tin phòng thuê</span>
                <DoorOpen className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-slate-900">
                Phòng {overview.room?.room_code || overview.contract?.room_code || '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {overview.room?.building_name || overview.contract?.building_name || 'Khu trọ'}
                {overview.room?.floor !== undefined ? ` · Tầng ${overview.room.floor}` : ''}
                {overview.room?.area ? ` · ${overview.room.area} m²` : ''}
              </p>
              {overview.contract && (
                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Giá thuê tháng</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(overview.contract.monthly_rent)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tiền đặt cọc</span>
                    <span className="font-mono text-slate-700 tabular-nums">
                      {formatCurrency(overview.contract.deposit)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Thời hạn</span>
                    <span className="font-mono text-slate-700 tabular-nums">
                      {formatDate(overview.contract.start_date)} –{' '}
                      {formatDate(overview.contract.end_date)}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Latest Invoice card */}
            <section className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5">
              <div>
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-sm font-medium">Hóa đơn gần nhất</span>
                  <ReceiptText className="h-4 w-4 text-slate-400" />
                </div>
                {overview.latest_invoice ? (
                  <>
                    <p className="mt-3 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(
                        overview.latest_invoice.total_amount -
                          overview.latest_invoice.paid_amount
                      )}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className="font-mono text-slate-500">
                        Kỳ {formatBillingMonth(overview.latest_invoice.billing_month)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <InlineStatus
                        tone={
                          overview.latest_invoice.status === InvoiceStatus.PAID
                            ? 'emerald'
                            : overview.latest_invoice.status === InvoiceStatus.PARTIAL
                              ? 'amber'
                              : 'red'
                        }
                        icon={
                          overview.latest_invoice.status === InvoiceStatus.PAID
                            ? 'check'
                            : 'clock'
                        }
                        label={getInvoiceStatusLabel(overview.latest_invoice.status)}
                      />
                    </div>
                    <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600 font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="font-sans">Tổng hóa đơn</span>
                        <span>{formatCurrency(overview.latest_invoice.total_amount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans">Đã thanh toán</span>
                        <span className="text-emerald-700">
                          {formatCurrency(overview.latest_invoice.paid_amount)}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">
                    Chưa có hóa đơn nào được phát hành.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('invoices')}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800"
              >
                Xem tất cả hóa đơn
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>

            {/* Latest Utility Reading card */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-sm font-medium">Chỉ số điện nước gần nhất</span>
                <Gauge className="h-4 w-4 text-slate-400" />
              </div>
              {overview.latest_utility ? (
                <>
                  <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono">
                      Kỳ {formatBillingMonth(overview.latest_utility.billing_month)}
                    </span>
                    {overview.latest_utility.is_anomaly && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Tăng bất thường
                        </span>
                      </>
                    )}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-xs text-slate-500">Điện tiêu thụ</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                        {formatNumber(
                          overview.latest_utility.electric_new -
                            overview.latest_utility.electric_old
                        )}{' '}
                        <span className="text-xs font-normal text-slate-500">kWh</span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {overview.latest_utility.electric_old} →{' '}
                        {overview.latest_utility.electric_new}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Nước tiêu thụ</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                        {formatNumber(
                          overview.latest_utility.water_new -
                            overview.latest_utility.water_old
                        )}{' '}
                        <span className="text-xs font-normal text-slate-500">m³</span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {overview.latest_utility.water_old} →{' '}
                        {overview.latest_utility.water_new}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  Chưa có chỉ số điện nước được ghi nhận.
                </p>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Recent Incidents */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <Wrench className="h-4 w-4 text-slate-400" />
                  Yêu cầu sửa chữa gần đây
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('incidents')}
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                >
                  Xem tất cả
                </button>
              </div>
              {overview.recent_incidents.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Chưa có yêu cầu báo hỏng nào.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {overview.recent_incidents.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDate(item.created_at)}
                        </p>
                      </div>
                      <InlineStatus
                        tone={
                          item.status === IncidentStatus.RESOLVED
                            ? 'emerald'
                            : item.status === IncidentStatus.IN_PROGRESS
                              ? 'sky'
                              : 'amber'
                        }
                        label={getIncidentStatusLabel(item.status)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Recent Notifications */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <Bell className="h-4 w-4 text-slate-400" />
                  Thông báo mới từ ban quản lý
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('notifications')}
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                >
                  Xem tất cả
                </button>
              </div>
              {overview.recent_notifications.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Chưa có thông báo mới.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {overview.recent_notifications.map((note) => (
                    <li key={note.id} className="py-3 first:pt-0 last:pb-0">
                      <p className="text-sm font-medium text-slate-900">
                        {note.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {note.content || ''}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-slate-400">
                        {formatDate(note.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      <Modal
        open={Boolean(contactRoom)}
        title={`Liên hệ khu trọ ${contactRoom?.building_name || ''}`}
        description={
          contactRoom
            ? `Phòng ${contactRoom.room_code} · ${formatCurrency(contactRoom.price)}/tháng`
            : undefined
        }
        onClose={() => setContactRoom(null)}
        maxWidthClass="max-w-md"
      >
        {contactRoom && (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 text-sm">
              <p className="font-mono text-lg font-bold text-slate-900">
                Phòng {contactRoom.room_code}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {contactRoom.building_name || 'Khu trọ'}
                {contactRoom.floor !== undefined ? ` · Tầng ${contactRoom.floor}` : ''}
                {contactRoom.area ? ` · ${contactRoom.area} m²` : ''}
                {contactRoom.max_occupants ? ` · Tối đa ${contactRoom.max_occupants} người` : ''}
              </p>
              {contactRoom.building_address && (
                <p className="mt-1 text-xs text-slate-500">{contactRoom.building_address}</p>
              )}
              {contactRoom.description && (
                <p className="mt-2 text-xs text-slate-700">{contactRoom.description}</p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-900">Thông tin chủ trọ</p>
              <p className="mt-1 text-sm text-slate-700">
                {contactRoom.owner_name || 'Ban quản lý khu trọ'}
              </p>
              {contactRoom.owner_phone && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {contactRoom.owner_phone}
                </p>
              )}
              {contactRoom.owner_email && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {contactRoom.owner_email}
                </p>
              )}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                {contactRoom.owner_phone && (
                  <a
                    href={`tel:${contactRoom.owner_phone}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Gọi chủ trọ
                  </a>
                )}
                {contactRoom.owner_email && (
                  <a
                    href={`mailto:${contactRoom.owner_email}?subject=${encodeURIComponent(
                      `Yêu cầu xem phòng ${contactRoom.room_code} - ${contactRoom.building_name || ''}`,
                    )}&body=${encodeURIComponent(
                      `Xin chào ${contactRoom.owner_name || 'chủ trọ'},\nTôi muốn nhận thông tin và đặt lịch xem phòng ${contactRoom.room_code} tại ${contactRoom.building_name || 'khu trọ'}.\nXin cảm ơn.`,
                    )}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Gửi yêu cầu qua email
                  </a>
                )}
              </div>
              {!contactRoom.owner_phone && !contactRoom.owner_email && (
                <p className="mt-2 text-xs text-slate-500">
                  Chủ trọ chưa cập nhật thông tin liên hệ. Vui lòng liên hệ văn phòng ban quản lý.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
