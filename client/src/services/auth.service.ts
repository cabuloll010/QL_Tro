import { api, setAuthToken } from '@/src/services/api';
import type {
  AuthResponse,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  ResetPasswordPayload,
  ResetPasswordResponse,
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

  async forgotPassword(payload: ForgotPasswordPayload): Promise<ForgotPasswordResponse> {
    return api.post<ForgotPasswordResponse>('/auth/forgot-password', payload, {
      skipAuth: true,
    });
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<ResetPasswordResponse> {
    return api.post<ResetPasswordResponse>('/auth/reset-password', payload, {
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
