import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Gauge,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  TableSkeleton,
} from '@/src/components/ui/States';
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage } from '@/src/services/api';
import { roomService } from '@/src/services/room.service';
import { utilityService } from '@/src/services/utility.service';
import type {
  Building,
  CreateUtilityReadingPayload,
  Room,
  ServiceConfig,
  ServiceConfigPayload,
  UtilityReading,
} from '@/src/types';
import {
  formatBillingMonth,
  formatCurrency,
  formatNumber,
  getCurrentBillingMonth,
} from '@/src/utils/format';

export function UtilitiesPage() {
  const toast = useToast();

  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth());
  const [anomalyOnly, setAnomalyOnly] = useState(false);

  const [services, setServices] = useState<ServiceConfig[]>([]);
  const [readings, setReadings] = useState<UtilityReading[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);

  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState<unknown>(null);

  const [readingsLoading, setReadingsLoading] = useState(true);
  const [readingsError, setReadingsError] = useState<unknown>(null);

  // Reading form
  const [readingForm, setReadingForm] = useState({
    room_id: '',
    billing_month: getCurrentBillingMonth(),
    electric_old: 0,
    electric_new: 0,
    water_old: 0,
    water_new: 0,
  });
  const [submittingReading, setSubmittingReading] = useState(false);

  // Service modal
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceConfig | null>(null);
  const [serviceForm, setServiceForm] = useState({
    building_id: '',
    name: '',
    unit: 'kWh',
    unit_price: 0,
    is_mandatory: false,
  });
  const [savingService, setSavingService] = useState(false);
  const [deletingService, setDeletingService] = useState<ServiceConfig | null>(null);

  const loadServices = useCallback(async () => {
    setServicesLoading(true);
    setServicesError(null);
    try {
      const list = await utilityService.getServices();
      setServices(list);
    } catch (err) {
      setServicesError(err);
      setServices([]);
    } finally {
      setServicesLoading(false);
    }
  }, []);

  const loadReadings = useCallback(async () => {
    setReadingsLoading(true);
    setReadingsError(null);
    try {
      const list = await utilityService.getReadings({
        billing_month: billingMonth,
        anomaly_only: anomalyOnly,
      });
      setReadings(list);
    } catch (err) {
      setReadingsError(err);
      setReadings([]);
    } finally {
      setReadingsLoading(false);
    }
  }, [billingMonth, anomalyOnly]);

  useEffect(() => {
    void loadServices();
    roomService
      .getRooms()
      .then((list) => setRooms(list))
      .catch(() => setRooms([]));
    roomService
      .getBuildings()
      .then((list) => setBuildings(list))
      .catch(() => setBuildings([]));
  }, [loadServices]);

  useEffect(() => {
    void loadReadings();
  }, [loadReadings]);

  const electricDelta = readingForm.electric_new - readingForm.electric_old;
  const waterDelta = readingForm.water_new - readingForm.water_old;

  const handleRecordReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readingForm.room_id) {
      toast.error('Thiếu phòng', 'Vui lòng chọn phòng.');
      return;
    }
    if (readingForm.electric_new < readingForm.electric_old) {
      toast.error('Chỉ số điện không hợp lệ', 'electric_new phải lớn hơn hoặc bằng electric_old.');
      return;
    }
    if (readingForm.water_new < readingForm.water_old) {
      toast.error('Chỉ số nước không hợp lệ', 'water_new phải lớn hơn hoặc bằng water_old.');
      return;
    }

    const payload: CreateUtilityReadingPayload = {
      room_id: Number(readingForm.room_id),
      billing_month: readingForm.billing_month,
      electric_old: readingForm.electric_old,
      electric_new: readingForm.electric_new,
      water_old: readingForm.water_old,
      water_new: readingForm.water_new,
    };

    setSubmittingReading(true);
    try {
      const result = await utilityService.recordReading(payload);
      if (result.is_anomaly) {
        toast.error(
          'Cảnh báo tiêu thụ bất thường',
          'Sản lượng điện/nước tăng hơn 30% so với kỳ trước.'
        );
      } else {
        toast.success('Đã ghi chỉ số điện nước', `Kỳ ${formatBillingMonth(readingForm.billing_month)}.`);
      }
      await loadReadings();
    } catch (err) {
      toast.error('Không thể lưu chỉ số', getErrorMessage(err));
    } finally {
      setSubmittingReading(false);
    }
  };

  const openCreateService = () => {
    setEditingService(null);
    setServiceForm({
      building_id: buildings[0] ? String(buildings[0].id) : '',
      name: '',
      unit: 'tháng',
      unit_price: 0,
      is_mandatory: false,
    });
    setServiceModalOpen(true);
  };

  const openEditService = (svc: ServiceConfig) => {
    setEditingService(svc);
    setServiceForm({
      building_id: String(svc.building_id),
      name: svc.name,
      unit: svc.unit,
      unit_price: svc.unit_price,
      is_mandatory: svc.is_mandatory,
    });
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceForm.building_id) {
      toast.error('Thiếu tòa nhà', 'Vui lòng chọn tòa nhà áp dụng dịch vụ.');
      return;
    }
    if (!serviceForm.name.trim() || !serviceForm.unit.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập tên dịch vụ và đơn vị tính.');
      return;
    }
    const payload: ServiceConfigPayload = {
      building_id: Number(serviceForm.building_id),
      name: serviceForm.name.trim(),
      unit: serviceForm.unit.trim(),
      unit_price: serviceForm.unit_price,
      is_mandatory: serviceForm.is_mandatory,
    };
    setSavingService(true);
    try {
      if (editingService) {
        await utilityService.updateService(editingService.id, payload);
        toast.success('Đã cập nhật đơn giá dịch vụ');
      } else {
        await utilityService.createService(payload);
        toast.success('Đã thêm dịch vụ mới');
      }
      setServiceModalOpen(false);
      await loadServices();
    } catch (err) {
      toast.error('Không thể lưu dịch vụ', getErrorMessage(err));
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async () => {
    if (!deletingService) return;
    setSavingService(true);
    try {
      await utilityService.deleteService(deletingService.id);
      toast.success('Đã xóa dịch vụ');
      setDeletingService(null);
      await loadServices();
    } catch (err) {
      toast.error('Không thể xóa dịch vụ', getErrorMessage(err));
    } finally {
      setSavingService(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Service Pricing Table */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Bảng cấu hình đơn giá dịch vụ
            </h2>
            <p className="text-xs text-slate-500">
              Thiết lập giá điện, nước, internet, rác, gửi xe dùng để lập hóa đơn tháng.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadServices()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${servicesLoading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
            <button
              type="button"
              onClick={openCreateService}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm dịch vụ
            </button>
          </div>
        </div>

        {servicesLoading ? (
          <TableSkeleton rows={4} columns={4} />
        ) : servicesError ? (
          <div className="p-5">
            <ErrorState
              error={servicesError}
              title="Chưa tải được bảng đơn giá dịch vụ"
              endpointHint="GET /api/services"
              onRetry={() => void loadServices()}
            />
          </div>
        ) : services.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Chưa có cấu hình đơn giá nào"
              description="Thêm đơn giá điện, nước và các dịch vụ phụ phí khác để hệ thống tính hóa đơn tự động."
              actionLabel="Thêm dịch vụ đầu tiên"
              onAction={openCreateService}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Tên dịch vụ</th>
                  <th className="px-5 py-3">Đơn vị tính</th>
                  <th className="px-5 py-3 text-right">Đơn giá (VND)</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{svc.name}</p>
                      {svc.building_name && (
                        <p className="text-xs text-slate-500">{svc.building_name}</p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{svc.unit}</td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(svc.unit_price)}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium">
                      <span
                        className={
                          svc.is_mandatory ? 'text-emerald-700' : 'text-slate-500'
                        }
                      >
                        {svc.is_mandatory ? 'Bắt buộc' : 'Tùy chọn'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditService(svc)}
                          className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label={`Sửa ${svc.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingService(svc)}
                          className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Xóa ${svc.name}`}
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
      </section>

      {/* Section 2: Utility Reading Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <Gauge className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ghi chỉ số điện nước định kỳ
            </h2>
            <p className="text-xs text-slate-500">
              Nhập chỉ số cũ và mới theo tháng · Hệ thống tự đánh dấu cảnh báo đỏ nếu máy chủ trả về <code className="font-mono">is_anomaly = true</code>.
            </p>
          </div>
        </div>

        <form onSubmit={handleRecordReading} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phòng (room_id)
              </label>
              {rooms.length > 0 ? (
                <select
                  value={readingForm.room_id}
                  onChange={(e) =>
                    setReadingForm((prev) => ({ ...prev, room_id: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="">Chọn phòng</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.room_code} {r.building_name ? `· ${r.building_name}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={readingForm.room_id}
                  onChange={(e) =>
                    setReadingForm((prev) => ({ ...prev, room_id: e.target.value }))
                  }
                  placeholder="Nhập mã room_id (VD: P101)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Kỳ ghi (billing_month)
              </label>
              <input
                type="month"
                value={readingForm.billing_month}
                onChange={(e) =>
                  setReadingForm((prev) => ({
                    ...prev,
                    billing_month: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex flex-col justify-end text-xs text-slate-600 font-mono tabular-nums">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                Điện: <strong className={electricDelta < 0 ? 'text-red-600' : 'text-slate-900'}>{electricDelta} kWh</strong>
                <span className="mx-2 text-slate-300">·</span>
                Nước: <strong className={waterDelta < 0 ? 'text-red-600' : 'text-slate-900'}>{waterDelta} m³</strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Điện cũ (electric_old)
              </label>
              <input
                type="number"
                min={0}
                value={readingForm.electric_old}
                onChange={(e) =>
                  setReadingForm((prev) => ({
                    ...prev,
                    electric_old: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Điện mới (electric_new)
              </label>
              <input
                type="number"
                min={0}
                value={readingForm.electric_new}
                onChange={(e) =>
                  setReadingForm((prev) => ({
                    ...prev,
                    electric_new: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nước cũ (water_old)
              </label>
              <input
                type="number"
                min={0}
                value={readingForm.water_old}
                onChange={(e) =>
                  setReadingForm((prev) => ({
                    ...prev,
                    water_old: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nước mới (water_new)
              </label>
              <input
                type="number"
                min={0}
                value={readingForm.water_new}
                onChange={(e) =>
                  setReadingForm((prev) => ({
                    ...prev,
                    water_new: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submittingReading}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
            >
              {submittingReading ? 'Đang lưu...' : 'Lưu chỉ số kỳ này'}
            </button>
          </div>
        </form>
      </section>

      {/* Section 3: Readings History Table */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Lịch sử chỉ số đã ghi
            </h2>
            <p className="text-xs text-slate-500">
              Kiểm tra các phòng tăng bất thường để rà soát trước khi chốt hóa đơn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="month"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              aria-label="Lọc kỳ ghi chỉ số"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-700 outline-none focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={() => setAnomalyOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                anomalyOnly
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Chỉ xem bất thường
            </button>
          </div>
        </div>

        {readingsLoading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : readingsError ? (
          <div className="p-5">
            <ErrorState
              error={readingsError}
              title="Chưa tải được lịch sử chỉ số điện nước"
              endpointHint="GET /api/utilities"
              onRetry={() => void loadReadings()}
            />
          </div>
        ) : readings.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Chưa có bản ghi chỉ số nào cho kỳ này"
              description="Sử dụng biểu mẫu phía trên để ghi nhận chỉ số điện và nước đầu tiên."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Phòng</th>
                  <th className="px-5 py-3">Kỳ</th>
                  <th className="px-5 py-3 text-right">Điện (Cũ → Mới)</th>
                  <th className="px-5 py-3 text-right">Tiêu thụ điện</th>
                  <th className="px-5 py-3 text-right">Nước (Cũ → Mới)</th>
                  <th className="px-5 py-3 text-right">Tiêu thụ nước</th>
                  <th className="px-5 py-3">Kiểm tra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {readings.map((row) => {
                  const eUsage =
                    row.electric_consumption ?? row.electric_new - row.electric_old;
                  const wUsage = row.water_consumption ?? row.water_new - row.water_old;
                  return (
                    <tr
                      key={row.id}
                      className={
                        row.is_anomaly ? 'bg-red-50/40 hover:bg-red-50/70' : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                        {row.room_code || row.room_id}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {formatBillingMonth(row.billing_month)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {row.electric_old} → {row.electric_new}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatNumber(eUsage)} kWh
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {row.water_old} → {row.water_new}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatNumber(wUsage)} m³
                      </td>
                      <td className="px-5 py-3">
                        {row.is_anomaly ? (
                          <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700 whitespace-nowrap">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Bất thường
                          </span>
                        ) : (
                          <span className="text-xs text-emerald-700 font-medium">
                            Bình thường
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Service Modal */}
      <Modal
        open={serviceModalOpen}
        title={editingService ? `Sửa dịch vụ ${editingService.name}` : 'Thêm dịch vụ mới'}
        onClose={() => setServiceModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tòa nhà áp dụng
            </label>
            <select
              value={serviceForm.building_id}
              onChange={(e) =>
                setServiceForm((prev) => ({ ...prev, building_id: e.target.value }))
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
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tên dịch vụ
            </label>
            <input
              type="text"
              value={serviceForm.name}
              onChange={(e) =>
                setServiceForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="Ví dụ: Điện sinh hoạt, Nước máy, Wifi..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Đơn vị tính
              </label>
              <input
                type="text"
                value={serviceForm.unit}
                onChange={(e) =>
                  setServiceForm((prev) => ({ ...prev, unit: e.target.value }))
                }
                placeholder="kWh / m³ / tháng"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Đơn giá (VND)
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={serviceForm.unit_price}
                onChange={(e) =>
                  setServiceForm((prev) => ({
                    ...prev,
                    unit_price: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={serviceForm.is_mandatory}
              onChange={(e) =>
                setServiceForm((prev) => ({ ...prev, is_mandatory: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Bắt buộc trong hóa đơn tháng
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setServiceModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingService}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {savingService ? 'Đang lưu...' : 'Lưu dịch vụ'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingService)}
        title="Xác nhận xóa dịch vụ"
        message={`Bạn có chắc muốn xóa dịch vụ "${deletingService?.name || ''}"?`}
        confirmLabel="Xóa"
        destructive
        loading={savingService}
        onConfirm={() => void handleDeleteService()}
        onClose={() => setDeletingService(null)}
      />
    </div>
  );
}
