import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage } from '@/src/services/api';
import { UserRole } from '@/src/types';

const HERO_IMAGE_PATH = '/src/assets/images/auth_building_facade_1797642907271.jpg';

export function AuthPage({
  onSuccess,
}: {
  onSuccess: (role: UserRole) => void;
}) {
  const { login, register, enterPreviewMode } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [imageError, setImageError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [loginForm, setLoginForm] = useState({
    username: '',
    password: '',
  });

  const [registerForm, setRegisterForm] = useState({
    username: '',
    password: '',
    full_name: '',
    phone: '',
    email: '',
  });

  const handleModeChange = (next: 'login' | 'register') => {
    setMode(next);
    setErrorMessage(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!loginForm.username.trim() || !loginForm.password) {
      setErrorMessage('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login({
        username: loginForm.username.trim(),
        password: loginForm.password,
      });
      toast.success('Đăng nhập thành công', `Chào mừng ${user.full_name}.`);
      onSuccess(user.role);
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Đăng nhập không thành công.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const { username, password, full_name, phone, email } = registerForm;
    if (!username.trim() || !password || !full_name.trim() || !phone.trim() || !email.trim()) {
      setErrorMessage('Vui lòng điền đầy đủ tất cả các trường đăng ký.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Địa chỉ email không đúng định dạng.');
      return;
    }
    if (!/^[0-9+\-\s]{8,15}$/.test(phone.trim())) {
      setErrorMessage('Số điện thoại không hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        username: username.trim(),
        password,
        full_name: full_name.trim(),
        phone: phone.trim(),
        email: email.trim(),
      });
      toast.success('Tạo tài khoản thành công', `Chào mừng ${user.full_name}.`);
      onSuccess(user.role);
    } catch (err) {
      setErrorMessage(getErrorMessage(err, 'Đăng ký tài khoản không thành công.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnterPreview = (role: UserRole) => {
    enterPreviewMode(role);
    onSuccess(role);
  };

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-2 lg:items-stretch">
      {/* Left architectural panel */}
      <div className="relative hidden overflow-hidden bg-slate-900 lg:flex lg:flex-col lg:justify-between">
        {!imageError ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Mặt tiền khu căn hộ dịch vụ hiện đại với ban công gỗ và cây xanh"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-900 via-slate-900 to-emerald-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/35 to-slate-950/25" />

        <div className="relative z-10 flex items-center gap-2.5 p-10">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Nhà Trọ Pro
          </span>
        </div>

        <div className="relative z-10 max-w-lg p-10">
          <h1 className="font-display text-3xl font-bold leading-tight text-white xl:text-4xl">
            Quản lý nhà trọ rõ ràng, chính xác từng kỳ thu chi.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-200">
            Theo dõi sơ đồ phòng theo tầng, hợp đồng thuê, chỉ số điện nước bất
            thường, hóa đơn thanh toán và yêu cầu sửa chữa trên một nền tảng
            thống nhất.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/20 pt-5 text-xs text-slate-200">
            <span>Phân quyền Admin · Chủ trọ · Người thuê</span>
            <span aria-hidden="true">·</span>
            <span>Kết nối REST API tại /api/*</span>
          </div>
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Building2 className="h-4.5 w-4.5" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-slate-900">
              Nhà Trọ Pro
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Đăng nhập hệ thống' : 'Tạo tài khoản mới'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'login'
                  ? 'Sử dụng tài khoản được cấp để truy cập dữ liệu khu trọ.'
                  : 'Điền thông tin cá nhân để đăng ký tài khoản người dùng.'}
              </p>
            </div>

            {/* Segmented mode switch */}
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleModeChange('login')}
                className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('register')}
                className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Đăng ký
              </button>
            </div>

            {errorMessage && (
              <div
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Tên đăng nhập
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    value={loginForm.username}
                    onChange={(e) =>
                      setLoginForm((prev) => ({ ...prev, username: e.target.value }))
                    }
                    placeholder="Ví dụ: admin.nhatro"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginForm.password}
                      onChange={(e) =>
                        setLoginForm((prev) => ({ ...prev, password: e.target.value }))
                      }
                      placeholder="Nhập mật khẩu"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang xác thực...
                    </>
                  ) : (
                    <>
                      Đăng nhập
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="reg-fullname"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Họ và tên
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    value={registerForm.full_name}
                    onChange={(e) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        full_name: e.target.value,
                      }))
                    }
                    placeholder="Nguyễn Văn An"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-username"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Tên đăng nhập
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      autoComplete="username"
                      value={registerForm.username}
                      onChange={(e) =>
                        setRegisterForm((prev) => ({
                          ...prev,
                          username: e.target.value,
                        }))
                      }
                      placeholder="nguyenvanan"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Số điện thoại
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      value={registerForm.phone}
                      onChange={(e) =>
                        setRegisterForm((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      placeholder="0901234567"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={registerForm.email}
                    onChange={(e) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    placeholder="email@example.com"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Mật khẩu
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    autoComplete="new-password"
                    value={registerForm.password}
                    onChange={(e) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang tạo tài khoản...
                    </>
                  ) : (
                    <>
                      Đăng ký
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="mt-6 border-t border-slate-200 pt-5">
              <p className="text-xs font-medium text-slate-600">
                Chưa kết nối backend? Xem thử giao diện theo vai trò:
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {(
                  [
                    { role: UserRole.ADMIN, label: 'Admin' },
                    { role: UserRole.LANDLORD, label: 'Chủ trọ' },
                    { role: UserRole.TENANT, label: 'Người thuê' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleEnterPreview(item.role)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 whitespace-nowrap"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                Chế độ xem thử chỉ đổi menu hiển thị, vẫn gọi REST API thật tại{' '}
                <code className="font-mono">/api/*</code> và không lưu dữ liệu vào
                localStorage.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
