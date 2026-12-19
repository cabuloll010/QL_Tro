import { api, setAuthToken } from '@/src/services/api';
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  User,
} from '@/src/types';

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', payload, {
      skipAuth: true,
    });
    setAuthToken(response.token);
    return response;
  },

  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    return api.post<RegisterResponse>('/auth/register', payload, {
      skipAuth: true,
    });
  },

  async getCurrentUser(): Promise<User> {
    const response = await api.get<{ user: User }>('/auth/me');
    return response.user;
  },

  async logout(): Promise<void> {
    setAuthToken(null);
  },
};
