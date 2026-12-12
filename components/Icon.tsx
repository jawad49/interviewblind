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
  home: 'M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z',
  plusCircle: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 8v8 M8 12h8',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 11v5.5 M12 7.6v0.4',
  sliders: 'M4 7h9 M17 7h3 M15 4.5v5 M4 17h3 M11 17h9 M9 14.5v5',
  trash: 'M3.5 6.5h17 M9 6.5V4.8c0-.7.5-1.3 1.2-1.3h3.6c.7 0 1.2.6 1.2 1.3v1.7 M5.6 6.5l.9 12.6c.1 1 .9 1.9 2 1.9h7c1.1 0 1.9-.9 2-1.9l.9-12.6 M10 10.5v6.5 M14 10.5v6.5',
} as const;

const FALLBACK: Record<IconName, string> = {
  sun: '☀',
  moon: '☾',
  menu: '≡',
  close: '×',
  chevronRight: '›',
  chevronDown: '⌄',
  chevronLeft: '‹',
  home: '⌂',
  plusCircle: '⊕',
  info: 'ⓘ',
  sliders: '⚙',
  trash: '🗑',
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
