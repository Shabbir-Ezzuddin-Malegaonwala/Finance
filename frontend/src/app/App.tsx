import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { queryClient } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { AlertChipsProvider } from '@/components/feedback/AlertChips';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { TourProvider } from '@/features/onboarding/TourProvider';
import { PreferencesProvider } from '@/features/preferences/PreferencesProvider';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AlertChipsProvider>
        <AuthProvider>
          <PreferencesProvider>
            <TooltipProvider>
              <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <TourProvider>
                  <AppRouter />
                </TourProvider>
              </BrowserRouter>
            </TooltipProvider>
          </PreferencesProvider>
        </AuthProvider>
      </AlertChipsProvider>
    </QueryClientProvider>
  );
}
