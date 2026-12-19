import {
  AssetCategory,
  AssetCondition,
  ContractStatus,
  ExpenseCategory,
  IncidentPriority,
  IncidentStatus,
  InvoiceStatus,
  NotificationScope,
  PaymentMethod,
  RoomStatus,
  UserRole,
} from '@/src/types';

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '0 ₫';
  }
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactCurrency(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)} k`;
  }
  return `${amount}`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '0';
  }
  return new Intl.NumberFormat('vi-VN').format(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function getCurrentBillingMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatBillingMonth(value: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `T${Number(match[2])}/${match[1]}`;
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case UserRole.ADMIN:
      return 'Quản trị viên';
    case UserRole.LANDLORD:
      return 'Chủ trọ';
    case UserRole.TENANT:
      return 'Người thuê';
  }
}

export function getRoomStatusLabel(status: RoomStatus): string {
  switch (status) {
    case RoomStatus.AVAILABLE:
      return 'Trống';
    case RoomStatus.OCCUPIED:
      return 'Đang thuê';
    case RoomStatus.MAINTENANCE:
      return 'Bảo trì';
  }
}

export function getContractStatusLabel(status: ContractStatus): string {
  switch (status) {
    case ContractStatus.ACTIVE:
      return 'Đang hiệu lực';
    case ContractStatus.EXPIRING:
      return 'Sắp hết hạn';
    case ContractStatus.ENDED:
      return 'Đã kết thúc';
  }
}

export function getInvoiceStatusLabel(status: InvoiceStatus): string {
  switch (status) {
    case InvoiceStatus.UNPAID:
      return 'Chưa thanh toán';
    case InvoiceStatus.PARTIAL:
      return 'Thanh toán một phần';
    case InvoiceStatus.PAID:
      return 'Đã thanh toán';
  }
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case PaymentMethod.CASH:
      return 'Tiền mặt';
    case PaymentMethod.BANK_TRANSFER:
      return 'Chuyển khoản';
  }
}

export function getIncidentPriorityLabel(priority: IncidentPriority): string {
  switch (priority) {
    case IncidentPriority.LOW:
      return 'Thấp';
    case IncidentPriority.MEDIUM:
      return 'Trung bình';
    case IncidentPriority.HIGH:
      return 'Cao';
  }
}

export function getIncidentStatusLabel(status: IncidentStatus): string {
  switch (status) {
    case IncidentStatus.OPEN:
      return 'Mới tiếp nhận';
    case IncidentStatus.IN_PROGRESS:
      return 'Đang xử lý';
    case IncidentStatus.RESOLVED:
      return 'Đã hoàn thành';
  }
}

export function getNotificationScopeLabel(scope: NotificationScope): string {
  switch (scope) {
    case NotificationScope.ALL:
      return 'Toàn bộ khu trọ';
    case NotificationScope.BUILDING:
      return 'Theo tòa nhà';
    case NotificationScope.TENANT:
      return 'Cá nhân người thuê';
  }
}

export function getExpenseCategoryLabel(category: ExpenseCategory): string {
  switch (category) {
    case ExpenseCategory.MAINTENANCE:
      return 'Bảo trì / sửa chữa';
    case ExpenseCategory.ELECTRICITY:
      return 'Điện chung';
    case ExpenseCategory.WATER:
      return 'Nước chung';
    case ExpenseCategory.SALARY:
      return 'Lương / nhân sự';
    case ExpenseCategory.OTHER:
      return 'Khác';
  }
}

export function getAssetCategoryLabel(category: AssetCategory): string {
  switch (category) {
    case AssetCategory.TV:
      return 'Tivi';
    case AssetCategory.AIR_CONDITIONER:
      return 'Máy lạnh';
    case AssetCategory.FRIDGE:
      return 'Tủ lạnh';
    case AssetCategory.FURNITURE:
      return 'Bàn ghế / nội thất';
    case AssetCategory.OTHER:
      return 'Khác';
  }
}

export function getAssetConditionLabel(condition: AssetCondition): string {
  switch (condition) {
    case AssetCondition.GOOD:
      return 'Tốt';
    case AssetCondition.FAIR:
      return 'Khá';
    case AssetCondition.DAMAGED:
      return 'Hỏng / cần sửa';
  }
}
