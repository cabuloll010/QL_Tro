import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { setAuthToken, setUnauthorizedHandler } from '@/src/services/api';
import { authService } from '@/src/services/auth.service';
import {
  UserRole,
  type LoginPayload,
  type RegisterPayload,
  type User,
} from '@/src/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  /** Chế độ xem thử chỉ đổi giao diện & menu theo vai trò, không tạo dữ liệu giả */
  isPreviewMode: boolean;
  activeRole: UserRole;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  enterPreviewMode: (role: UserRole) => void;
  setPreviewRole: (role: UserRole) => void;
  exitPreviewMode: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewRole, setPreviewRoleState] = useState<UserRole>(UserRole.ADMIN);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setToken(null);
      setAuthToken(null);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const response = await authService.login(payload);
    setToken(response.access_token);
    setAuthToken(response.access_token);
    setUser(response.user);
    setIsPreviewMode(false);
    return response.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const response = await authService.register(payload);
    setToken(response.access_token);
    setAuthToken(response.access_token);
    setUser(response.user);
    setIsPreviewMode(false);
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await authService.logout();
      } catch {
        // Always clear in-memory session even if backend is unreachable
      }
    }
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setIsPreviewMode(false);
  }, [token]);

  const enterPreviewMode = useCallback((role: UserRole) => {
    setPreviewRoleState(role);
    setIsPreviewMode(true);
  }, []);

  const setPreviewRole = useCallback((role: UserRole) => {
    setPreviewRoleState(role);
  }, []);

  const exitPreviewMode = useCallback(() => {
    setIsPreviewMode(false);
  }, []);

  const activeRole = user ? user.role : previewRole;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isPreviewMode,
      activeRole,
      login,
      register,
      logout,
      enterPreviewMode,
      setPreviewRole,
      exitPreviewMode,
    }),
    [
      user,
      token,
      isPreviewMode,
      activeRole,
      login,
      register,
      logout,
      enterPreviewMode,
      setPreviewRole,
      exitPreviewMode,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return ctx;
}
