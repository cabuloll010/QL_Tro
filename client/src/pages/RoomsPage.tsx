import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  DoorClosed,
  LayoutGrid,
  List,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { RoomAssetsModal } from '@/src/components/rooms/RoomAssetsModal';
import {
  CardGridSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
} from '@/src/components/ui/States';
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage } from '@/src/services/api';
import { roomService } from '@/src/services/room.service';
import { RoomStatus, type Building, type Room, type RoomPayload } from '@/src/types';
import { formatCurrency, getRoomStatusLabel } from '@/src/utils/format';

const ROOM_STATUS_STYLE: Record<
  RoomStatus,
  {
    cardClass: string;
    labelClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  [RoomStatus.AVAILABLE]: {
    cardClass: 'border-emerald-300 bg-emerald-50/60',
    labelClass: 'text-emerald-700',
    icon: CheckCircle2,
  },
  [RoomStatus.OCCUPIED]: {
    cardClass: 'border-orange-300 bg-orange-50/60',
    labelClass: 'text-orange-700',
    icon: DoorClosed,
  },
  [RoomStatus.MAINTENANCE]: {
    cardClass: 'border-slate-300 bg-slate-100/80',
    labelClass: 'text-slate-600',
    icon: Wrench,
  },
};

interface RoomFormState {
  building_id: string;
  floor: number;
  room_code: string;
  area?: number;
  price: number;
  max_occupants?: number;
  status: RoomStatus;
  description: string;
}

const EMPTY_ROOM_FORM: RoomFormState = {
  building_id: '',
  floor: 1,
  room_code: '',
  area: 25,
  price: 3500000,
  max_occupants: 2,
  status: RoomStatus.AVAILABLE,
  description: '',
};

export function RoomsPage() {
  const toast = useToast();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [statusFilter, setStatusFilter] = useState<RoomStatus | ''>('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'floor' | 'list'>('floor');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Room modal
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomForm, setRoomForm] = useState<RoomFormState>(EMPTY_ROOM_FORM);
  const [savingRoom, setSavingRoom] = useState(false);

  // Building modal
  const [buildingModalOpen, setBuildingModalOpen] = useState(false);
  const [buildingForm, setBuildingForm] = useState({
    name: '',
    address: '',
    total_floors: 3,
  });
  const [savingBuilding, setSavingBuilding] = useState(false);

  // Delete dialog
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Room assets modal
  const [assetsRoom, setAssetsRoom] = useState<Room | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [buildingList, roomList] = await Promise.all([
        roomService.getBuildings(),
        roomService.getRooms({
          building_id: selectedBuildingId || undefined,
          status: statusFilter,
          search,
        }),
      ]);
      setBuildings(buildingList);
      setRooms(roomList);
    } catch (err) {
      setError(err);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, [selectedBuildingId, statusFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const roomsByBuilding = useMemo(() => {
    const buildingMap = new Map(buildings.map((building) => [building.id, building]));
    const map = new Map<
      number,
      {
        buildingId: number;
        buildingName: string;
        address: string;
        floorMap: Map<number, Room[]>;
      }
    >();

    rooms.forEach((room) => {
      const floor = Number(room.floor) || 0;
      let group = map.get(room.building_id);
      if (!group) {
        const building = buildingMap.get(room.building_id);
        group = {
          buildingId: room.building_id,
          buildingName: room.building_name || building?.name || 'Khu trọ',
          address: building?.address || '',
          floorMap: new Map<number, Room[]>(),
        };
        map.set(room.building_id, group);
      }
      const list = group.floorMap.get(floor) || [];
      list.push(room);
      group.floorMap.set(floor, list);
    });

    return Array.from(map.values())
      .sort(
        (a, b) =>
          a.buildingName.localeCompare(b.buildingName, 'vi') || a.buildingId - b.buildingId,
      )
      .map((group) => ({
        buildingId: group.buildingId,
        buildingName: group.buildingName,
        address: group.address,
        floors: Array.from(group.floorMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([floor, list]) => ({
            floor,
            rooms: [...list].sort((a, b) => a.room_code.localeCompare(b.room_code, 'vi')),
          })),
      }));
  }, [rooms, buildings]);

  const statusCounts = useMemo(() => {
    return rooms.reduce(
      (acc, r) => {
        acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      },
      {
        [RoomStatus.AVAILABLE]: 0,
        [RoomStatus.OCCUPIED]: 0,
        [RoomStatus.MAINTENANCE]: 0,
      } as Record<RoomStatus, number>
    );
  }, [rooms]);

  const openCreateRoom = () => {
    setEditingRoom(null);
    setRoomForm({
      ...EMPTY_ROOM_FORM,
      building_id: selectedBuildingId || (buildings[0] ? String(buildings[0].id) : ''),
    });
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: Room) => {
    setEditingRoom(room);
    setRoomForm({
      building_id: String(room.building_id),
      floor: room.floor,
      room_code: room.room_code,
      area: room.area ?? 25,
      price: room.price,
      max_occupants: room.max_occupants ?? 2,
      status: room.status,
      description: room.description || '',
    });
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomForm.building_id) {
      toast.error('Thiếu tòa nhà', 'Vui lòng chọn tòa nhà cho phòng.');
      return;
    }
    if (!roomForm.room_code.trim()) {
      toast.error('Thiếu mã phòng', 'Vui lòng nhập mã phòng (ví dụ: P101).');
      return;
    }
    if (roomForm.price < 0 || roomForm.floor < 1) {
      toast.error('Giá trị không hợp lệ', 'Tầng phải từ 1 trở lên và giá thuê không được âm.');
      return;
    }

    const payload: RoomPayload = {
      building_id: Number(roomForm.building_id),
      floor: roomForm.floor,
      room_code: roomForm.room_code.trim(),
      price: roomForm.price,
      area: roomForm.area ?? null,
      max_occupants: roomForm.max_occupants ?? 1,
      status: roomForm.status,
      description: roomForm.description.trim() || null,
    };

    setSavingRoom(true);
    try {
      if (editingRoom) {
        await roomService.updateRoom(editingRoom.id, payload);
        toast.success('Đã cập nhật phòng', `Phòng ${payload.room_code} đã được lưu.`);
      } else {
        await roomService.createRoom(payload);
        toast.success('Đã thêm phòng mới', `Đã tạo phòng ${payload.room_code}.`);
      }
      setRoomModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error('Không thể lưu phòng', getErrorMessage(err));
    } finally {
      setSavingRoom(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!deletingRoom) return;
    setDeleting(true);
    try {
      await roomService.deleteRoom(deletingRoom.id);
      toast.success('Đã xóa phòng', `Phòng ${deletingRoom.room_code} đã được xóa.`);
      setDeletingRoom(null);
      await loadData();
    } catch (err) {
      toast.error('Không thể xóa phòng', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buildingForm.name.trim() || !buildingForm.address.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập tên và địa chỉ tòa nhà.');
      return;
    }
    setSavingBuilding(true);
    try {
      const created = await roomService.createBuilding({
        name: buildingForm.name.trim(),
        address: buildingForm.address.trim(),
        total_floors: Number(buildingForm.total_floors) || 1,
      });
      toast.success('Đã thêm khu trọ', created.name);
      setBuildingModalOpen(false);
      setBuildingForm({ name: '', address: '', total_floors: 3 });
      await loadData();
    } catch (err) {
      toast.error('Không thể tạo tòa nhà', getErrorMessage(err));
    } finally {
      setSavingBuilding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedBuildingId}
              onChange={(e) => setSelectedBuildingId(e.target.value)}
              aria-label="Chọn tòa nhà"
              className="rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-700 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            >
              <option value="">Tất cả tòa nhà</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã phòng, mô tả..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setBuildingModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Building2 className="h-4 w-4" />
            Thêm tòa nhà
          </button>
          <button
            type="button"
            onClick={openCreateRoom}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Thêm phòng
          </button>
        </div>
      </div>

      {/* Interactive Status Filter Bar + Legend */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          role="group"
          aria-label="Lọc trạng thái phòng"
        >
          {(
            [
              { value: '', label: `Tất cả (${rooms.length})` },
              {
                value: RoomStatus.AVAILABLE,
                label: `Trống (${statusCounts.AVAILABLE})`,
              },
              {
                value: RoomStatus.OCCUPIED,
                label: `Đang thuê (${statusCounts.OCCUPIED})`,
              },
              {
                value: RoomStatus.MAINTENANCE,
                label: `Bảo trì (${statusCounts.MAINTENANCE})`,
              },
            ] as const
          ).map((item) => {
            const active = statusFilter === item.value;
            return (
              <button
                key={item.value || 'ALL'}
                type="button"
                onClick={() => setStatusFilter(item.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
            role="group"
            aria-label="Chế độ hiển thị phòng"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Danh sách
            </button>
            <button
              type="button"
              onClick={() => setViewMode('floor')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'floor'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Sơ đồ tầng
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Trống (AVAILABLE)
            </span>
            <span className="inline-flex items-center gap-1.5 text-orange-700">
              <DoorClosed className="h-3.5 w-3.5" />
              Đang thuê (OCCUPIED)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <Wrench className="h-3.5 w-3.5" />
              Bảo trì (MAINTENANCE)
            </span>
          </div>
        </div>
      </div>

      {/* Floor plan / list view */}
      {loading ? (
        <CardGridSkeleton count={8} />
      ) : error ? (
        <ErrorState
          error={error}
          title="Chưa tải được sơ đồ phòng"
          endpointHint="GET /api/buildings · GET /api/rooms"
          onRetry={() => void loadData()}
        />
      ) : roomsByBuilding.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="Chưa có phòng nào phù hợp"
          description="Thêm tòa nhà hoặc phòng mới, hoặc thay đổi bộ lọc trạng thái để xem sơ đồ theo từng tầng."
          actionLabel="Thêm phòng mới"
          onAction={openCreateRoom}
        />
      ) : viewMode === 'floor' ? (
        <div className="space-y-6">
          {roomsByBuilding.map((building) => (
            <section
              key={building.buildingId}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Building2 className="h-4 w-4 text-emerald-600" />
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    {building.buildingName}
                  </h2>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    · {building.floors.reduce((sum, item) => sum + item.rooms.length, 0)} phòng
                  </span>
                </div>
                {building.address && (
                  <span className="text-xs text-slate-500">{building.address}</span>
                )}
              </div>

              <div className="space-y-4">
                {building.floors.map(({ floor, rooms: floorRooms }) => (
                  <div
                    key={floor}
                    className="grid grid-cols-1 gap-3 sm:grid-cols-[96px_1fr]"
                  >
                    <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:justify-center sm:border-r sm:border-slate-100 sm:pr-3">
                      <span className="font-display text-sm font-semibold text-slate-800">
                        {floor === 0 ? 'Tầng trệt' : `Tầng ${floor}`}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {floorRooms.length} phòng
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                      {floorRooms.map((room) => {
                        const style = ROOM_STATUS_STYLE[room.status] || ROOM_STATUS_STYLE.AVAILABLE;
                        const StatusIcon = style.icon;
                        return (
                          <article
                            key={room.id}
                            className={`flex flex-col justify-between rounded-lg border p-3 transition-colors ${style.cardClass}`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-mono text-sm font-bold text-slate-900">
                                  {room.room_code}
                                </h3>
                                <StatusIcon className={`h-3.5 w-3.5 shrink-0 ${style.labelClass}`} />
                              </div>
                              <p className={`mt-1 text-[11px] font-semibold ${style.labelClass}`}>
                                {getRoomStatusLabel(room.status)}
                              </p>
                              <p className="mt-2 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                {formatCurrency(room.price)}
                                <span className="font-sans font-normal text-slate-500">
                                  {' '}
                                  / tháng
                                </span>
                              </p>
                              <p className="mt-1 text-[11px] text-slate-600">
                                {room.area ? `${room.area} m²` : ''}
                                {room.area && room.max_occupants ? ' · ' : ''}
                                {room.max_occupants ? `Tối đa ${room.max_occupants} người` : ''}
                              </p>
                              {room.description && (
                                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                                  {room.description}
                                </p>
                              )}
                            </div>

                            <div className="mt-3 flex items-center gap-1 border-t border-slate-200/70 pt-2">
                              <button
                                type="button"
                                onClick={() => openEditRoom(room)}
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50"
                              >
                                <Pencil className="h-3 w-3" />
                                Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssetsRoom(room)}
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                              >
                                <Package className="h-3 w-3" />
                                Tài sản
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingRoom(room)}
                                className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-1 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                aria-label={`Xóa phòng ${room.room_code}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">Khu trọ / Tầng</th>
                  <th className="px-4 py-3">Phòng</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Giá thuê</th>
                  <th className="px-4 py-3 text-right">Diện tích</th>
                  <th className="px-4 py-3 text-right">Sức chứa</th>
                  <th className="px-4 py-3">Mô tả</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roomsByBuilding.flatMap((building) =>
                  building.floors.flatMap(({ floor, rooms: floorRooms }) =>
                    floorRooms.map((room) => {
                      const style = ROOM_STATUS_STYLE[room.status] || ROOM_STATUS_STYLE.AVAILABLE;
                      const StatusIcon = style.icon;
                      return (
                        <tr key={room.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-900">{building.buildingName}</p>
                            <p className="text-xs text-slate-500">
                              {floor === 0 ? 'Tầng trệt' : `Tầng ${floor}`}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 font-mono font-semibold text-slate-900">
                            {room.room_code}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${style.labelClass}`}
                            >
                              <StatusIcon className="h-3.5 w-3.5" />
                              {getRoomStatusLabel(room.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                            {formatCurrency(room.price)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {room.area ? `${room.area} m²` : '—'}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-slate-600 tabular-nums">
                            {room.max_occupants ?? '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="line-clamp-1 max-w-[220px] text-xs text-slate-600">
                              {room.description || '—'}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditRoom(room)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Sửa
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssetsRoom(room)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 whitespace-nowrap"
                              >
                                <Package className="h-3.5 w-3.5" />
                                Tài sản
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingRoom(room)}
                                className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                aria-label={`Xóa phòng ${room.room_code}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }),
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Room Modal */}
      <Modal
        open={roomModalOpen}
        title={editingRoom ? `Sửa thông tin phòng ${editingRoom.room_code}` : 'Thêm phòng mới'}
        description="Cập nhật mã phòng, tầng, giá thuê và trạng thái hiển thị trên sơ đồ."
        onClose={() => setRoomModalOpen(false)}
      >
        <form onSubmit={handleSaveRoom} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tòa nhà
            </label>
            <select
              value={roomForm.building_id}
              onChange={(e) =>
                setRoomForm((prev) => ({ ...prev, building_id: e.target.value }))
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Mã phòng
              </label>
              <input
                type="text"
                value={roomForm.room_code}
                onChange={(e) =>
                  setRoomForm((prev) => ({ ...prev, room_code: e.target.value }))
                }
                placeholder="P101"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Tầng (floor)
              </label>
              <input
                type="number"
                min={1}
                value={roomForm.floor}
                onChange={(e) =>
                  setRoomForm((prev) => ({
                    ...prev,
                    floor: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Giá thuê (VND)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={roomForm.price}
                onChange={(e) =>
                  setRoomForm((prev) => ({
                    ...prev,
                    price: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Diện tích (m²)
              </label>
              <input
                type="number"
                min={5}
                value={roomForm.area ?? ''}
                onChange={(e) =>
                  setRoomForm((prev) => ({
                    ...prev,
                    area: Number(e.target.value) || undefined,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Sức chứa
              </label>
              <input
                type="number"
                min={1}
                value={roomForm.max_occupants ?? ''}
                onChange={(e) =>
                  setRoomForm((prev) => ({
                    ...prev,
                    max_occupants: Number(e.target.value) || undefined,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Trạng thái phòng
            </label>
            <select
              value={roomForm.status}
              onChange={(e) =>
                setRoomForm((prev) => ({
                  ...prev,
                  status: e.target.value as RoomStatus,
                }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value={RoomStatus.AVAILABLE}>Trống (AVAILABLE)</option>
              <option value={RoomStatus.OCCUPIED}>Đang thuê (OCCUPIED)</option>
              <option value={RoomStatus.MAINTENANCE}>Bảo trì (MAINTENANCE)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Ghi chú
            </label>
            <textarea
              rows={2}
              value={roomForm.description}
              onChange={(e) =>
                setRoomForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Nội thất đi kèm, hướng ban công..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingRoom}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {savingRoom ? 'Đang lưu...' : editingRoom ? 'Lưu thay đổi' : 'Tạo phòng'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Building Modal */}
      <Modal
        open={buildingModalOpen}
        title="Thêm khu trọ / tòa nhà"
        onClose={() => setBuildingModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveBuilding} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tên tòa nhà
            </label>
            <input
              type="text"
              value={buildingForm.name}
              onChange={(e) =>
                setBuildingForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="Ví dụ: Khu A — Nguyễn Trãi"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Địa chỉ
            </label>
            <input
              type="text"
              value={buildingForm.address}
              onChange={(e) =>
                setBuildingForm((prev) => ({ ...prev, address: e.target.value }))
              }
              placeholder="Số nhà, đường, quận/huyện..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Số tầng
            </label>
            <input
              type="number"
              min={1}
              value={buildingForm.total_floors}
              onChange={(e) =>
                setBuildingForm((prev) => ({
                  ...prev,
                  total_floors: Number(e.target.value) || 1,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBuildingModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingBuilding}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {savingBuilding ? 'Đang tạo...' : 'Lưu tòa nhà'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingRoom)}
        title="Xác nhận xóa phòng"
        message={`Bạn có chắc muốn xóa phòng ${deletingRoom?.room_code || ''}? Thao tác này không thể hoàn tác nếu backend thực thi xóa vĩnh viễn.`}
        confirmLabel="Xóa phòng"
        destructive
        loading={deleting}
        onConfirm={() => void handleDeleteRoom()}
        onClose={() => setDeletingRoom(null)}
      />

      <RoomAssetsModal room={assetsRoom} onClose={() => setAssetsRoom(null)} />
    </div>
  );
}
