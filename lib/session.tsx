import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const ADMIN_KEY = 'ib:adminKey';
const INTERVIEWER_PREFIX = 'ib:interviewer:';

interface SessionValue {
  ready: boolean;
  adminKey: string | null;
  setAdminKey: (key: string | null) => Promise<void>;
  getInterviewerId: (jobId: string) => string | null;
  setInterviewerId: (jobId: string, interviewerId: string | null) => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [adminKey, setAdminKeyState] = useState<string | null>(null);
  const [interviewers, setInterviewers] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const keys = (await AsyncStorage.getAllKeys()).filter(
          (k) => k === ADMIN_KEY || k.startsWith(INTERVIEWER_PREFIX),
        );
        const pairs = await AsyncStorage.multiGet(keys);
        if (!alive) return;
        const map: Record<string, string> = {};
        for (const [k, v] of pairs) {
          if (v === null) continue;
          if (k === ADMIN_KEY) setAdminKeyState(v);
          else map[k.slice(INTERVIEWER_PREFIX.length)] = v;
        }
        setInterviewers(map);
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const setAdminKey = useCallback(async (key: string | null) => {
    const clean = key?.trim() || null;
    setAdminKeyState(clean);
    if (clean) await AsyncStorage.setItem(ADMIN_KEY, clean);
    else await AsyncStorage.removeItem(ADMIN_KEY);
  }, []);

  const getInterviewerId = useCallback((jobId: string) => interviewers[jobId] ?? null, [interviewers]);

  const setInterviewerId = useCallback(async (jobId: string, id: string | null) => {
    setInterviewers((prev) => {
      const next = { ...prev };
      if (id) next[jobId] = id;
      else delete next[jobId];
      return next;
    });
    if (id) await AsyncStorage.setItem(INTERVIEWER_PREFIX + jobId, id);
    else await AsyncStorage.removeItem(INTERVIEWER_PREFIX + jobId);
  }, []);

  const value = useMemo(
    () => ({ ready, adminKey, setAdminKey, getInterviewerId, setInterviewerId }),
    [ready, adminKey, setAdminKey, getInterviewerId, setInterviewerId],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
