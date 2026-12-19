import { useEffect, useState } from 'react';
import {
  AppShell,
  NAV_ITEMS,
  getDefaultRouteForRole,
} from '@/src/components/layout/AppShell';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { ToastProvider } from '@/src/context/ToastContext';
import { AuthPage } from '@/src/pages/AuthPage';
import { ContractsPage } from '@/src/pages/ContractsPage';
import { DashboardPage } from '@/src/pages/DashboardPage';
import { ExpensesPage } from '@/src/pages/ExpensesPage';
import { IncidentsPage } from '@/src/pages/IncidentsPage';
import { InvoicesPage } from '@/src/pages/InvoicesPage';
import { MyRoomPage } from '@/src/pages/MyRoomPage';
import { NotificationsPage } from '@/src/pages/NotificationsPage';
import { RoomsPage } from '@/src/pages/RoomsPage';
import { UtilitiesPage } from '@/src/pages/UtilitiesPage';
import type { AppRoute, UserRole } from '@/src/types';

function WorkspaceRouter() {
  const { user, isAuthenticated } = useAuth();
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');

  useEffect(() => {
    if (!user) return;
    const allowed = NAV_ITEMS.filter((item) =>
      item.roles.includes(user.role)
    ).map((item) => item.id);
    if (!allowed.includes(activeRoute)) {
      setActiveRoute(getDefaultRouteForRole(user.role));
    }
  }, [user, activeRoute]);

  const handleAuthSuccess = (role: UserRole) => {
    setActiveRoute(getDefaultRouteForRole(role));
  };

  if (!isAuthenticated || !user) {
    return <AuthPage onSuccess={handleAuthSuccess} />;
  }

  const renderScreen = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage />;
      case 'my-room':
        return <MyRoomPage onNavigate={setActiveRoute} />;
      case 'rooms':
        return <RoomsPage />;
      case 'contracts':
        return <ContractsPage />;
      case 'utilities':
        return <UtilitiesPage />;
      case 'invoices':
        return <InvoicesPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'incidents':
        return <IncidentsPage />;
      case 'notifications':
        return <NotificationsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <AppShell activeRoute={activeRoute} onNavigate={setActiveRoute}>
      {renderScreen()}
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <WorkspaceRouter />
      </AuthProvider>
    </ToastProvider>
  );
}
