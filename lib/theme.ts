export const colors = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  primary: '#4F46E5',
  primaryText: '#FFFFFF',
  primarySoft: '#EEF2FF',
  text: '#0F172A',
  textMuted: '#475569',
  // blind / locked
  blind: '#64748B',
  blindSoft: '#F1F5F9',
  // revealed (fill vs text-safe variants for contrast)
  revealed: '#D97706',
  revealedText: '#92400E',
  revealedSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerText: '#B91C1C',
  dangerSoft: '#FEE2E2',
  success: '#16A34A',
  successText: '#15803D',
  successSoft: '#DCFCE7',
  warningSoft: '#FFEDD5',
  warningText: '#9A3412',
  disabled: '#CBD5E1',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, pill: 999 } as const;
export const font = { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, xxl: 32 } as const;

/** Subtle card shadow; boxShadow works on web and on native (new architecture). */
export const shadow = { boxShadow: '0px 1px 3px rgba(15, 23, 42, 0.08)' } as const;

export const MIN_TOUCH = 44;
