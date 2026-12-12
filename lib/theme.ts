import { Platform, type TextStyle } from 'react-native';

/**
 * Light and dark colour tokens, modelled on apple.com.
 *
 * On web every colour is a CSS variable (`var(--c-name)`), so switching
 * theme only flips the variables on <html>: no re-render, and colours can
 * cross-fade. Native builds use the light values directly.
 */
const LIGHT = {
  // surfaces
  bg: '#F5F5F7', // app pages: grouped background
  surface: '#FFFFFF', // marketing sections
  surfaceAlt: '#F5F5F7', // alternating sections, footer
  card: '#FFFFFF',
  elevated: '#FFFFFF',
  field: '#FAFAFC',
  rowHover: '#FAFAFC',
  navBg: 'rgba(255, 255, 255, 0.8)',
  overlay: 'rgba(255, 255, 255, 0.96)',
  // lines
  border: 'rgba(0, 0, 0, 0.06)',
  hairline: '#E5E5EA',
  divider: '#D2D2D7',
  // accent
  primary: '#0071E3',
  primaryHover: '#0077ED',
  primaryText: '#FFFFFF',
  primarySoft: 'rgba(0, 113, 227, 0.08)',
  accent: '#0066CC', // links and accent text
  focusRing: 'rgba(0, 113, 227, 0.32)',
  // neutrals
  tint: '#E8E8ED',
  tintPressed: '#DCDCE1',
  ghostHover: 'rgba(0, 0, 0, 0.04)',
  text: '#1D1D1F',
  textMuted: '#6E6E73',
  textFaint: '#86868B',
  // stages
  blind: '#6E6E73',
  blindSoft: '#EDEDF0',
  revealed: '#0071E3',
  revealedText: '#0066CC',
  revealedSoft: 'rgba(0, 113, 227, 0.08)',
  steel: '#AEAEB2', // blind bars, quiet dots
  mist: '#E8E8ED', // quiet chips
  // meaning
  danger: '#D70015',
  /** iOS system red: the swipe-to-delete fill. */
  destructiveFill: '#FF3B30',
  dangerHover: '#C20012',
  dangerText: '#C9001A',
  dangerSoft: 'rgba(215, 0, 21, 0.07)',
  dangerSoftHover: 'rgba(215, 0, 21, 0.12)',
  success: '#248A3D',
  successText: '#1E7B34',
  successSoft: 'rgba(36, 138, 61, 0.09)',
  warning: '#FF9500',
  warningText: '#A34700',
  warningSoft: 'rgba(255, 149, 0, 0.12)',
  disabled: '#D2D2D7',
  disabledText: '#FFFFFF',
  selection: 'rgba(0, 113, 227, 0.18)',
  // glass (vibrancy): tints over a blurred, saturated backdrop
  glassThin: 'rgba(255, 255, 255, 0.55)',
  glassRegular: 'rgba(255, 255, 255, 0.72)',
  glassThick: 'rgba(255, 255, 255, 0.85)',
  glassChrome: 'rgba(255, 255, 255, 0.8)',
  glassChromeScrolled: 'rgba(255, 255, 255, 0.88)',
  glassCard: 'rgba(255, 255, 255, 0.72)',
  glassBorder: 'rgba(255, 255, 255, 0.4)',
  glassEdge: 'rgba(0, 0, 0, 0.06)',
  glassHighlight: 'rgba(255, 255, 255, 0.5)',
  glassSolid: '#F9F9FB',
  // light around the pointer: blue at the cursor, the others scattered around it
  lightBlue: 'rgba(0, 113, 227, 0.20)',
  lightPurple: 'rgba(191, 90, 242, 0.16)',
  lightPink: 'rgba(255, 55, 95, 0.12)',
  lightTeal: 'rgba(100, 210, 255, 0.18)',
  // content panes: thinner than the header bar, so light behind them shows through
  glassPane: 'rgba(255, 255, 255, 0.74)',
  dim: 'rgba(0, 0, 0, 0.3)',
} as const;

export type ColorName = keyof typeof LIGHT;

const DARK: Record<ColorName, string> = {
  bg: '#000000',
  surface: '#000000',
  surfaceAlt: '#161617',
  card: '#1D1D1F',
  elevated: '#2C2C2E',
  field: '#161617',
  rowHover: '#242426',
  navBg: 'rgba(22, 22, 23, 0.72)',
  overlay: 'rgba(0, 0, 0, 0.96)',
  border: 'rgba(255, 255, 255, 0.08)',
  hairline: '#2C2C2E',
  divider: '#424245',
  primary: '#0071E3',
  primaryHover: '#0A84FF',
  primaryText: '#FFFFFF',
  primarySoft: 'rgba(41, 151, 255, 0.14)',
  accent: '#2997FF',
  focusRing: 'rgba(41, 151, 255, 0.45)',
  tint: '#2C2C2E',
  tintPressed: '#3A3A3C',
  ghostHover: 'rgba(255, 255, 255, 0.07)',
  text: '#F5F5F7',
  textMuted: '#A1A1A6',
  textFaint: '#86868B',
  blind: '#A1A1A6',
  blindSoft: '#2C2C2E',
  revealed: '#2997FF',
  revealedText: '#2997FF',
  revealedSoft: 'rgba(41, 151, 255, 0.14)',
  steel: '#636366',
  mist: '#2C2C2E',
  danger: '#E0302A',
  destructiveFill: '#FF453A',
  dangerHover: '#F03E37',
  dangerText: '#FF6961',
  dangerSoft: 'rgba(255, 69, 58, 0.14)',
  dangerSoftHover: 'rgba(255, 69, 58, 0.22)',
  success: '#30D158',
  successText: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.14)',
  warning: '#FF9F0A',
  warningText: '#FFB340',
  warningSoft: 'rgba(255, 159, 10, 0.14)',
  disabled: '#3A3A3C',
  disabledText: '#8E8E93',
  selection: 'rgba(41, 151, 255, 0.35)',
  glassThin: 'rgba(30, 30, 32, 0.45)',
  glassRegular: 'rgba(30, 30, 32, 0.65)',
  glassThick: 'rgba(30, 30, 32, 0.8)',
  glassChrome: 'rgba(22, 22, 23, 0.72)',
  glassChromeScrolled: 'rgba(22, 22, 23, 0.82)',
  glassCard: 'rgba(30, 30, 32, 0.66)',
  glassBorder: 'rgba(255, 255, 255, 0.12)',
  glassEdge: 'rgba(255, 255, 255, 0.06)',
  glassHighlight: 'rgba(255, 255, 255, 0.15)',
  lightBlue: 'rgba(41, 151, 255, 0.40)',
  lightPurple: 'rgba(191, 90, 242, 0.36)',
  lightPink: 'rgba(255, 55, 95, 0.30)',
  lightTeal: 'rgba(100, 210, 255, 0.26)',
  glassPane: 'rgba(28, 28, 30, 0.72)',
  glassSolid: '#1D1D1F',
  dim: 'rgba(0, 0, 0, 0.45)',
};

/** Concrete values, for the few places that can't take a CSS variable (SVG attributes). */
export const palettes = { light: LIGHT as Record<ColorName, string>, dark: DARK };

const isWeb = Platform.OS === 'web';
const names = Object.keys(LIGHT) as ColorName[];

export const colors = Object.fromEntries(names.map((n) => [n, isWeb ? `var(--c-${n})` : LIGHT[n]])) as Record<
  ColorName,
  string
>;

/** Shadows are almost invisible in light mode and become a faint rim in dark mode. */
const SHADOWS = {
  light: {
    card: '0px 1px 2px rgba(0, 0, 0, 0.03)',
    raised: '0px 8px 30px rgba(0, 0, 0, 0.08)',
    glass: '0px 8px 32px rgba(0, 0, 0, 0.08)',
  },
  dark: {
    card: '0px 0px 0px 1px rgba(255, 255, 255, 0.04)',
    raised: '0px 0px 0px 1px rgba(255, 255, 255, 0.10), 0px 10px 40px rgba(0, 0, 0, 0.6)',
    glass: '0px 8px 32px rgba(0, 0, 0, 0.45)',
  },
} as const;

export const shadow = { boxShadow: isWeb ? 'var(--shadow-card)' : SHADOWS.light.card } as const;
export const shadowRaised = { boxShadow: isWeb ? 'var(--shadow-raised)' : SHADOWS.light.raised } as const;

/** The CSS variable sheet behind `colors` (web only). */
export function themeCss(): string {
  const vars = (c: Record<ColorName, string>, s: { card: string; raised: string; glass: string }) =>
    names.map((n) => `--c-${n}: ${c[n]};`).join(' ') +
    ` --shadow-card: ${s.card}; --shadow-raised: ${s.raised}; --shadow-glass: ${s.glass};`;
  return `
    :root { ${vars(LIGHT, SHADOWS.light)} color-scheme: light; }
    :root[data-theme="dark"] { ${vars(DARK, SHADOWS.dark)} color-scheme: dark; }
  `;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, section: 96 } as const;
export const radius = { sm: 10, md: 14, lg: 18, xl: 28, pill: 980 } as const;
export const font = { xs: 12, sm: 14, md: 17, lg: 21, xl: 28, xxl: 40 } as const;
export const layout = { text: 980, wide: 1200, nav: 44, mobile: 734, tabBar: 50, tabBarGap: 12 } as const;

/** Glass materials, thinnest to thickest. Tints live in `colors` (glass*); blur radii are the same in both themes. */
export const GLASS_BLUR = { thin: 12, regular: 20, thick: 30, chrome: 20, card: 20, button: 16 } as const;
export type GlassVariant = keyof typeof GLASS_BLUR;

const TEXT = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif',
});
const DISPLAY = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif',
});

/**
 * Type scale after apple.com: large text is tight (about -0.02em at 56px),
 * body text sits at 17px with 1.47 leading, nav and footer text at 12px.
 */
export const type = {
  hero: { fontFamily: DISPLAY, fontSize: 56, lineHeight: 60, letterSpacing: -1.1, fontWeight: '600' },
  heroSmall: { fontFamily: DISPLAY, fontSize: 40, lineHeight: 44, letterSpacing: -0.6, fontWeight: '600' },
  section: { fontFamily: DISPLAY, fontSize: 40, lineHeight: 44, letterSpacing: -0.4, fontWeight: '600' },
  lead: { fontFamily: DISPLAY, fontSize: 24, lineHeight: 30, letterSpacing: 0.1, fontWeight: '400' },
  largeTitle: { fontFamily: DISPLAY, fontSize: 40, lineHeight: 44, letterSpacing: -0.4, fontWeight: '600' },
  title1: { fontFamily: DISPLAY, fontSize: 28, lineHeight: 32, letterSpacing: -0.3, fontWeight: '600' },
  title2: { fontFamily: DISPLAY, fontSize: 24, lineHeight: 28, letterSpacing: -0.25, fontWeight: '600' },
  title3: { fontFamily: DISPLAY, fontSize: 21, lineHeight: 25, letterSpacing: -0.2, fontWeight: '600' },
  headline: { fontFamily: TEXT, fontSize: 17, lineHeight: 21, letterSpacing: -0.37, fontWeight: '600' },
  body: { fontFamily: TEXT, fontSize: 17, lineHeight: 25, letterSpacing: -0.37, fontWeight: '400' },
  callout: { fontFamily: TEXT, fontSize: 16, lineHeight: 23, letterSpacing: -0.3, fontWeight: '400' },
  subhead: { fontFamily: TEXT, fontSize: 14, lineHeight: 20, letterSpacing: -0.15, fontWeight: '400' },
  footnote: { fontFamily: TEXT, fontSize: 12, lineHeight: 16, letterSpacing: -0.12, fontWeight: '400' },
  caption: { fontFamily: TEXT, fontSize: 12, lineHeight: 16, letterSpacing: -0.1, fontWeight: '500' },
  eyebrow: { fontFamily: TEXT, fontSize: 14, lineHeight: 18, letterSpacing: -0.15, fontWeight: '600' },
  nav: { fontFamily: TEXT, fontSize: 12, lineHeight: 16, letterSpacing: -0.12, fontWeight: '400' },
} satisfies Record<string, TextStyle>;

export const MIN_TOUCH = 44;

/** Initials avatars: saturated tones that keep white text readable in both themes. */
export const AVATAR_TONES = ['#0071E3', '#5E5CE6', '#0E7C86', '#6E6E73', '#9A42C8'] as const;
export function avatarTone(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(h) % AVATAR_TONES.length]!;
}
