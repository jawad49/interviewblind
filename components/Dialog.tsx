import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { registerDialogHost, type DialogRequest } from '../lib/confirm';
import { dataProps } from '../lib/glass';
import { colors, radius, spacing, type } from '../lib/theme';
import { Button } from './Button';
import { GlassView } from './GlassView';

/**
 * iOS-style alert on thick glass over a dimmed, blurred backdrop. Replaces
 * the browser's confirm/alert boxes on web. Esc cancels, Enter confirms.
 */
export function DialogHost() {
  const [queue, setQueue] = useState<DialogRequest[]>([]);

  useEffect(() => registerDialogHost((req) => setQueue((q) => [...q, req])), []);

  const current = queue[0];
  const close = useCallback(
    (ok: boolean) => {
      if (!current) return;
      current.resolve(ok);
      setQueue((q) => q.slice(1));
    },
    [current],
  );

  useEffect(() => {
    if (!current || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
      if (e.key === 'Enter') close(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, close]);

  if (!current) return null;
  return <Alert key={queue.length + current.title} req={current} onClose={close} />;
}

function Alert({ req, onClose }: { req: DialogRequest; onClose: (ok: boolean) => void }) {
  const reduce = useReducedMotion();
  const pop = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    // iOS alerts pop in from slightly larger and settle without bouncing.
    pop.set(withSpring(1, { duration: 380, dampingRatio: 1 }));
  }, [pop]);
  const popStyle = useAnimatedStyle(() => ({
    opacity: pop.get(),
    transform: [{ scale: 1.08 - 0.08 * pop.get() }],
  }));

  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} style={styles.layer}>
      <View {...dataProps({ dim: '' })} style={StyleSheet.absoluteFill} />
      <Animated.View style={popStyle}>
        <GlassView
          variant="thick"
          style={styles.alert}
          {...({ role: 'alertdialog', 'aria-modal': true, 'aria-label': req.title } as object)}
        >
          <View style={styles.body}>
            <Text style={styles.title}>{req.title}</Text>
            {req.message ? <Text style={styles.message}>{req.message}</Text> : null}
          </View>
          <View style={styles.actions}>
            {req.cancelText ? (
              <Button title={req.cancelText} variant="secondary" onPress={() => onClose(false)} style={styles.action} />
            ) : null}
            <Button
              title={req.okText}
              variant={req.destructive ? 'danger' : 'primary'}
              onPress={() => onClose(true)}
              style={styles.action}
            />
          </View>
        </GlassView>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 50, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  alert: { width: 320, maxWidth: '100%', borderRadius: radius.xl, padding: spacing.xl, gap: spacing.xl },
  body: { gap: spacing.sm, zIndex: 1 },
  title: { ...type.headline, color: colors.text, textAlign: 'center' },
  message: { ...type.subhead, color: colors.textMuted, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm + 2, zIndex: 1 },
  action: { flex: 1, alignSelf: 'stretch', paddingHorizontal: spacing.md },
});
