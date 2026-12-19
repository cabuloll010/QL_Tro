const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  '/api';

let inMemoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  isNetworkError: boolean;

  constructor(
    message: string,
    status: number,
    options?: { details?: unknown; isNetworkError?: boolean }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = options?.details;
    this.isNetworkError = Boolean(options?.isNetworkError);
  }
}

export function getErrorMessage(error: unknown, fallback = 'Đã xảy ra lỗi không xác định.'): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined | null>): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fullPath = `${API_BASE_URL}${normalizedPath}`;
  if (!params) return fullPath;

  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `${fullPath}?${query}` : fullPath;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  params?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  skipAuth?: boolean;
}

const ERROR_MESSAGES: Record<string, string> = {
  'Authentication required': 'Vui lòng đăng nhập để tiếp tục.',
  'Invalid token': 'Phiên đăng nhập không hợp lệ.',
  'Invalid or expired token': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  Forbidden: 'Bạn không có quyền thực hiện thao tác này.',
  'Invalid username or password': 'Tên đăng nhập hoặc mật khẩu không đúng.',
  'Username already exists': 'Tên đăng nhập đã tồn tại.',
  'Account is locked': 'Tài khoản đã bị khóa.',
  'Invalid id parameter': 'Mã bản ghi không hợp lệ.',
  'Not found': 'Không tìm thấy dữ liệu yêu cầu.',
  'Building not found': 'Không tìm thấy tòa nhà.',
  'Room not found': 'Không tìm thấy phòng.',
  'Service not found': 'Không tìm thấy dịch vụ.',
  'Contract not found': 'Không tìm thấy hợp đồng.',
  'Invoice not found': 'Không tìm thấy hóa đơn.',
  'Expense not found': 'Không tìm thấy khoản chi phí.',
  'Asset not found': 'Không tìm thấy tài sản.',
  'Incident not found': 'Không tìm thấy sự cố.',
  'Notification not found': 'Không tìm thấy thông báo.',
  'Target user not found': 'Không tìm thấy người dùng nhận thông báo.',
  'Room code already exists in this building': 'Mã phòng đã tồn tại trong tòa nhà này.',
  'Duplicate record': 'Dữ liệu bị trùng với bản ghi hiện có.',
  'Operation conflicts with existing related records':
    'Không thể thực hiện vì dữ liệu đang được tham chiếu bởi bản ghi khác.',
  'You do not have permission to access this resource': 'Bạn không có quyền truy cập tài nguyên này.',
  'You do not have permission to access this notification': 'Bạn không có quyền truy cập thông báo này.',
  'Room is not available': 'Phòng không ở trạng thái trống để lập hợp đồng.',
  'Cannot renew an ended contract': 'Không thể gia hạn hợp đồng đã kết thúc.',
  'New end_date must be after current end_date': 'Ngày kết thúc mới phải sau ngày kết thúc hiện tại.',
  'New end_date must be after start_date': 'Ngày kết thúc mới phải sau ngày bắt đầu.',
  'Contract is already ended': 'Hợp đồng đã kết thúc.',
  'Tenant must be an existing TENANT account': 'Người thuê phải là tài khoản người thuê hợp lệ.',
  'Tenant account is inactive': 'Tài khoản người thuê đang bị khóa.',
  'end_date must be after start_date': 'Ngày kết thúc phải sau ngày bắt đầu.',
  'Utility reading already exists for this room and month':
    'Phòng này đã có chỉ số điện nước cho kỳ đã chọn.',
  'electric_new must be greater than or equal to electric_old':
    'Chỉ số điện mới phải lớn hơn hoặc bằng chỉ số cũ.',
  'water_new must be greater than or equal to water_old':
    'Chỉ số nước mới phải lớn hơn hoặc bằng chỉ số cũ.',
  'Payment amount exceeds remaining balance': 'Số tiền thanh toán vượt quá công nợ còn lại.',
  'Tenants can only create incidents for themselves': 'Người thuê chỉ có thể báo sự cố cho chính mình.',
  'You can only report incidents for your rented room':
    'Bạn chỉ có thể báo sự cố cho phòng đang thuê.',
  'tenant_id must be an existing TENANT account': 'Người thuê phải là tài khoản người thuê hợp lệ.',
  'Landlords must target a building or user':
    'Chủ trọ cần chọn tòa nhà hoặc người thuê nhận thông báo.',
  'You can only notify users in your buildings':
    'Bạn chỉ có thể gửi thông báo cho người thuê thuộc tòa nhà của mình.',
  'Mã khôi phục không đúng.': 'Mã khôi phục không đúng.',
  'Mã khôi phục đã hết hạn. Vui lòng yêu cầu mã mới.':
    'Mã khôi phục đã hết hạn. Vui lòng yêu cầu mã mới.',
  'Mã khôi phục không hợp lệ hoặc đã được sử dụng.':
    'Mã khôi phục không hợp lệ hoặc đã được sử dụng.',
  'Mã khôi phục không đúng hoặc đã hết hạn.':
    'Mã khôi phục không đúng hoặc đã hết hạn.',
};

const FIELD_LABELS: Record<string, string> = {
  username: 'Tên đăng nhập',
  password: 'Mật khẩu',
  full_name: 'Họ và tên',
  phone: 'Số điện thoại',
  email: 'Email',
  name: 'Tên',
  address: 'Địa chỉ',
  total_floors: 'Số tầng',
  building_id: 'Tòa nhà',
  floor: 'Tầng',
  room_code: 'Mã phòng',
  price: 'Giá thuê',
  area: 'Diện tích',
  max_occupants: 'Sức chứa',
  status: 'Trạng thái',
  unit: 'Đơn vị',
  unit_price: 'Đơn giá',
  room_id: 'Phòng',
  tenant_id: 'Người thuê',
  start_date: 'Ngày bắt đầu',
  end_date: 'Ngày kết thúc',
  deposit: 'Tiền cọc',
  monthly_rent: 'Giá thuê tháng',
  billing_month: 'Kỳ tính',
  month: 'Kỳ lọc',
  electric_old: 'Chỉ số điện cũ',
  electric_new: 'Chỉ số điện mới',
  water_old: 'Chỉ số nước cũ',
  water_new: 'Chỉ số nước mới',
  amount: 'Số tiền',
  method: 'Phương thức',
  title: 'Tiêu đề',
  description: 'Mô tả',
  priority: 'Mức độ ưu tiên',
  user_id: 'Người nhận',
  question: 'Câu hỏi',
  expense_date: 'Ngày chi',
  category: 'Danh mục',
  quantity: 'Số lượng',
  condition: 'Tình trạng',
  note: 'Ghi chú',
};

const VALIDATION_MESSAGES: Record<string, string> = {
  Required: 'bắt buộc nhập',
  'String must contain at least 1 character(s)': 'không được để trống',
  'String must contain at least 3 character(s)': 'tối thiểu 3 ký tự',
  'String must contain at least 6 character(s)': 'tối thiểu 6 ký tự',
  'Invalid email': 'email không hợp lệ',
  'Expected date in YYYY-MM-DD format': 'ngày phải có dạng YYYY-MM-DD',
  'Invalid calendar date': 'ngày không hợp lệ',
  'Expected month in YYYY-MM format': 'kỳ phải có dạng YYYY-MM',
  'Invalid year': 'năm không hợp lệ',
  'Number must be greater than 0': 'phải lớn hơn 0',
  'Number must be greater than or equal to 0': 'không được âm',
  'Number must be greater than or equal to 1': 'phải lớn hơn hoặc bằng 1',
  'end_date must be after start_date': 'ngày kết thúc phải sau ngày bắt đầu',
  'electric_new must be greater than or equal to electric_old':
    'chỉ số điện mới phải lớn hơn hoặc bằng chỉ số cũ',
  'water_new must be greater than or equal to water_old':
    'chỉ số nước mới phải lớn hơn hoặc bằng chỉ số cũ',
  'Invalid id parameter': 'mã không hợp lệ',
};

function translateValidationIssue(issue: { field?: string; message?: string }): string {
  const field = issue.field || '';
  const raw = issue.message || '';
  if (/[^\x00-\x7F]/.test(raw)) {
    return raw;
  }
  const label = FIELD_LABELS[field] || field;
  let detail = VALIDATION_MESSAGES[raw];
  if (!detail && raw.startsWith('Invalid enum value')) {
    detail = 'giá trị không hợp lệ';
  }
  if (!detail && raw.startsWith('String must contain at most')) {
    detail = 'quá độ dài cho phép';
  }
  if (!detail && raw.startsWith('Expected number')) {
    detail = 'phải là số hợp lệ';
  }
  detail = detail || 'không hợp lệ';
  return label ? `${label}: ${detail}` : detail;
}

export interface ErrorFieldIssue {
  field: string;
  message: string;
}

export function getErrorFieldIssues(error: unknown): ErrorFieldIssue[] {
  if (!(error instanceof ApiError)) return [];
  const payload = error.details as { details?: unknown } | undefined;
  if (!payload || !Array.isArray(payload.details)) return [];
  return payload.details
    .filter(
      (item): item is { field?: unknown; message?: unknown } =>
        typeof item === 'object' && item !== null,
    )
    .map((item) => ({
      field: typeof item.field === 'string' ? item.field : '',
      message: typeof item.message === 'string' ? item.message : '',
    }))
    .filter((item) => item.message.length > 0);
}

function statusFallbackMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Dữ liệu gửi lên không hợp lệ.';
    case 401:
      return 'Phiên đăng nhập đã hết hạn hoặc chưa xác thực.';
    case 403:
      return 'Bạn không có quyền thực hiện thao tác này.';
    case 404:
      return 'Không tìm thấy dữ liệu yêu cầu.';
    case 409:
      return 'Dữ liệu bị xung đột với bản ghi hiện có.';
    case 422:
      return 'Thông tin biểu mẫu không hợp lệ.';
    case 500:
    case 502:
    case 503:
      return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.';
    default:
      return `Yêu cầu thất bại (mã lỗi ${status}).`;
  }
}

interface ErrorPayload {
  message?: string;
  error?: string;
  detail?: string;
  details?: unknown;
}

function translateErrorPayload(data: ErrorPayload, status: number): string {
  if (Array.isArray(data.details) && data.details.length > 0) {
    const parts = (data.details as { field?: string; message?: string }[])
      .slice(0, 3)
      .map((issue) => translateValidationIssue(issue));
    return parts.join('; ');
  }

  const rawMessage =
    (typeof data.message === 'string' && data.message.trim()) ||
    (typeof data.detail === 'string' && data.detail.trim()) ||
    (typeof data.error === 'string' && data.error.trim()) ||
    '';

  if (rawMessage === 'Validation failed') {
    return 'Dữ liệu gửi lên không hợp lệ.';
  }
  if (rawMessage.startsWith('Invalid status transition')) {
    return 'Không thể chuyển trạng thái sự cố theo thứ tự này.';
  }
  if (rawMessage && ERROR_MESSAGES[rawMessage]) {
    return ERROR_MESSAGES[rawMessage];
  }
  if (rawMessage && /[^\x00-\x7F]/.test(rawMessage)) {
    return rawMessage;
  }
  return statusFallbackMessage(status);
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { params, body, headers, skipAuth = false, ...rest } = options;
  const url = buildUrl(path, params);

  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has('Accept')) {
    requestHeaders.set('Accept', 'application/json');
  }
  if (body !== undefined && !(body instanceof FormData) && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }
  if (!skipAuth && inMemoryToken) {
    requestHeaders.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });
  } catch (err) {
    throw new ApiError(
      'Không thể kết nối tới máy chủ. Vui lòng kiểm tra backend đã khởi chạy.',
      0,
      { details: err, isNetworkError: true }
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!response.ok) {
    let message = statusFallbackMessage(response.status);
    let details: unknown;

    if (isJson) {
      try {
        const data = (await response.json()) as ErrorPayload;
        details = data;
        message = translateErrorPayload(data, response.status);
      } catch {
        // Keep status fallback message
      }
    }

    if (response.status === 401 && !skipAuth && unauthorizedHandler) {
      inMemoryToken = null;
      unauthorizedHandler();
    }

    throw new ApiError(message, response.status, { details });
  }

  if (!isJson) {
    throw new ApiError(
      'Máy chủ chưa cấu hình route REST API tại /api/* (phản hồi không phải JSON).',
      502,
      { isNetworkError: true }
    );
  }

  return (await response.json()) as T;
}

export const api = {
  get: <T>(
    path: string,
    params?: Record<string, string | number | boolean | undefined | null>,
    options?: Omit<RequestOptions, 'params' | 'method' | 'body'>
  ) => request<T>(path, { ...options, method: 'GET', params }),

  post: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ) => request<T>(path, { ...options, method: 'POST', body }),

  put: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ) => request<T>(path, { ...options, method: 'PUT', body }),

  patch: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>
  ) => request<T>(path, { ...options, method: 'PATCH', body }),

  delete: <T>(
    path: string,
    options?: Omit<RequestOptions, 'method'>
  ) => request<T>(path, { ...options, method: 'DELETE' }),
};
