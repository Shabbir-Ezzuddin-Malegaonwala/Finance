import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { get, put } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type { ApiEnvelope, Preferences } from '@/types/api';

export function usePreferencesQuery() {
  return useQuery({
    queryKey: queryKeys.users.preferences,
    queryFn: ({ signal }) =>
      get<ApiEnvelope<Preferences>>('/users/me/preferences', undefined, { signal }).then(
        (envelope) => envelope.data,
      ),
  });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuth();
  return useMutation({
    mutationFn: (preferences: Preferences) =>
      put<ApiEnvelope<Preferences>>('/users/me/preferences', preferences).then(
        (envelope) => envelope.data,
      ),
    onSuccess: (preferences) => {
      queryClient.setQueryData(queryKeys.users.preferences, preferences);
      // PreferencesProvider reads user.preferences, so push the saved copy into auth state too.
      if (user) updateUser({ ...user, preferences });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.me });
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.session });
    },
  });
}
