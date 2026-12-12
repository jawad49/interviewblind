import { createElement } from 'react';
import { Platform, Text } from 'react-native';
import { colors } from '../lib/theme';

/** Thin outline icons in the spirit of SF Symbols: 24px grid, 1.5px stroke, round caps. */
const PATHS = {
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 2.5v2 M12 19.5v2 M5.28 5.28l1.41 1.41 M17.31 17.31l1.41 1.41 M2.5 12h2 M19.5 12h2 M5.28 18.72l1.41-1.41 M17.31 6.69l1.41-1.41',
  moon: 'M20 14.2A8 8 0 0 1 9.8 4a8 8 0 1 0 10.2 10.2z',
  menu: 'M4 9h16 M4 15h16',
  close: 'M6 6l12 12 M18 6L6 18',
  chevronRight: 'M9.5 6l6 6-6 6',
  chevronDown: 'M6 9.5l6 6 6-6',
  chevronLeft: 'M14.5 6l-6 6 6 6',
} as const;

const FALLBACK: Record<IconName, string> = {
  sun: '☀',
  moon: '☾',
  menu: '≡',
  close: '×',
  chevronRight: '›',
  chevronDown: '⌄',
  chevronLeft: '‹',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, color = colors.text, strokeWidth = 1.5 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  if (Platform.OS !== 'web') {
    return <Text style={{ fontSize: size, lineHeight: size, color }}>{FALLBACK[name]}</Text>;
  }
  // Colour goes through `style`, so theme CSS variables work.
  return createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      'aria-hidden': true,
      style: { stroke: color, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', display: 'block', flexShrink: 0 },
    },
    createElement('path', { d: PATHS[name] }),
  );
}
