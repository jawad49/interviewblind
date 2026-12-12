import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { springs } from '../lib/motion';
import { colors, radius } from '../lib/theme';

/** Thin progress track whose fill springs to `value` (0–1). */
export function ProgressBar({ value, color = colors.primary, height = 8 }: { value: number; color?: string; height?: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withSpring(Math.max(0, Math.min(1, value)), springs.gentle));
  }, [v, value]);
  const fill = useAnimatedStyle(() => ({ width: `${v.get() * 100}%` }));
  return (
    <View
      style={[styles.track, { height }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.blindSoft, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
