import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { glassProps } from '../lib/glass';
import { springs } from '../lib/motion';
import { Spinner } from './Spinner';
import { colors, MIN_TOUCH, radius, spacing, type } from '../lib/theme';

type Variant = 'primary' | 'secondary' | 'outline' | 'glass' | 'danger' | 'destructive' | 'ghost';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'regular' | 'large';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const look: Record<Variant, { bg: string; hover: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, hover: colors.primaryHover, fg: colors.primaryText },
  secondary: { bg: colors.tint, hover: colors.tintPressed, fg: colors.text },
  outline: { bg: 'transparent', hover: colors.primarySoft, fg: colors.accent, border: colors.accent },
  // Translucent: the glass CSS draws the fill, blur and hairline on web.
  glass: { bg: colors.tint, hover: colors.tintPressed, fg: colors.accent },
  danger: { bg: colors.danger, hover: colors.dangerHover, fg: '#FFFFFF' },
  destructive: { bg: colors.dangerSoft, hover: colors.dangerSoftHover, fg: colors.dangerText },
  ghost: { bg: 'transparent', hover: colors.ghostHover, fg: colors.text },
};

/** Capsule button. Feedback starts on press-down and springs back on release. */
export function Button({ title, onPress, variant = 'primary', size = 'regular', disabled, loading, accessibilityLabel, style }: Props) {
  const off = !!disabled || !!loading;
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const l = look[variant];
  const quiet = variant === 'ghost' || variant === 'outline';
  const bg = off && !quiet ? colors.disabled : hover && !off ? l.hover : l.bg;
  const fg = off ? (quiet ? colors.textFaint : colors.disabledText) : l.fg;
  const isGlass = variant === 'glass' && Platform.OS === 'web';
  const fill = isGlass && !off ? null : { backgroundColor: bg };
  const border = l.border ? { borderWidth: 1, borderColor: off ? colors.divider : l.border } : null;

  return (
    <AnimatedPressable
      {...(isGlass ? glassProps('button') : {})}
      onPress={onPress}
      disabled={off}
      onPressIn={() => !reduce && scale.set(withSpring(0.98, springs.press))}
      onPressOut={() => scale.set(withSpring(1, springs.press))}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: off, busy: !!loading }}
      style={[styles.base, size === 'large' && styles.large, fill, border, animated, style]}
    >
      {loading ? (
        <Spinner size={18} color={variant === 'primary' || variant === 'danger' ? '#FFFFFF' : colors.textMuted} />
      ) : (
        <Text style={[size === 'large' ? styles.textLarge : styles.text, { color: fg }]} numberOfLines={1}>
          {title}
        </Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 22,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  large: { minHeight: 50, paddingHorizontal: 28 },
  text: { ...type.body, lineHeight: 21 },
  textLarge: { ...type.body, lineHeight: 21 },
});
