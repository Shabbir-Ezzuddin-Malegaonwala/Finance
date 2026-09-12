import { Loader2 } from 'lucide-react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { RouteErrorBoundary } from '@/components/feedback/RouteErrorBoundary';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { useAuth } from '@/features/auth/useAuth';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';

export function ProtectedRoute() {
  const { status } = useAuth();

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">Restoring session</span>
      </div>
    );
  }
  if (status === 'unauthenticated') return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route
            index
            element={
              <RouteErrorBoundary>
                <DashboardPage />
              </RouteErrorBoundary>
            }
          />
          <Route
            path="/transactions"
            element={
              <RouteErrorBoundary>
                <TransactionsPage />
              </RouteErrorBoundary>
            }
          />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
