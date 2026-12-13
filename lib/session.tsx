import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Me, User } from '../shared/types';
import { api, setAuthToken } from './api';

const TOKEN_KEY = 'ib:session';
// Left over from before accounts; removed on start.
const OLD_KEYS = ['ib:adminKey'];
const OLD_PREFIX = 'ib:interviewer:';

interface SessionValue {
  /** The stored session has been checked with the server. */
  ready: boolean;
  user: User | null;
  isAdmin: boolean;
  /** This user's seat on a job's panel, if they have one. */
  seatFor: (jobId: string) => string | null;
  signIn: (username: string, password: string) => Promise<Me>;
  setupAdmin: (input: { adminKey: string; username: string; displayName: string; password: string }) => Promise<Me>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<Me>;
  signOut: () => Promise<void>;
  /** Re-reads the account and its seats (after being added to a panel, say). */
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  // The saved token has been read from storage (a quick local read). Pages wait for this, so their
  // first requests already carry the sign-in instead of failing with 401.
  const [loaded, setLoaded] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);

  const forget = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setMe(null);
    qc.clear(); // nothing from the last account stays on screen
    await AsyncStorage.removeItem(TOKEN_KEY);
  }, [qc]);

  const adopt = useCallback(
    async (t: string, m: Me) => {
      qc.clear();
      setAuthToken(t, () => void forget());
      setToken(t);
      setMe(m);
      await AsyncStorage.setItem(TOKEN_KEY, t);
    },
    [qc, forget],
  );

  // On start: tidy old keys, then check the stored session with the server.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const keys = await AsyncStorage.getAllKeys();
        const old = keys.filter((k) => OLD_KEYS.includes(k) || k.startsWith(OLD_PREFIX));
        if (old.length) await AsyncStorage.multiRemove(old);
        const t = await AsyncStorage.getItem(TOKEN_KEY);
        if (!t) return;
        setAuthToken(t, () => void forget());
        if (alive) setLoaded(true);
        const r = await api<{ me: Me | null }>('/auth').catch(() => null);
        if (!alive) return;
        if (r?.me) {
          setToken(t);
          setMe(r.me);
        } else if (r) {
          await forget(); // the server no longer knows this session
        } else {
          setToken(t); // offline: keep it and try again later
        }
      } finally {
        if (alive) {
          setLoaded(true);
          setReady(true);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [forget]);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const r = await api<{ token: string; me: Me }>('/auth?action=login', { method: 'POST', body: { username, password } });
      await adopt(r.token, r.me);
      return r.me;
    },
    [adopt],
  );

  const setupAdmin = useCallback(
    async (input: { adminKey: string; username: string; displayName: string; password: string }) => {
      const r = await api<{ token: string; me: Me }>('/auth?action=setup', { method: 'POST', body: input });
      await adopt(r.token, r.me);
      return r.me;
    },
    [adopt],
  );

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const r = await api<{ me: Me }>('/auth?action=password', { method: 'POST', body: { currentPassword, newPassword } });
    setMe(r.me);
    return r.me;
  }, []);

  const signOut = useCallback(async () => {
    await api('/auth?action=logout', { method: 'POST' }).catch(() => undefined);
    await forget();
  }, [forget]);

  const refresh = useCallback(async () => {
    if (!token) return;
    const r = await api<{ me: Me | null }>('/auth').catch(() => null);
    if (r?.me) setMe(r.me);
  }, [token]);

  const seatFor = useCallback(
    (jobId: string) => me?.seats.find((s) => s.jobId === jobId)?.interviewerId ?? null,
    [me],
  );

  const user = me?.user ?? null;
  const value = useMemo(
    () => ({ ready, user, isAdmin: user?.role === 'admin', seatFor, signIn, setupAdmin, changePassword, signOut, refresh }),
    [ready, user, seatFor, signIn, setupAdmin, changePassword, signOut, refresh],
  );
  return <SessionContext.Provider value={value}>{loaded ? children : null}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
