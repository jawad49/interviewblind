import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { paneProps } from '../lib/glass';
import { springs } from '../lib/motion';
import { colors, radius, shadow, shadowRaised, spacing } from '../lib/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Props {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** A tinted card: red or green border, or an accent / revealed wash. */
  tone?: Tone;
}

type Tone = 'danger' | 'success' | 'accent' | 'revealed';
const TONE: Record<Tone, ViewStyle> = {
  danger: { borderColor: colors.danger },
  success: { borderColor: colors.success },
  accent: { backgroundColor: colors.primarySoft, borderColor: colors.mist },
  revealed: { backgroundColor: colors.revealedSoft, borderColor: colors.revealed },
};
const web = Platform.OS === 'web';

/**
 * Rounded surface: frosted glass on web (the header bar's material), a solid card on
 * native. With onPress it becomes a tappable card that presses in.
 */
export function Card({ children, style, onPress, accessibilityLabel, tone }: Props) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  // 0 = resting, 1 = lifted (hover). Pressing squeezes to 0.98 like a key.
  const lift = useSharedValue(0);
  const press = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateY: -2 * lift.get() }, { scale: (1 + 0.01 * lift.get()) * press.get() }],
  }));
  const hoverIn = () => {
    setHover(true);
    if (!reduce) lift.set(withSpring(1, springs.snappy));
  };
  const hoverOut = () => {
    setHover(false);
    lift.set(withSpring(0, springs.snappy));
  };
  // On web the glass CSS draws the surface (tint, tone, hairline, shadow). The card only
  // supplies its shape: a pressable card's styles end up inline, and would beat the CSS.
  const surface = web ? styles.shape : [styles.shape, styles.solid, tone && TONE[tone]];
  const material = paneProps(tone);

  if (!onPress) {
    return (
      <View {...material} style={[surface, style]}>
        {children}
      </View>
    );
  }
  return (
    <AnimatedPressable
      {...material}
      onPress={onPress}
      onPressIn={() => !reduce && press.set(withSpring(0.98, springs.press))}
      onPressOut={() => press.set(withSpring(1, springs.press))}
      onHoverIn={hoverIn}
      onHoverOut={hoverOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[surface, hover && !web && shadowRaised, style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  shape: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm },
  // Native: a solid card.
  solid: {
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
});
