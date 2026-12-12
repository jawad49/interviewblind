import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Appear } from '../lib/motion';
import { colors, spacing, type } from '../lib/theme';
import { Button } from './Button';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.textMuted} />
      <Text style={styles.muted}>{label}</Text>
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
});
