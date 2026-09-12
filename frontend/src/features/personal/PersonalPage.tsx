import { useAuth } from '@/features/auth/useAuth';
import { ChangePasswordForm } from '@/features/personal/ChangePasswordForm';
import { ProfileCard } from '@/features/personal/ProfileCard';
import { SessionsList } from '@/features/personal/SessionsList';

export function PersonalPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-6">
      <ProfileCard user={user} />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <ChangePasswordForm />
        </div>
        <div className="xl:col-span-3">
          <SessionsList />
        </div>
      </div>
    </div>
  );
}
