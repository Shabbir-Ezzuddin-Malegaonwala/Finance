import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getAccessToken,
  post,
  refreshSession,
  setAccessToken,
  subscribeAccessToken,
} from '@/lib/api';
import { readStorage, removeStorage, writeStorage } from '@/lib/storage';
import type { ApiEnvelope, AuthSession, User } from '@/types/api';

const SESSION_FLAG = 'loopr.session';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

export type AuthContextValue = {
  user: User | null;
  accessToken: string | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [restoreStatus, setRestoreStatus] = useState<AuthStatus>('idle');
  const accessToken = useSyncExternalStore(subscribeAccessToken, getAccessToken);

  useEffect(() => {
    if (readStorage(SESSION_FLAG) !== '1') {
      setRestoreStatus('unauthenticated');
      return;
    }
    setRestoreStatus('loading');
    refreshSession()
      .then((session) => {
        setUser(session.user);
        setRestoreStatus('authenticated');
      })
      .catch(() => {
        removeStorage(SESSION_FLAG);
        setRestoreStatus('unauthenticated');
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data: session } = await post<ApiEnvelope<AuthSession>>('/auth/login', {
      email,
      password,
    });
    setAccessToken(session.accessToken);
    setUser(session.user);
    setRestoreStatus('authenticated');
    writeStorage(SESSION_FLAG, '1');
  }, []);

  const logout = useCallback(async () => {
    await post<void>('/auth/logout').finally(() => {
      setAccessToken(null);
      setUser(null);
      setRestoreStatus('unauthenticated');
      removeStorage(SESSION_FLAG);
      queryClient.clear();
    });
  }, [queryClient]);

  const sessionLost = restoreStatus === 'authenticated' && accessToken === null;

  useEffect(() => {
    if (!sessionLost) return;
    removeStorage(SESSION_FLAG);
    queryClient.clear();
  }, [sessionLost, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: sessionLost ? null : user,
      accessToken,
      status: sessionLost ? 'unauthenticated' : restoreStatus,
      login,
      logout,
      updateUser: setUser,
    }),
    [user, accessToken, restoreStatus, sessionLost, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
