import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { GLASS_CSS, LIQUID_FILTER_SVG } from './glass';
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
  :root.theme-switching, :root.theme-switching * {
    transition: background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, fill 0.3s ease, stroke 0.3s ease !important;
  }
  ${GLASS_CSS}
  ::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
  ::view-transition-new(root) { z-index: 2; }
  @media (prefers-reduced-motion: reduce) {
    :root.theme-switching, :root.theme-switching * { transition: none !important; }
  }
`;

if (isWeb && !document.getElementById('ib-theme')) {
  const el = document.createElement('style');
  el.id = 'ib-theme';
  el.textContent = GLOBAL_CSS;
  document.head.appendChild(el);
  // The refraction filter that Liquid Glass elements reference.
  const holder = document.createElement('div');
  holder.innerHTML = LIQUID_FILTER_SVG;
  if (holder.firstElementChild) document.body.appendChild(holder.firstElementChild);
  // Paint the right theme from the very first frame.
  const c = readChoice();
  apply(c === 'system' ? (systemDark() ? 'dark' : 'light') : c);
}

export interface Origin {
  x: number;
  y: number;
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => Promise<void>) => { ready: Promise<void> };
};

function store(c: ThemeChoice) {
  try {
    if (c === 'system') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, c);
  } catch {
    // storage may be unavailable; the choice still applies for this visit
  }
}

interface ThemeCtx {
  choice: ThemeChoice;
  resolved: Resolved;
  /** `origin` is where the switch was tapped (viewport px); the new theme grows from there. */
  setChoice: (c: ThemeChoice, origin?: Origin) => void;
  toggle: (origin?: Origin) => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoiceState] = useState<ThemeChoice>(readChoice);
  const resolved: Resolved = choice === 'system' ? (system === 'dark' ? 'dark' : 'light') : choice;

  useEffect(() => apply(resolved), [resolved]);

  const setChoice = useCallback((c: ThemeChoice, origin?: Origin) => {
    if (!isWeb) {
      setChoiceState(c);
      return;
    }
    store(c);
    const root = document.documentElement;
    const next: Resolved = c === 'system' ? (systemDark() ? 'dark' : 'light') : c;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = document as ViewTransitionDoc;

    if (root.dataset.theme === next || reduce || !doc.startViewTransition) {
      // Fallback: a short colour cross-fade (none with reduced motion).
      if (!reduce) {
        root.classList.add('theme-switching');
        window.setTimeout(() => root.classList.remove('theme-switching'), 350);
      }
      setChoiceState(c);
      return;
    }

    // iPhone-style: the new appearance grows out of the switch as a circle.
    const x = origin?.x ?? window.innerWidth - 40;
    const y = origin?.y ?? 22;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const transition = doc.startViewTransition(async () => {
      apply(next);
      setChoiceState(c);
      await new Promise((r) => window.setTimeout(r, 30));
    });
    transition.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 600, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', pseudoElement: '::view-transition-new(root)' },
        );
      })
      .catch(() => undefined);
  }, []);

  const toggle = useCallback(
    (origin?: Origin) => setChoice(resolved === 'dark' ? 'light' : 'dark', origin),
    [resolved, setChoice],
  );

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

/** Centre of an element (by nativeID) in viewport pixels, to start the theme animation there. */
export function originOf(id: string): Origin | undefined {
  if (!isWeb) return undefined;
  const r = document.getElementById(id)?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined;
}
