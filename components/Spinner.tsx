import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../lib/theme';

const SPOKES = 12;

/**
 * The iPhone activity indicator: twelve rounded spokes that fade round the
 * circle, stepping one spoke at a time (one turn a second). Built from views,
 * so the colour follows the light/dark theme.
 */
export function Spinner({ size = 20, color = colors.textMuted }: { size?: number; color?: string }) {
  const turn = useSharedValue(0);

  useEffect(() => {
    turn.set(withRepeat(withTiming(1, { duration: 1000, easing: Easing.steps(SPOKES, false) }), -1, false));
    return () => cancelAnimation(turn);
  }, [turn]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 360}deg` }] }));

  const w = Math.max(2, Math.round(size * 0.09));
  const h = Math.round(size * 0.27);
  return (
    <Animated.View style={[{ width: size, height: size }, spin]} accessibilityElementsHidden importantForAccessibility="no">
      {Array.from({ length: SPOKES }, (_, i) => (
        <View key={i} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${i * (360 / SPOKES)}deg` }] }]}>
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: (size - w) / 2,
              width: w,
              height: h,
              borderRadius: w / 2,
              backgroundColor: color,
              // Brightest spoke leads clockwise; the trail fades behind it.
              opacity: 0.18 + 0.82 * ((i + 1) / SPOKES),
            }}
          />
        </View>
      ))}
    </Animated.View>
  );
}
