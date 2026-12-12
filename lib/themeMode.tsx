import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { palettes, themeCss, type ColorName } from './theme';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type Resolved = 'light' | 'dark';

const KEY = 'ib:theme';
const isWeb = Platform.OS === 'web' && typeof document !== 'undefined';

function readChoice(): ThemeChoice {
  if (!isWeb) return 'system';
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function systemDark(): boolean {
  return isWeb && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function apply(resolved: Resolved) {
  if (!isWeb) return;
  document.documentElement.dataset.theme = resolved;
}

/** Global CSS the style system can't express. Installed once, before the first paint. */
const GLOBAL_CSS = `
  ${themeCss()}
  html, body { background: var(--c-bg); -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
  ::selection { background: var(--c-selection); }
  * { -webkit-tap-highlight-color: transparent; }
  #ib-nav, #ib-menu { backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px); }
  :root.theme-switching, :root.theme-switching * {
    transition: background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, fill 0.3s ease, stroke 0.3s ease !important;
  }
  @media (prefers-reduced-motion: reduce) {
    :root.theme-switching, :root.theme-switching * { transition: none !important; }
  }
`;

if (isWeb && !document.getElementById('ib-theme')) {
  const el = document.createElement('style');
  el.id = 'ib-theme';
  el.textContent = GLOBAL_CSS;
  document.head.appendChild(el);
  // Paint the right theme from the very first frame.
  const c = readChoice();
  apply(c === 'system' ? (systemDark() ? 'dark' : 'light') : c);
}

interface ThemeCtx {
  choice: ThemeChoice;
  resolved: Resolved;
  setChoice: (c: ThemeChoice) => void;
  toggle: () => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoiceState] = useState<ThemeChoice>(readChoice);
  const resolved: Resolved = choice === 'system' ? (system === 'dark' ? 'dark' : 'light') : choice;

  useEffect(() => apply(resolved), [resolved]);

  const setChoice = useCallback((c: ThemeChoice) => {
    if (isWeb) {
      // Cross-fade colours only while switching, so normal interaction stays instant.
      const root = document.documentElement;
      root.classList.add('theme-switching');
      window.setTimeout(() => root.classList.remove('theme-switching'), 350);
      try {
        if (c === 'system') window.localStorage.removeItem(KEY);
        else window.localStorage.setItem(KEY, c);
      } catch {
        // storage may be unavailable; the choice still applies for this visit
      }
    }
    setChoiceState(c);
  }, []);

  const toggle = useCallback(() => setChoice(resolved === 'dark' ? 'light' : 'dark'), [resolved, setChoice]);

  const value = useMemo(() => ({ choice, resolved, setChoice, toggle }), [choice, resolved, setChoice, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used inside ThemeProvider');
  return v;
}

/** A colour's concrete value in the current theme, for props that can't use CSS variables. */
export function useRawColor(name: ColorName): string {
  return palettes[useTheme().resolved][name];
}
