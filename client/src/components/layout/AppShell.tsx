import React, { useState } from 'react';
import {
  Bell,
  Building2,
  DoorOpen,
  FileText,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { AiChatWidget } from '@/src/components/AiChatWidget';
import { useAuth } from '@/src/context/AuthContext';
import { UserRole, type AppRoute } from '@/src/types';
import { getRoleLabel } from '@/src/utils/format';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    roles: [UserRole.ADMIN, UserRole.LANDLORD],
  },
  {
    id: 'my-room',
    label: 'Phòng của tôi',
    icon: DoorOpen,
    roles: [UserRole.TENANT],
  },
  {
    id: 'rooms',
    label: 'Khu trọ & Phòng',
    icon: Building2,
    roles: [UserRole.ADMIN, UserRole.LANDLORD],
  },
  {
    id: 'contracts',
    label: 'Hợp đồng & Cư dân',
    icon: FileText,
    roles: [UserRole.ADMIN, UserRole.LANDLORD],
  },
  {
    id: 'utilities',
    label: 'Dịch vụ & Điện nước',
    icon: Gauge,
    roles: [UserRole.ADMIN, UserRole.LANDLORD],
  },
  {
    id: 'invoices',
    label: 'Hóa đơn & Thu tiền',
    icon: ReceiptText,
    roles: [UserRole.ADMIN, UserRole.LANDLORD, UserRole.TENANT],
  },
  {
    id: 'expenses',
    label: 'Thu chi & Lợi nhuận',
    icon: Wallet,
    roles: [UserRole.ADMIN, UserRole.LANDLORD],
  },
  {
    id: 'incidents',
    label: 'Sự cố & Sửa chữa',
    icon: Wrench,
    roles: [UserRole.ADMIN, UserRole.LANDLORD, UserRole.TENANT],
  },
  {
    id: 'notifications',
    label: 'Thông báo',
    icon: Bell,
    roles: [UserRole.ADMIN, UserRole.LANDLORD, UserRole.TENANT],
  },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Tổng quan vận hành',
  'my-room': 'Phòng của tôi',
  rooms: 'Khu trọ & Sơ đồ phòng',
  contracts: 'Hợp đồng & Người thuê',
  utilities: 'Dịch vụ & Ghi chỉ số điện nước',
  invoices: 'Hóa đơn & Thanh toán',
  expenses: 'Thu chi & Lợi nhuận',
  incidents: 'Sự cố & Sửa chữa',
  notifications: 'Thông báo',
};

export function getDefaultRouteForRole(role: UserRole): AppRoute {
  return role === UserRole.TENANT ? 'my-room' : 'dashboard';
}

export function AppShell({
  activeRoute,
  onNavigate,
  children,
}: {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleItems = user ? NAV_ITEMS.filter((item) => item.roles.includes(user.role)) : [];

  const handleSelectNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Building2 className="h-4.5 w-4.5" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Nhà Trọ Pro
          </span>
        </div>

        <nav className="mt-4 space-y-1 px-3" aria-label="Điều hướng chính">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3">
          <p className="truncate text-sm font-semibold text-slate-900">
            {user ? user.full_name : ''}
          </p>
          <p className="truncate text-xs text-slate-500">
            {user ? getRoleLabel(user.role) : ''}
            {user?.username ? ` · @${user.username}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void logout();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Đóng menu"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                {user ? getRoleLabel(user.role) : ''}
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-display text-base font-semibold text-slate-900">
                {ROUTE_TITLES[activeRoute]}
              </h1>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {user && (user.role === UserRole.ADMIN || user.role === UserRole.LANDLORD) && (
        <AiChatWidget />
      )}
    </div>
  );
}
