import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { glassProps } from '../lib/glass';
import { colors, type GlassVariant } from '../lib/theme';

interface Props extends ViewProps {
  variant?: GlassVariant;
  /** Extra data-* flags, e.g. { scrolled: 'true' } or { liquid: '' }. */
  data?: Record<string, string>;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** Solid stand-ins for native, where the web glass CSS doesn't run. */
const NATIVE_TINT: Record<GlassVariant, string> = {
  thin: colors.surfaceAlt,
  regular: colors.card,
  thick: colors.card,
  chrome: colors.surface,
  card: colors.card,
  button: colors.tint,
};

/**
 * Apple-style translucent material ("vibrancy"): content underneath shows
 * through blurred and colour-saturated. Variants go from thin to thick, plus
 * chrome for bars and card for content.
 */
export function GlassView({ variant = 'regular', data, style, children, ...rest }: Props) {
  return (
    <View
      {...rest}
      {...glassProps(variant, data)}
      style={[Platform.OS === 'web' ? null : { backgroundColor: NATIVE_TINT[variant] }, styles.base, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { position: 'relative' },
});
