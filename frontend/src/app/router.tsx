import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { RouteErrorBoundary } from '@/components/feedback/RouteErrorBoundary';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { useAuth } from '@/features/auth/useAuth';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';

const AnalyticsPage = lazy(() => import('@/features/analytics/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const WalletPage = lazy(() => import('@/features/wallet/WalletPage').then(m => ({ default: m.WalletPage })));
const MessagesPage = lazy(() => import('@/features/messages/MessagesPage').then(m => ({ default: m.MessagesPage })));
const PersonalPage = lazy(() => import('@/features/personal/PersonalPage').then(m => ({ default: m.PersonalPage })));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then(m => ({ default: m.SettingsPage })));
const HelpPage = lazy(() => import('@/features/help/HelpPage').then(m => ({ default: m.HelpPage })));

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
          <Route
            path="/analytics"
            element={
              <RouteErrorBoundary>
                <Suspense fallback={<div className="flex-1 animate-pulse" />}>
                  <AnalyticsPage />
                </Suspense>
              </RouteErrorBoundary>
            }
          />
          <Route
            path="/messages"
            element={
              <RouteErrorBoundary>
                <Suspense fallback={<div className="flex-1 animate-pulse" />}>
                  <MessagesPage />
                </Suspense>
              </RouteErrorBoundary>
            }
          />
          <Route
            path="/personal"
            element={
              <RouteErrorBoundary>
                <Suspense fallback={<div className="flex-1 animate-pulse" />}>
                  <PersonalPage />
                </Suspense>
              </RouteErrorBoundary>
            }
          />
          <Route
            path="/wallet"
            element={
              <RouteErrorBoundary>
                <Suspense fallback={<div className="flex-1 animate-pulse" />}>
                  <WalletPage />
                </Suspense>
              </RouteErrorBoundary>
            }
          />
          <Route
            path="/settings"
            element={
              <RouteErrorBoundary>
                <Suspense fallback={<div className="flex-1 animate-pulse" />}>
                  <SettingsPage />
                </Suspense>
              </RouteErrorBoundary>
            }
          />
          <Route
            path="/help"
            element={
              <RouteErrorBoundary>
                <Suspense fallback={<div className="flex-1 animate-pulse" />}>
                  <HelpPage />
                </Suspense>
              </RouteErrorBoundary>
            }
          />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
