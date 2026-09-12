import { useState } from 'react';
import { Loader2, Pencil } from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUpdateProfile } from '@/features/personal/usePersonal';
import { usePreferences } from '@/features/preferences/usePreferences';
import { cn } from '@/lib/utils';
import type { ProfileUpdate, User } from '@/types/api';

export const PRESET_PORTRAITS = [12, 20, 32, 47, 51, 56, 60, 68].map(
  (seed) => `https://i.pravatar.cc/96?img=${seed}`,
);

const NAME_LENGTH = { min: 2, max: 60 };
const AVATAR_URL_MAX = 300;

function validateProfile(name: string, avatarUrl: string) {
  const errors: { name?: string; avatarUrl?: string } = {};
  if (name.length < NAME_LENGTH.min || name.length > NAME_LENGTH.max)
    errors.name = `Display name must be ${NAME_LENGTH.min}–${NAME_LENGTH.max} characters`;
  if (!avatarUrl.startsWith('https://') || avatarUrl.length > AVATAR_URL_MAX)
    errors.avatarUrl = 'Portrait must be an https URL';
  return errors;
}

function EditProfileDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState(user.name);
  const [preset, setPreset] = useState<string | null>(
    PRESET_PORTRAITS.includes(user.avatarUrl) ? user.avatarUrl : null,
  );
  const [customUrl, setCustomUrl] = useState(
    PRESET_PORTRAITS.includes(user.avatarUrl) ? '' : user.avatarUrl,
  );
  const [errors, setErrors] = useState<{ name?: string; avatarUrl?: string }>({});
  const { pushChip, pushApiErrorChip } = useAlertChips();
  const updateProfile = useUpdateProfile();

  const avatarUrl = customUrl.trim() || preset || '';
  const trimmedName = name.trim();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validateProfile(trimmedName, avatarUrl);
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.avatarUrl) return;

    const update: ProfileUpdate = {};
    if (trimmedName !== user.name) update.name = trimmedName;
    if (avatarUrl !== user.avatarUrl) update.avatarUrl = avatarUrl;
    if (Object.keys(update).length === 0) {
      onOpenChange(false);
      return;
    }
    updateProfile.mutate(update, {
      onSuccess: () => {
        pushChip('Profile updated', 'success');
        onOpenChange(false);
      },
      onError: pushApiErrorChip,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
        </DialogHeader>

        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          <div className="flex items-center gap-4">
            <Avatar src={avatarUrl || undefined} name={trimmedName || user.name} size={64} />
            <div className="flex-1 space-y-2">
              <Label htmlFor="profile-name">Display name</Label>
              <Input
                id="profile-name"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={errors.name !== undefined}
                aria-describedby={errors.name ? 'profile-name-error' : undefined}
              />
              {errors.name ? (
                <p id="profile-name-error" className="text-xs font-medium text-destructive">
                  {errors.name}
                </p>
              ) : null}
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Portrait</legend>
            <div className="mt-2 grid grid-cols-4 gap-3 sm:grid-cols-8">
              {PRESET_PORTRAITS.map((url, index) => {
                const selected = preset === url && customUrl.trim() === '';
                return (
                  <label
                    key={url}
                    className={cn(
                      'relative cursor-pointer rounded-xl ring-offset-background transition-shadow has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2',
                      selected ? 'ring-2 ring-primary' : 'hover:ring-2 hover:ring-border',
                    )}
                  >
                    <input
                      type="radio"
                      name="portrait"
                      value={url}
                      checked={selected}
                      onChange={() => {
                        setPreset(url);
                        setCustomUrl('');
                      }}
                      className="sr-only"
                    />
                    <span className="sr-only">Portrait {index + 1}</span>
                    <img
                      src={url}
                      alt=""
                      width={56}
                      height={56}
                      loading="lazy"
                      className="aspect-square w-full rounded-xl bg-surface object-cover"
                    />
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="profile-avatar-url">Custom portrait URL</Label>
            <Input
              id="profile-avatar-url"
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={customUrl}
              onChange={(event) => setCustomUrl(event.target.value)}
              aria-invalid={errors.avatarUrl !== undefined}
              aria-describedby={errors.avatarUrl ? 'profile-avatar-error' : 'profile-avatar-hint'}
            />
            {errors.avatarUrl ? (
              <p id="profile-avatar-error" className="text-xs font-medium text-destructive">
                {errors.avatarUrl}
              </p>
            ) : (
              <p id="profile-avatar-hint" className="text-xs text-muted-foreground">
                Leave empty to use the selected preset.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              Save profile
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProfileCard({ user }: { user: User }) {
  const [editing, setEditing] = useState(false);
  const { formatDate } = usePreferences();

  return (
    <section className="animate-fade-up rounded-2xl bg-card p-6">
      <div className="flex flex-wrap items-center gap-5">
        <Avatar src={user.avatarUrl} name={user.name} size={96} className="rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h2 data-testid="profile-name" className="truncate text-[28px] font-bold leading-tight">
            {user.name}
          </h2>
          <p className="mt-1 truncate text-sm text-muted-foreground">{user.email}</p>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="text-muted-foreground">Role</dt>
              <dd className="font-medium capitalize">{user.role}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-muted-foreground">Member since</dt>
              <dd className="font-medium">{formatDate(user.createdAt)}</dd>
            </div>
          </dl>
        </div>
        <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
          <Pencil aria-hidden="true" />
          Edit profile
        </Button>
      </div>

      {editing ? <EditProfileDialog user={user} open onOpenChange={setEditing} /> : null}
    </section>
  );
}
