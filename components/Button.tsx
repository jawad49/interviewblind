import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { springs } from '../lib/motion';
import { colors, MIN_TOUCH, radius, spacing, type } from '../lib/theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'destructive' | 'ghost';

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

const look: Record<Variant, { bg: string; hover: string; fg: string }> = {
  primary: { bg: colors.primary, hover: '#33454C', fg: colors.primaryText },
  secondary: { bg: colors.tint, hover: colors.tintPressed, fg: colors.text },
  danger: { bg: colors.danger, hover: '#B04132', fg: '#FFFFFF' },
  destructive: { bg: colors.dangerSoft, hover: '#F6DCD7', fg: colors.dangerText },
  ghost: { bg: 'transparent', hover: 'rgba(194, 223, 227, 0.35)', fg: colors.text },
};

/** Capsule button. Feedback starts on press-down and springs back on release. */
export function Button({ title, onPress, variant = 'primary', size = 'regular', disabled, loading, accessibilityLabel, style }: Props) {
  const off = !!disabled || !!loading;
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const l = look[variant];
  const bg = off && variant !== 'ghost' ? colors.disabled : hover && !off ? l.hover : l.bg;
  const fg = off ? (variant === 'ghost' ? colors.textFaint : '#FFFFFF') : l.fg;

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={off}
      onPressIn={() => !reduce && scale.set(withSpring(0.96, springs.press))}
      onPressOut={() => scale.set(withSpring(1, springs.press))}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: off, busy: !!loading }}
      style={[styles.base, size === 'large' && styles.large, { backgroundColor: bg }, animated, style]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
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
    paddingHorizontal: spacing.lg + 2,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  large: { minHeight: 52, paddingHorizontal: spacing.xl + 4 },
  text: { ...type.subhead, fontWeight: '600' },
  textLarge: { ...type.headline },
});
