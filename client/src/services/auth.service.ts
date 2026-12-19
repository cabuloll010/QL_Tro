import { api, setAuthToken } from '@/src/services/api';
import type { AuthResponse, LoginPayload, RegisterPayload, User } from '@/src/types';

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', payload, {
      skipAuth: true,
    });
    if (response?.access_token) {
      setAuthToken(response.access_token);
    }
    return response;
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/register', payload, {
      skipAuth: true,
    });
    if (response?.access_token) {
      setAuthToken(response.access_token);
    }
    return response;
  },

  async getCurrentUser(): Promise<User> {
    return api.get<User>('/auth/me');
  },

  async logout(): Promise<void> {
    try {
      await api.post<void>('/auth/logout');
    } finally {
      setAuthToken(null);
    }
  },
};
