import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { del, get, patch } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import type { ApiEnvelope, PasswordChange, ProfileUpdate, Session, User } from '@/types/api';

export function useSessions() {
  return useQuery({
    queryKey: queryKeys.sessions.all,
    queryFn: ({ signal }) =>
      get<ApiEnvelope<Session[]>>('/auth/sessions', undefined, { signal }).then(
        (envelope) => envelope.data,
      ),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { updateUser } = useAuth();
  return useMutation({
    mutationFn: (update: ProfileUpdate) =>
      patch<ApiEnvelope<User>>('/users/me', update).then((envelope) => envelope.data),
    onSuccess: (user) => {
      updateUser(user);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.me });
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.session });
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: PasswordChange) => patch<void>('/users/me/password', change),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sessions.all });
    },
  });
}

function useInvalidateSessions() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.sessions.all });
}

export function useRevokeSession() {
  const invalidateSessions = useInvalidateSessions();
  return useMutation({
    mutationFn: (familyId: string) => del<void>(`/auth/sessions/${encodeURIComponent(familyId)}`),
    onSuccess: invalidateSessions,
  });
}

export function useSignOutElsewhere() {
  const invalidateSessions = useInvalidateSessions();
  return useMutation({
    mutationFn: () => del<void>('/auth/sessions'),
    onSuccess: invalidateSessions,
  });
}
