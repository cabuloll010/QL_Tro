import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { getErrorMessage, getErrorFieldIssues } from '@/src/services/api';
import { authService } from '@/src/services/auth.service';
import { UserRole } from '@/src/types';

const HERO_IMAGE_PATH = '/src/assets/images/auth_building_facade_1797642907271.jpg';

type RegisterField = 'full_name' | 'username' | 'phone' | 'email' | 'password';
type RegisterFormState = Record<RegisterField, string>;
type ResetField = 'email' | 'code' | 'new_password';

const REGISTER_FIELDS: RegisterField[] = ['full_name', 'username', 'phone', 'email', 'password'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PASSWORD_RULES: { key: string; label: string; test: (password: string) => boolean }[] = [
  { key: 'length', label: 'Tối thiểu 8 ký tự', test: (password) => password.length >= 8 },
  { key: 'upper', label: 'Có ít nhất 1 chữ hoa (A–Z)', test: (password) => /[A-Z]/.test(password) },
  { key: 'lower', label: 'Có ít nhất 1 chữ thường (a–z)', test: (password) => /[a-z]/.test(password) },
  { key: 'digit', label: 'Có ít nhất 1 chữ số (0–9)', test: (password) => /\d/.test(password) },
  {
    key: 'special',
    label: 'Có ít nhất 1 ký tự đặc biệt',
    test: (password) => /[^A-Za-z0-9\s]/.test(password),
  },
  { key: 'noSpace', label: 'Không chứa khoảng trắng', test: (password) => !/\s/.test(password) },
];

function getPasswordIssues(password: string): string[] {
  return PASSWORD_RULES.filter((rule) => !rule.test(password)).map((rule) => rule.label);
}

function getPasswordError(password: string): string | null {
  const issues = getPasswordIssues(password);
  if (issues.length === 0) {
    return null;
  }
  const prefix =
    password.length === 0 ? 'Vui lòng nhập mật khẩu. Còn thiếu: ' : 'Mật khẩu chưa đạt yêu cầu: ';
  return `${prefix}${issues.join('; ')}.`;
}

function PasswordChecklist({ password, id }: { password: string; id?: string }) {
  const isEmpty = password.length === 0;
  return (
    <ul
      id={id}
      className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2"
      aria-label="Yêu cầu mật khẩu"
    >
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        const tone = isEmpty ? 'empty' : met ? 'met' : 'unmet';
        const Icon = tone === 'met' ? CheckCircle2 : tone === 'unmet' ? XCircle : Circle;
        const textClass =
          tone === 'met'
            ? 'text-emerald-700'
            : tone === 'unmet'
              ? 'text-red-600'
              : 'text-slate-400';
        const iconClass =
          tone === 'met'
            ? 'text-emerald-600'
            : tone === 'unmet'
              ? 'text-red-500'
              : 'text-slate-300';
        return (
          <li key={rule.key} className={`flex items-center gap-1.5 text-xs ${textClass}`}>
            <Icon className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} />
            <span>{rule.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

function isRegisterField(value: string): value is RegisterField {
  return (REGISTER_FIELDS as string[]).includes(value);
}

function validateRegisterForm(form: RegisterFormState): Partial<Record<RegisterField, string>> {
  const errors: Partial<Record<RegisterField, string>> = {};

  const fullName = form.full_name.trim();
  if (!fullName) {
    errors.full_name = 'Vui lòng nhập họ và tên.';
  } else if (fullName.length < 2 || fullName.length > 100) {
    errors.full_name = 'Họ và tên phải từ 2 đến 100 ký tự.';
  }

  const username = form.username;
  if (!username) {
    errors.username = 'Vui lòng nhập tên đăng nhập.';
  } else if (username.length < 4 || username.length > 30) {
    errors.username = 'Tên đăng nhập phải từ 4 đến 30 ký tự.';
  } else if (/\s/.test(username)) {
    errors.username = 'Tên đăng nhập không được chứa khoảng trắng.';
  } else if (!/^[a-zA-Z0-9._]{4,30}$/.test(username)) {
    errors.username = 'Tên đăng nhập chỉ gồm chữ, số, dấu chấm hoặc dấu gạch dưới.';
  }

  const email = form.email.trim();
  if (!email) {
    errors.email = 'Vui lòng nhập email.';
  } else if (email.length > 150 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Email không đúng định dạng.';
  }

  const phone = form.phone.trim();
  if (!phone) {
    errors.phone = 'Vui lòng nhập số điện thoại.';
  } else if (!/^0[35789]\d{8}$/.test(phone)) {
    errors.phone = 'Số điện thoại không hợp lệ (gồm 10 số, bắt đầu bằng 03, 05, 07, 08 hoặc 09).';
  }

  const passwordError = getPasswordError(form.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}

export function AuthPage({
  onSuccess,
}: {
  onSuccess: (role: UserRole) => void;
}) {
  const { login, register } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [imageError, setImageError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<RegisterField, string>>>({});

  const [loginForm, setLoginForm] = useState({
    username: '',
    password: '',
  });

  const [registerForm, setRegisterForm] = useState<RegisterFormState>({
    username: '',
    password: '',
    full_name: '',
    phone: '',
    email: '',
  });

  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotInfo, setForgotInfo] = useState<string | null>(null);
  const [devResetCode, setDevResetCode] = useState<string | null>(null);
  const [resetForm, setResetForm] = useState({ code: '', new_password: '' });
  const [resetFieldErrors, setResetFieldErrors] = useState<Partial<Record<ResetField, string>>>({});

  const handleModeChange = (next: 'login' | 'register') => {
    setMode(next);
    setErrorMessage(null);
    setFieldErrors({});
    setResetFieldErrors({});
  };

  const startForgotFlow = () => {
    setMode('forgot');
    setForgotStep(1);
    setForgotInfo(null);
    setDevResetCode(null);
    setResetForm({ code: '', new_password: '' });
    setResetFieldErrors({});
    setErrorMessage(null);
    setFieldErrors({});
  };

  const updateRegisterField = (field: RegisterField, value: string) => {
    setRegisterForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const updateResetField = (field: ResetField, value: string) => {
    if (field === 'email') {
      setForgotEmail(value);
    } else {
      setResetForm((prev) => ({ ...prev, [field]: value }));
    }
    setResetFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const inputClass = (hasError: boolean, extra = '') =>
    `w-full rounded-lg border ${
      hasError ? 'border-red-400' : 'border-slate-300'
    } bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 ${
      hasError
        ? 'focus:border-red-500 focus:ring-2 focus:ring-red-500/15'
        : 'focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15'
    } ${extra}`;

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

    const errors = validateRegisterForm(registerForm);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        username: registerForm.username,
        password: registerForm.password,
        full_name: registerForm.full_name.trim(),
        phone: registerForm.phone.trim(),
        email: registerForm.email.trim().toLowerCase(),
      });
      toast.success('Tạo tài khoản thành công', `Chào mừng ${user.full_name}.`);
      onSuccess(user.role);
    } catch (err) {
      const issues = getErrorFieldIssues(err);
      const mapped: Partial<Record<RegisterField, string>> = {};
      issues.forEach((issue) => {
        if (isRegisterField(issue.field)) {
          mapped[issue.field] = mapped[issue.field]
            ? `${mapped[issue.field]} ${issue.message}`
            : issue.message;
        }
      });
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setErrorMessage(getErrorMessage(err, 'Đăng ký tài khoản không thành công.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResetFieldErrors({});

    const email = forgotEmail.trim();
    if (!email) {
      setResetFieldErrors({ email: 'Vui lòng nhập email.' });
      return;
    }
    if (email.length > 150 || !EMAIL_REGEX.test(email)) {
      setResetFieldErrors({ email: 'Email không đúng định dạng.' });
      return;
    }

    setSubmitting(true);
    try {
      const response = await authService.forgotPassword({ email: email.toLowerCase() });
      setForgotEmail(email.toLowerCase());
      setForgotInfo(response.message);
      setDevResetCode(response.dev_reset_code ?? null);
      setForgotStep(2);
      setResetForm({ code: '', new_password: '' });
      setResetFieldErrors({});
      toast.info(
        'Đã tạo mã khôi phục',
        response.dev_reset_code
          ? `Mã demo môi trường dev: ${response.dev_reset_code}`
          : response.message,
      );
    } catch (err) {
      const issues = getErrorFieldIssues(err);
      const mapped: Partial<Record<ResetField, string>> = {};
      issues.forEach((issue) => {
        if (issue.field === 'email') {
          mapped.email = mapped.email ? `${mapped.email} ${issue.message}` : issue.message;
        }
      });
      if (Object.keys(mapped).length > 0) {
        setResetFieldErrors(mapped);
      } else {
        setErrorMessage(
          getErrorMessage(err, 'Không thể gửi yêu cầu khôi phục mật khẩu. Vui lòng thử lại.'),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const errors: Partial<Record<'code' | 'new_password', string>> = {};
    const code = resetForm.code.trim();
    if (!code) {
      errors.code = 'Vui lòng nhập mã khôi phục.';
    } else if (!/^\d{6}$/.test(code)) {
      errors.code = 'Mã khôi phục phải gồm 6 chữ số.';
    }
    const passwordError = getPasswordError(resetForm.new_password);
    if (passwordError) {
      errors.new_password = passwordError;
    }
    setResetFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await authService.resetPassword({
        email: forgotEmail.trim().toLowerCase(),
        code,
        new_password: resetForm.new_password,
      });
      toast.success('Đặt lại mật khẩu thành công', response.message);
      setMode('login');
      setForgotStep(1);
      setForgotInfo(null);
      setDevResetCode(null);
      setResetForm({ code: '', new_password: '' });
      setResetFieldErrors({});
      setErrorMessage(null);
    } catch (err) {
      const issues = getErrorFieldIssues(err);
      const mapped: Partial<Record<'code' | 'new_password', string>> = {};
      issues.forEach((issue) => {
        const target =
          issue.field === 'new_password' ? 'new_password' : issue.field === 'code' ? 'code' : null;
        if (target) {
          mapped[target] = mapped[target] ? `${mapped[target]} ${issue.message}` : issue.message;
        }
      });
      if (Object.keys(mapped).length > 0) {
        setResetFieldErrors(mapped);
      } else {
        setErrorMessage(getErrorMessage(err, 'Không thể đặt lại mật khẩu. Vui lòng thử lại.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === 'login'
      ? 'Đăng nhập hệ thống'
      : mode === 'register'
        ? 'Tạo tài khoản mới'
        : forgotStep === 1
          ? 'Quên mật khẩu'
          : 'Đặt lại mật khẩu';
  const subheading =
    mode === 'login'
      ? 'Sử dụng tài khoản được cấp để truy cập dữ liệu khu trọ.'
      : mode === 'register'
        ? 'Điền thông tin cá nhân để đăng ký tài khoản người dùng.'
        : forgotStep === 1
          ? 'Nhập email đã đăng ký để nhận mã khôi phục có hiệu lực 15 phút.'
          : 'Nhập mã khôi phục và đặt mật khẩu mới đạt đủ điều kiện bảo mật.';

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
            <span>Hỗ trợ đa vai trò · Bảo mật dữ liệu</span>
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
              <h2 className="font-display text-xl font-bold text-slate-900">{heading}</h2>
              <p className="mt-1 text-sm text-slate-500">{subheading}</p>
            </div>

            {mode !== 'forgot' ? (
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
            ) : (
              <button
                type="button"
                onClick={() => handleModeChange('login')}
                className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại đăng nhập
              </button>
            )}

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
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Mật khẩu
                    </label>
                    <button
                      type="button"
                      onClick={startForgotFlow}
                      className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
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
            ) : mode === 'register' ? (
              <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3.5">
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
                    onChange={(e) => updateRegisterField('full_name', e.target.value)}
                    placeholder="Nguyễn Văn An"
                    aria-invalid={Boolean(fieldErrors.full_name)}
                    aria-describedby={fieldErrors.full_name ? 'reg-fullname-error' : undefined}
                    className={inputClass(Boolean(fieldErrors.full_name))}
                  />
                  {fieldErrors.full_name && (
                    <p id="reg-fullname-error" className="mt-1 text-xs text-red-600">
                      {fieldErrors.full_name}
                    </p>
                  )}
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
                      onChange={(e) => updateRegisterField('username', e.target.value)}
                      placeholder="nguyenvanan"
                      aria-invalid={Boolean(fieldErrors.username)}
                      aria-describedby={fieldErrors.username ? 'reg-username-error' : undefined}
                      className={inputClass(Boolean(fieldErrors.username))}
                    />
                    {fieldErrors.username && (
                      <p id="reg-username-error" className="mt-1 text-xs text-red-600">
                        {fieldErrors.username}
                      </p>
                    )}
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
                      inputMode="numeric"
                      value={registerForm.phone}
                      onChange={(e) => updateRegisterField('phone', e.target.value)}
                      placeholder="0901234567"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? 'reg-phone-error' : undefined}
                      className={inputClass(Boolean(fieldErrors.phone), 'font-mono tabular-nums')}
                    />
                    {fieldErrors.phone && (
                      <p id="reg-phone-error" className="mt-1 text-xs text-red-600">
                        {fieldErrors.phone}
                      </p>
                    )}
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
                    onChange={(e) => updateRegisterField('email', e.target.value)}
                    placeholder="email@example.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
                    className={inputClass(Boolean(fieldErrors.email))}
                  />
                  {fieldErrors.email && (
                    <p id="reg-email-error" className="mt-1 text-xs text-red-600">
                      {fieldErrors.email}
                    </p>
                  )}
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
                    onChange={(e) => updateRegisterField('password', e.target.value)}
                    placeholder="Ví dụ: MatKhau@123"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password
                        ? 'reg-password-error reg-password-checklist'
                        : 'reg-password-checklist'
                    }
                    className={inputClass(Boolean(fieldErrors.password))}
                  />
                  {fieldErrors.password && (
                    <p id="reg-password-error" className="mt-1 text-xs text-red-600">
                      {fieldErrors.password}
                    </p>
                  )}
                  <PasswordChecklist
                    password={registerForm.password}
                    id="reg-password-checklist"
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
            ) : forgotStep === 1 ? (
              <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Email đã đăng ký
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    value={forgotEmail}
                    onChange={(e) => updateResetField('email', e.target.value)}
                    placeholder="email@example.com"
                    aria-invalid={Boolean(resetFieldErrors.email)}
                    aria-describedby={resetFieldErrors.email ? 'forgot-email-error' : undefined}
                    className={inputClass(Boolean(resetFieldErrors.email))}
                  />
                  {resetFieldErrors.email && (
                    <p id="forgot-email-error" className="mt-1 text-xs text-red-600">
                      {resetFieldErrors.email}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    Môi trường demo không gửi email thật: mã khôi phục 6 số sẽ hiển thị ngay ở bước tiếp theo.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang tạo mã...
                    </>
                  ) : (
                    <>
                      Gửi mã khôi phục
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
                {forgotInfo && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-800">
                    {forgotInfo} Email: <strong>{forgotEmail}</strong>.
                  </div>
                )}

                {devResetCode && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                    <p className="font-semibold">Mã khôi phục demo (môi trường dev)</p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-base font-bold tracking-widest">
                        {devResetCode}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setResetForm((prev) => ({ ...prev, code: devResetCode }))
                        }
                        className="rounded-md border border-amber-300 bg-white px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                      >
                        Điền mã
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="reset-code"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Mã khôi phục
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep(1);
                        setResetFieldErrors({});
                        setErrorMessage(null);
                      }}
                      className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                    >
                      Đổi email
                    </button>
                  </div>
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={resetForm.code}
                    onChange={(e) => updateResetField('code', e.target.value)}
                    placeholder="Nhập 6 chữ số"
                    aria-invalid={Boolean(resetFieldErrors.code)}
                    aria-describedby={resetFieldErrors.code ? 'reset-code-error' : undefined}
                    className={inputClass(
                      Boolean(resetFieldErrors.code),
                      'font-mono tracking-widest',
                    )}
                  />
                  {resetFieldErrors.code && (
                    <p id="reset-code-error" className="mt-1 text-xs text-red-600">
                      {resetFieldErrors.code}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reset-password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Mật khẩu mới
                  </label>
                  <input
                    id="reset-password"
                    type="password"
                    autoComplete="new-password"
                    value={resetForm.new_password}
                    onChange={(e) => updateResetField('new_password', e.target.value)}
                    placeholder="Ví dụ: MatKhau@123"
                    aria-invalid={Boolean(resetFieldErrors.new_password)}
                    aria-describedby={
                      resetFieldErrors.new_password
                        ? 'reset-password-error reset-password-checklist'
                        : 'reset-password-checklist'
                    }
                    className={inputClass(Boolean(resetFieldErrors.new_password))}
                  />
                  {resetFieldErrors.new_password && (
                    <p id="reset-password-error" className="mt-1 text-xs text-red-600">
                      {resetFieldErrors.new_password}
                    </p>
                  )}
                  <PasswordChecklist
                    password={resetForm.new_password}
                    id="reset-password-checklist"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang đặt lại mật khẩu...
                    </>
                  ) : (
                    <>
                      Đặt lại mật khẩu
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
