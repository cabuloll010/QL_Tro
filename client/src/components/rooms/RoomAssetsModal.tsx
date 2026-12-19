import React, { useCallback, useEffect, useState } from 'react';
import { Package, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { ConfirmDialog, ErrorState, Modal } from '@/src/components/ui/States';
import { useToast } from '@/src/context/ToastContext';
import { assetService } from '@/src/services/asset.service';
import { getErrorMessage } from '@/src/services/api';
import {
  AssetCategory,
  AssetCondition,
  type Room,
  type RoomAsset,
  type RoomAssetPayload,
} from '@/src/types';
import { getAssetCategoryLabel, getAssetConditionLabel } from '@/src/utils/format';

interface AssetFormState {
  name: string;
  category: AssetCategory;
  quantity: number;
  condition: AssetCondition;
  note: string;
}

const EMPTY_ASSET_FORM: AssetFormState = {
  name: '',
  category: AssetCategory.OTHER,
  quantity: 1,
  condition: AssetCondition.GOOD,
  note: '',
};

const CONDITION_STYLE: Record<AssetCondition, string> = {
  [AssetCondition.GOOD]: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  [AssetCondition.FAIR]: 'text-amber-700 bg-amber-50 border-amber-200',
  [AssetCondition.DAMAGED]: 'text-red-700 bg-red-50 border-red-200',
};

export function RoomAssetsModal({
  room,
  onClose,
}: {
  room: Room | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const roomId = room?.id ?? null;
  const [assets, setAssets] = useState<RoomAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<RoomAsset | null>(null);
  const [form, setForm] = useState<AssetFormState>(EMPTY_ASSET_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingAsset, setDeletingAsset] = useState<RoomAsset | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAssets = useCallback(async () => {
    if (roomId === null) return;
    setLoading(true);
    setError(null);
    try {
      const list = await assetService.getRoomAssets(roomId);
      setAssets(list);
    } catch (err) {
      setError(err);
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    setFormOpen(false);
    setEditingAsset(null);
    setDeletingAsset(null);
    setAssets([]);
    setError(null);
    if (roomId !== null) {
      void loadAssets();
    }
  }, [roomId, loadAssets]);

  const openCreateForm = () => {
    setEditingAsset(null);
    setForm(EMPTY_ASSET_FORM);
    setFormOpen(true);
  };

  const openEditForm = (asset: RoomAsset) => {
    setEditingAsset(asset);
    setForm({
      name: asset.name,
      category: asset.category,
      quantity: asset.quantity,
      condition: asset.condition,
      note: asset.note || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roomId === null) return;
    if (!form.name.trim()) {
      toast.error('Thiếu tên tài sản', 'Vui lòng nhập tên thiết bị hoặc tài sản.');
      return;
    }
    if (!Number.isInteger(form.quantity) || form.quantity < 1) {
      toast.error('Số lượng không hợp lệ', 'Số lượng tài sản phải từ 1 trở lên.');
      return;
    }
    const payload: RoomAssetPayload = {
      name: form.name.trim(),
      category: form.category,
      quantity: form.quantity,
      condition: form.condition,
      note: form.note.trim() || null,
    };
    setSaving(true);
    try {
      if (editingAsset) {
        await assetService.updateRoomAsset(roomId, editingAsset.id, payload);
        toast.success('Đã cập nhật tài sản', `${payload.name} đã được lưu.`);
      } else {
        await assetService.createRoomAsset(roomId, payload);
        toast.success('Đã thêm tài sản', `${payload.name} đã được bàn giao cho phòng.`);
      }
      setFormOpen(false);
      setEditingAsset(null);
      setForm(EMPTY_ASSET_FORM);
      await loadAssets();
    } catch (err) {
      toast.error('Không thể lưu tài sản', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingAsset || roomId === null) return;
    setDeleting(true);
    try {
      await assetService.deleteRoomAsset(roomId, deletingAsset.id);
      toast.success('Đã xóa tài sản', deletingAsset.name);
      setDeletingAsset(null);
      await loadAssets();
    } catch (err) {
      toast.error('Không thể xóa tài sản', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Modal
        open={Boolean(room)}
        title={`Tài sản phòng ${room?.room_code ?? ''}`}
        description="Danh sách thiết bị bàn giao kèm tình trạng hiện tại của phòng."
        onClose={onClose}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              {loading ? 'Đang tải...' : `${assets.length} tài sản`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAssets()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm tài sản
              </button>
            </div>
          </div>

          {formOpen && (
            <form
              onSubmit={handleSave}
              className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {editingAsset ? `Sửa: ${editingAsset.name}` : 'Thêm tài sản mới'}
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tên tài sản
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Ví dụ: Tivi Samsung 43 inch"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Loại tài sản
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category: e.target.value as AssetCategory,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    {Object.values(AssetCategory).map((category) => (
                      <option key={category} value={category}>
                        {getAssetCategoryLabel(category)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Số lượng
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.quantity}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        quantity: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tình trạng bàn giao
                  </label>
                  <select
                    value={form.condition}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        condition: e.target.value as AssetCondition,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    {Object.values(AssetCondition).map((condition) => (
                      <option key={condition} value={condition}>
                        {getAssetConditionLabel(condition)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Ghi chú
                  </label>
                  <input
                    type="text"
                    value={form.note}
                    onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                    placeholder="Tình trạng cụ thể khi bàn giao..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingAsset(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? 'Đang lưu...' : editingAsset ? 'Lưu thay đổi' : 'Thêm tài sản'}
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="h-12 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : error ? (
            <ErrorState
              error={error}
              title="Chưa tải được danh sách tài sản"
              endpointHint="GET /api/rooms/:id/assets"
              onRetry={() => void loadAssets()}
            />
          ) : assets.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-dashed border-slate-200 py-8 text-center">
              <Package className="h-6 w-6 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                Phòng chưa có tài sản nào
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Thêm tivi, máy lạnh, tủ lạnh hoặc bàn ghế để theo dõi bàn giao.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="px-3 py-2.5">Tài sản</th>
                    <th className="px-3 py-2.5">Loại</th>
                    <th className="px-3 py-2.5 text-right">SL</th>
                    <th className="px-3 py-2.5">Tình trạng</th>
                    <th className="px-3 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-900">{asset.name}</p>
                        {asset.note && (
                          <p className="mt-0.5 text-xs text-slate-500">{asset.note}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {getAssetCategoryLabel(asset.category)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {asset.quantity}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                            CONDITION_STYLE[asset.condition] || CONDITION_STYLE[AssetCondition.GOOD]
                          }`}
                        >
                          {getAssetConditionLabel(asset.condition)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(asset)}
                            className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                            aria-label={`Sửa ${asset.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingAsset(asset)}
                            className="inline-flex items-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Xóa ${asset.name}`}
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
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingAsset)}
        title="Xác nhận xóa tài sản"
        message={`Bạn có chắc muốn xóa "${deletingAsset?.name || ''}" khỏi phòng ${room?.room_code || ''}?`}
        confirmLabel="Xóa tài sản"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeletingAsset(null)}
      />
    </>
  );
}
