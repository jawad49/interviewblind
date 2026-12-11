import { StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, spacing } from '../lib/theme';

export type BadgeTone = 'blind' | 'revealed' | 'elite' | 'standard' | 'high' | 'warning' | 'info' | 'success';

const tones: Record<BadgeTone, { bg: string; fg: string }> = {
  blind: { bg: colors.blindSoft, fg: colors.textMuted },
  revealed: { bg: colors.revealedSoft, fg: colors.revealedText },
  elite: { bg: colors.revealedSoft, fg: colors.revealedText },
  standard: { bg: colors.blindSoft, fg: colors.textMuted },
  high: { bg: colors.dangerSoft, fg: colors.dangerText },
  warning: { bg: colors.warningSoft, fg: colors.warningText },
  info: { bg: colors.primarySoft, fg: colors.primary },
  success: { bg: colors.successSoft, fg: colors.successText },
};

export function Badge({ label, tone = 'info' }: { label: string; tone?: BadgeTone }) {
  const t = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  text: { fontSize: font.xs, fontWeight: '700' },
});
