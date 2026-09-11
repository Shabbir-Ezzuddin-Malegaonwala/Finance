import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { queryClient } from '@/app/providers';
import { AppRouter } from '@/app/router';
import { AlertChipsProvider } from '@/components/feedback/AlertChips';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/features/auth/AuthProvider';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AlertChipsProvider>
        <AuthProvider>
          <TooltipProvider delayDuration={200}>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AppRouter />
            </BrowserRouter>
          </TooltipProvider>
        </AuthProvider>
      </AlertChipsProvider>
    </QueryClientProvider>
  );
}
