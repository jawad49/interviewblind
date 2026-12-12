import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { glassProps } from '../lib/glass';
import { springs } from '../lib/motion';
import { colors, radius, shadow, shadowRaised, spacing } from '../lib/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Props {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Frosted glass, the same material as the header bar, instead of a solid surface. */
  glass?: boolean;
}

/** Rounded surface. With onPress it becomes a tappable card that presses in. */
export function Card({ children, style, onPress, accessibilityLabel, glass }: Props) {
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
  const surface = glass ? [styles.card, styles.glass] : styles.card;
  const material = glass ? glassProps('card', { pane: '' }) : {};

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
      style={[surface, hover && !glass && shadowRaised, style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
    ...shadow,
  },
  // Web: the glass CSS supplies tint, blur, edge and shadow. Native keeps the solid card.
  glass: Platform.OS === 'web' ? { backgroundColor: undefined, borderWidth: 0, boxShadow: undefined } : {},
});
