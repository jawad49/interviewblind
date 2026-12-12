import { useEffect, useId, useState, type ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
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
  gentle: { duration: 700, dampingRatio: 1 },
  slide: { duration: 380, dampingRatio: 1 },
} as const;

const canObserve = Platform.OS === 'web' && typeof window !== 'undefined' && 'IntersectionObserver' in window;

/**
 * Fades content up into place when it scrolls into view (on mount on native).
 * Stagger siblings with `index`. Reduced motion gets a short fade only.
 */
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
  const id = useId();
  const [seen, setSeen] = useState(!canObserve);
  const p = useSharedValue(0);

  useEffect(() => {
    if (seen || !canObserve) return;
    const el = document.getElementById(id);
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -6% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [id, seen]);

  useEffect(() => {
    if (!seen) return;
    const delay = Math.min(index, 8) * 60;
    p.set(reduce ? withTiming(1, { duration: 180 }) : withDelay(delay, withSpring(1, springs.gentle)));
  }, [p, index, reduce, seen]);

  // The rise uses `top`, not a transform: a transform stays on the element after the
  // animation, and browsers then stop glass inside it from seeing (and blurring) what's behind.
  const animated = useAnimatedStyle(() => ({
    opacity: p.get(),
    top: reduce ? 0 : (1 - p.get()) * 20,
  }));
  return (
    <Animated.View nativeID={id} style={[style, animated]}>
      {children}
    </Animated.View>
  );
}
