import type { TextStyle } from 'react-native';

/**
 * "Silent Waters" palette.
 * ink #253237 · slate #5C6B73 · steel #9DB4C0 · mist #C2DFE3 · frost #E0FBFC
 * Brand and neutrals come only from these five. Red, green and amber are kept
 * for meaning (errors, success, flags) and are muted to sit with the palette.
 */
export const palette = {
  ink: '#253237',
  slate: '#5C6B73',
  steel: '#9DB4C0',
  mist: '#C2DFE3',
  frost: '#E0FBFC',
} as const;

export const colors = {
  bg: '#F2F7F8',
  card: '#FFFFFF',
  border: 'rgba(37, 50, 55, 0.09)',
  hairline: 'rgba(37, 50, 55, 0.08)',
  primary: palette.ink,
  primaryText: '#FFFFFF',
  primarySoft: palette.frost,
  tint: 'rgba(194, 223, 227, 0.55)',
  tintPressed: 'rgba(157, 180, 192, 0.45)',
  text: palette.ink,
  textMuted: palette.slate,
  textFaint: '#7C8A91',
  // blind / locked
  blind: palette.slate,
  blindSoft: '#E7EEF0',
  // revealed: clarity, so the brightest tone of the palette
  revealed: palette.ink,
  revealedText: palette.ink,
  revealedSoft: palette.frost,
  steel: palette.steel,
  mist: palette.mist,
  danger: '#C24A3A',
  dangerText: '#A33B2D',
  dangerSoft: '#FBEBE8',
  success: '#2E8A66',
  successText: '#22704F',
  successSoft: '#E2F3EB',
  warning: '#C98A3C',
  warningSoft: '#FBF0E1',
  warningText: '#85521A',
  disabled: '#C7D3D7',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;
export const font = { xs: 12, sm: 14, md: 17, lg: 20, xl: 28, xxl: 34 } as const;

/**
 * Apple-style type scale: weight, size and leading as a set, with tracking
 * tightened as text grows and left near zero for small text.
 */
export const type = {
  hero: { fontSize: 48, lineHeight: 52, letterSpacing: -1.4, fontWeight: '700' },
  largeTitle: { fontSize: 34, lineHeight: 40, letterSpacing: -0.8, fontWeight: '700' },
  title1: { fontSize: 28, lineHeight: 34, letterSpacing: -0.6, fontWeight: '700' },
  title2: { fontSize: 22, lineHeight: 28, letterSpacing: -0.4, fontWeight: '700' },
  title3: { fontSize: 20, lineHeight: 25, letterSpacing: -0.35, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, letterSpacing: -0.35, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 25, letterSpacing: -0.3, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 22, letterSpacing: -0.25, fontWeight: '400' },
  subhead: { fontSize: 15, lineHeight: 20, letterSpacing: -0.2, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, letterSpacing: -0.05, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0, fontWeight: '500' },
  eyebrow: { fontSize: 13, lineHeight: 16, letterSpacing: 0.6, fontWeight: '600', textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

/** Layered soft shadow: a tight contact shadow plus a wide ambient one. */
export const shadow = {
  boxShadow: '0px 1px 2px rgba(37, 50, 55, 0.05), 0px 8px 24px rgba(37, 50, 55, 0.06)',
} as const;
export const shadowRaised = {
  boxShadow: '0px 2px 4px rgba(37, 50, 55, 0.06), 0px 16px 40px rgba(37, 50, 55, 0.10)',
} as const;

export const MIN_TOUCH = 44;

/** Initials avatars use darker palette tones so white text stays readable. */
export const AVATAR_TONES = ['#253237', '#5C6B73', '#3E5561', '#4B6470', '#34474F'] as const;
export function avatarTone(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(h) % AVATAR_TONES.length]!;
}
