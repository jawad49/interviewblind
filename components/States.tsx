import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Appear } from '../lib/motion';
import { colors, radius, spacing, type } from '../lib/theme';
import { Button } from './Button';
import { Spinner } from './Spinner';
import { paneProps } from '../lib/glass';

/**
 * Apple-style loading: the iPhone spinner with a quiet caption. It waits a
 * moment before fading in, so fast loads never flash a spinner.
 */
export function Loading({ label = 'Loading…' }: { label?: string }) {
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withDelay(250, withTiming(1, { duration: 250, easing: Easing.out(Easing.quad) })));
  }, [shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <Animated.View style={[styles.center, fade]} accessibilityRole="progressbar" accessibilityLabel={label}>
      <Spinner size={28} />
      <Text style={styles.caption}>{label}</Text>
    </Animated.View>
  );
}

/** A placeholder block that gently pulses, like iOS redacted content. */
export function Skeleton({ width, height = 14, style }: { width: number | `${number}%`; height?: number; style?: object }) {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    pulse.set(withRepeat(withTiming(0.45, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [pulse, reduce]);
  const anim = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  return <Animated.View style={[{ width, height, borderRadius: height / 2, backgroundColor: colors.blindSoft }, anim, style]} />;
}

/** Placeholder rows shaped like a grouped list, shown while a list loads. */
export function SkeletonList({ rows = 3, label = 'Loading…' }: { rows?: number; label?: string }) {
  return (
    <View {...paneProps()} style={styles.skelGroup} accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.skelRow, i > 0 && styles.skelSep]}>
          <View style={{ flex: 1, gap: spacing.sm }}>
            <Skeleton width={i % 2 ? '45%' : '60%'} height={14} />
            <Skeleton width={i % 2 ? '30%' : '38%'} height={10} />
          </View>
          <Skeleton width={64} height={22} />
        </View>
      ))}
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <Appear style={styles.center}>
      <View accessibilityRole="alert" style={styles.inner}>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.muted}>{message}</Text>
        {onRetry ? <Button title="Try again" onPress={onRetry} variant="secondary" style={styles.centered} /> : null}
      </View>
    </Appear>
  );
}

export function EmptyState({ title, message, action }: { title: string; message?: string; action?: ReactNode }) {
  return (
    <Appear style={styles.center}>
      <View style={styles.inner}>
        <Text style={styles.title}>{title}</Text>
        {message ? <Text style={styles.muted}>{message}</Text> : null}
        {action ? <View style={styles.centered}>{action}</View> : null}
      </View>
    </Appear>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl, flexGrow: 1 },
  inner: { alignItems: 'center', gap: spacing.sm, maxWidth: 420 },
  centered: { alignSelf: 'center', marginTop: spacing.sm },
  title: { ...type.title3, color: colors.text, textAlign: 'center' },
  muted: { ...type.subhead, color: colors.textMuted, textAlign: 'center' },
  caption: { ...type.footnote, fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  skelGroup: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  skelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.lg + 2 },
  skelSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
});
