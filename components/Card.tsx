import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { springs } from '../lib/motion';
import { colors, radius, shadow, shadowRaised, spacing } from '../lib/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Props {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}

/** Rounded surface. With onPress it becomes a tappable card that presses in. */
export function Card({ children, style, onPress, accessibilityLabel }: Props) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const hoverIn = () => {
    setHover(true);
    if (!reduce) scale.set(withSpring(1.02, springs.snappy));
  };
  const hoverOut = () => {
    setHover(false);
    scale.set(withSpring(1, springs.snappy));
  };

  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => !reduce && scale.set(withSpring(0.98, springs.press))}
      onPressOut={() => scale.set(withSpring(hover ? 1.02 : 1, springs.press))}
      onHoverIn={hoverIn}
      onHoverOut={hoverOut}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.card, hover && shadowRaised, style, animated]}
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
});
