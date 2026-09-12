import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { queryClient } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { AlertChipsProvider } from '@/components/feedback/AlertChips';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { PreferencesProvider } from '@/features/preferences/PreferencesProvider';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AlertChipsProvider>
        <AuthProvider>
          <PreferencesProvider>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AppRouter />
            </BrowserRouter>
          </PreferencesProvider>
        </AuthProvider>
      </AlertChipsProvider>
    </QueryClientProvider>
  );
}
