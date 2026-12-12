import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/**
 * Springs in Apple's terms: dampingRatio (1 = no overshoot) and a perceptual
 * duration ("response"). Critically damped by default; a little bounce only
 * where motion follows momentum.
 */
export const springs = {
  press: { duration: 220, dampingRatio: 1 },
  snappy: { duration: 350, dampingRatio: 1 },
  gentle: { duration: 600, dampingRatio: 1 },
  slide: { duration: 380, dampingRatio: 1 },
} as const;

/** Fades content up into place on mount. Stagger with `index`. */
export function Appear({
  children,
  index = 0,
  style,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    const delay = Math.min(index, 8) * 50;
    p.set(reduce ? withTiming(1, { duration: 180 }) : withDelay(delay, withSpring(1, springs.gentle)));
  }, [p, index, reduce]);
  const animated = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: reduce ? 0 : (1 - p.get()) * 12 }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
