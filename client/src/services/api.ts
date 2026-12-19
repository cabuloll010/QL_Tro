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

function statusFallbackMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Dữ liệu gửi lên không hợp lệ (HTTP 400).';
    case 401:
      return 'Phiên đăng nhập đã hết hạn hoặc chưa xác thực (HTTP 401).';
    case 403:
      return 'Bạn không có quyền thực hiện thao tác này (HTTP 403).';
    case 404:
      return 'Không tìm thấy endpoint API yêu cầu tại /api/* (HTTP 404).';
    case 409:
      return 'Dữ liệu bị xung đột với bản ghi hiện có (HTTP 409).';
    case 422:
      return 'Thông tin biểu mẫu không hợp lệ (HTTP 422).';
    case 500:
    case 502:
    case 503:
      return `Máy chủ REST API đang gặp sự cố (HTTP ${status}).`;
    default:
      return `Yêu cầu thất bại với mã trạng thái HTTP ${status}.`;
  }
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
      'Không thể kết nối tới máy chủ REST API tại /api/*. Vui lòng kiểm tra backend đã khởi chạy.',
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
        const data = (await response.json()) as {
          message?: string;
          error?: string;
          detail?: string;
        };
        details = data;
        if (typeof data?.message === 'string' && data.message.trim()) {
          message = data.message;
        } else if (typeof data?.detail === 'string' && data.detail.trim()) {
          message = data.detail;
        } else if (typeof data?.error === 'string' && data.error.trim()) {
          message = data.error;
        }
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
    // Vite SPA fallback serves index.html with 200 OK when no /api proxy is running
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
