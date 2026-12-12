import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** Past this many pixels, the header turns from clear to glass. */
const THRESHOLD = 8;

interface ScrollCtx {
  scrolled: Record<string, boolean>;
  report: (path: string, y: number) => void;
}

const Ctx = createContext<ScrollCtx | null>(null);

/** Remembers, per page, whether content has scrolled under the header. */
export function ScrollProvider({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState<Record<string, boolean>>({});
  const report = useCallback((path: string, y: number) => {
    const past = y > THRESHOLD;
    setScrolled((prev) => (prev[path] === past ? prev : { ...prev, [path]: past }));
  }, []);
  const value = useMemo(() => ({ scrolled, report }), [scrolled, report]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Spread onto a page's ScrollView. */
export function useScrollReporter() {
  const ctx = useContext(Ctx);
  const path = usePathname();
  const report = ctx?.report;
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => report?.(path, e.nativeEvent.contentOffset.y),
    [report, path],
  );
  return { onScroll, scrollEventThrottle: 16 };
}

/** Whether the current page has content under the header. */
export function usePageScrolled(): boolean {
  const ctx = useContext(Ctx);
  const path = usePathname();
  return !!ctx?.scrolled[path];
}
