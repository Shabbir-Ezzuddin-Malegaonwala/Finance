import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { BrandMark } from '@/components/layout/BrandMark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/useAuth';
import { ApiError } from '@/lib/api';
import { getErrorChipText } from '@/lib/errorMessages';

type LoginCredentials = { email: string; password: string };

const isInvalidCredentials = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.code === 'AUTH_INVALID_CREDENTIALS';

export function LoginPage() {
  const { status, login } = useAuth();
  const { pushApiErrorChip } = useAlertChips();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => login(credentials.email, credentials.password),
    onError: (error) => {
      if (!isInvalidCredentials(error)) pushApiErrorChip(error);
    },
  });

  if (status === 'authenticated') return <Navigate to="/" replace />;

  const invalidCredentialsText = isInvalidCredentials(loginMutation.error)
    ? getErrorChipText(loginMutation.error)
    : null;

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-32 h-[24rem] w-[24rem] rounded-full bg-accent/10 blur-3xl"
      />

      <section className="animate-fade-up relative w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-2xl shadow-black/40">
        <BrandMark />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to your analytics workspace.</p>

        <form
          className="mt-8 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            loginMutation.mutate({ email, password });
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              aria-invalid={invalidCredentialsText !== null}
              aria-describedby={invalidCredentialsText ? 'login-error' : undefined}
            />
          </div>

          {invalidCredentialsText ? (
            <div
              id="login-error"
              role="status"
              className="flex items-center gap-2 rounded-full bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {invalidCredentialsText}
            </div>
          ) : null}

          <Button type="submit" size="lg" className="w-full" disabled={loginMutation.isPending}>
            {loginMutation.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            Sign in
          </Button>
        </form>
      </section>
    </main>
  );
}
