import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { HelpHint } from '@/components/common/HelpHint';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useChangePassword } from '@/features/personal/usePersonal';
import { ApiError } from '@/lib/api';
import { getErrorChipText } from '@/lib/errorMessages';
import { cn } from '@/lib/utils';

const PASSWORD_LENGTH = { min: 8, max: 72 };

const CHARACTER_CLASSES = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/];

type PasswordStrength = { score: 0 | 1 | 2 | 3; label: string };

export function passwordStrength(password: string): PasswordStrength {
  if (password.length < PASSWORD_LENGTH.min)
    return { score: 0, label: `Too short — at least ${PASSWORD_LENGTH.min} characters` };
  const classes = CHARACTER_CLASSES.filter((pattern) => pattern.test(password)).length;
  if (classes >= 3 && password.length >= 12) return { score: 3, label: 'Strong password' };
  if (classes >= 2) return { score: 2, label: 'Fair — add length or symbols to strengthen' };
  return { score: 1, label: 'Weak — mix upper, lower, digits and symbols' };
}

const STRENGTH_BAR = ['bg-border', 'bg-destructive', 'bg-accent', 'bg-primary'];

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="text-xs font-medium text-destructive">
      {children}
    </p>
  );
}

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [tooShort, setTooShort] = useState(false);
  const { pushChip, pushApiErrorChip } = useAlertChips();
  const changePassword = useChangePassword();

  const strength = passwordStrength(newPassword);
  const currentPasswordError =
    changePassword.error instanceof ApiError && changePassword.error.code === 'PASSWORD_INCORRECT'
      ? getErrorChipText(changePassword.error)
      : null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const mismatched = newPassword !== confirmPassword;
    setMismatch(mismatched);
    setTooShort(strength.score === 0);
    if (mismatched || strength.score === 0) return;

    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          pushChip('Password changed', 'success');
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
        },
        onError: (error) => {
          if (!(error instanceof ApiError && error.code === 'PASSWORD_INCORRECT'))
            pushApiErrorChip(error);
        },
      },
    );
  };

  return (
    <section className="animate-fade-up rounded-2xl bg-card p-6">
      <div className="flex items-center gap-1.5">
        <h2 className="text-lg font-semibold">Change password</h2>
        <HelpHint label="Change password" text="Other devices are signed out right away." />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Other devices will be signed out after you change it.
      </p>

      <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="space-y-2">
          <Label htmlFor="current-password">Current password</Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => {
              setCurrentPassword(event.target.value);
              changePassword.reset();
            }}
            aria-invalid={currentPasswordError !== null}
            aria-describedby={currentPasswordError ? 'current-password-error' : undefined}
          />
          {currentPasswordError ? (
            <FieldError id="current-password-error">{currentPasswordError}</FieldError>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_LENGTH.min}
            maxLength={PASSWORD_LENGTH.max}
            value={newPassword}
            onChange={(event) => {
              setNewPassword(event.target.value);
              setMismatch(false);
              setTooShort(false);
            }}
            aria-invalid={tooShort}
            aria-describedby="new-password-hint"
          />
          <div id="new-password-hint" className="space-y-1.5">
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={cn(
                    'h-1 flex-1 rounded-full transition-colors',
                    newPassword && strength.score >= step
                      ? STRENGTH_BAR[strength.score]
                      : 'bg-border',
                  )}
                />
              ))}
            </div>
            <p
              className={cn(
                'text-xs',
                tooShort ? 'font-medium text-destructive' : 'text-muted-foreground',
              )}
            >
              {strength.label}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm-password">Confirm new password</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setMismatch(false);
            }}
            aria-invalid={mismatch}
            aria-describedby={mismatch ? 'confirm-password-error' : undefined}
          />
          {mismatch ? (
            <FieldError id="confirm-password-error">Passwords do not match</FieldError>
          ) : null}
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={changePassword.isPending}>
            {changePassword.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            Change password
          </Button>
        </div>
      </form>
    </section>
  );
}
