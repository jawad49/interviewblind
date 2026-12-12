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
  /* Phones: size the app to the live screen height (Android and iOS browsers grow and shrink
     it as their toolbars hide), and keep the page itself from scrolling; content scrolls inside. */
  html, body { height: 100%; overflow: hidden; overscroll-behavior: none; }
  :root #root { height: 100vh; height: 100dvh; }
  html, body { background: var(--c-bg); -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
  ::selection { background: var(--c-selection); }
  * { -webkit-tap-highlight-color: transparent; }
  :root.theme-switching, :root.theme-switching * {
    transition: background-color 0.8s ease, border-color 0.8s ease, color 0.8s ease, fill 0.8s ease, stroke 0.8s ease !important;
  }
  ${GLASS_CSS}
  /* Theme switch: the new appearance spreads from the tap point with a wide, soft edge,
     so one mode bleeds into the other instead of being wiped across. */
  @property --ib-r { syntax: '<length>'; inherits: true; initial-value: 0px; }
  ::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
  ::view-transition-new(root) {
    z-index: 2;
    -webkit-mask-image: radial-gradient(circle at var(--ib-x, 100%) var(--ib-y, 0%), #000 0, #000 calc(var(--ib-r) - var(--ib-feather, 300px)), transparent var(--ib-r));
    mask-image: radial-gradient(circle at var(--ib-x, 100%) var(--ib-y, 0%), #000 0, #000 calc(var(--ib-r) - var(--ib-feather, 300px)), transparent var(--ib-r));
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
  // The refraction filter that Liquid Glass elements reference.
  const holder = document.createElement('div');
  holder.innerHTML = LIQUID_FILTER_SVG;
  if (holder.firstElementChild) document.body.appendChild(holder.firstElementChild);
  // Let pages draw under the iPhone home indicator; the tab bar pads itself with the safe area.
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta && !meta.getAttribute('content')?.includes('viewport-fit')) {
    meta.setAttribute('content', `${meta.getAttribute('content')}, viewport-fit=cover`);
  }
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
        window.setTimeout(() => root.classList.remove('theme-switching'), 850);
      }
      setChoiceState(c);
      return;
    }

    // iPhone-style: the new appearance spreads out of the switch. The edge is
    // feathered over a wide band, so the two modes blend where they meet.
    const x = origin?.x ?? window.innerWidth - 40;
    const y = origin?.y ?? 22;
    const far = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const feather = Math.max(280, far * 0.55);
    root.style.setProperty('--ib-x', `${x}px`);
    root.style.setProperty('--ib-y', `${y}px`);
    root.style.setProperty('--ib-feather', `${feather}px`);
    root.style.setProperty('--ib-r', '0px');
    const transition = doc.startViewTransition(async () => {
      apply(next);
      setChoiceState(c);
      await new Promise((r) => window.setTimeout(r, 30));
    });
    transition.ready
      .then(() => {
        // Slow start, long glide: about 1.5s, like the iPhone's appearance change.
        const anim = root.animate(
          { '--ib-r': ['0px', `${far + feather}px`] } as PropertyIndexedKeyframes,
          { duration: 1500, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)', fill: 'forwards' },
        );
        // The old appearance dims slightly as it is covered, which deepens the blend.
        root.animate(
          { opacity: [1, 0.85] },
          { duration: 1500, easing: 'ease-in', pseudoElement: '::view-transition-old(root)', fill: 'forwards' },
        );
        return anim.finished;
      })
      .then(() => {
        for (const v of ['--ib-x', '--ib-y', '--ib-feather', '--ib-r']) root.style.removeProperty(v);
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
