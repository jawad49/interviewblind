import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../lib/theme';

export type BadgeTone = 'blind' | 'revealed' | 'elite' | 'standard' | 'high' | 'warning' | 'info' | 'success';

const tones: Record<BadgeTone, { bg: string; fg: string; border?: string }> = {
  blind: { bg: colors.blindSoft, fg: colors.textMuted },
  revealed: { bg: colors.revealedSoft, fg: colors.revealedText, border: colors.mist },
  elite: { bg: colors.primary, fg: colors.primarySoft },
  standard: { bg: 'rgba(194, 223, 227, 0.6)', fg: colors.text },
  high: { bg: colors.dangerSoft, fg: colors.dangerText },
  warning: { bg: colors.warningSoft, fg: colors.warningText },
  info: { bg: colors.primarySoft, fg: colors.text },
  success: { bg: colors.successSoft, fg: colors.successText },
};

export function Badge({ label, tone = 'info' }: { label: string; tone?: BadgeTone }) {
  const t = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }, t.border ? { borderWidth: 1, borderColor: t.border } : null]}>
      <Text style={[styles.text, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

/** The job's stage, shown the same way everywhere. */
export function StagePill({ stage, large }: { stage: 'blind' | 'revealed'; large?: boolean }) {
  const blind = stage === 'blind';
  return (
    <View
      style={[styles.stage, large && styles.stageLarge, blind ? styles.stageBlind : styles.stageRevealed]}
      accessibilityLabel={blind ? 'Stage: blind screening' : 'Stage: identities revealed'}
    >
      <View style={[styles.dot, { backgroundColor: blind ? colors.textMuted : colors.text }]} />
      <Text style={[large ? styles.stageTextLarge : styles.stageText, { color: blind ? colors.textMuted : colors.text }]}>
        {blind ? 'Blind' : 'Revealed'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 3 },
  text: { ...type.caption, fontWeight: '600' },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  stageLarge: { paddingHorizontal: spacing.md + 2, paddingVertical: 7 },
  stageBlind: { backgroundColor: colors.blindSoft },
  stageRevealed: { backgroundColor: colors.revealedSoft, borderWidth: 1, borderColor: colors.mist },
  dot: { width: 7, height: 7, borderRadius: 4 },
  stageText: { ...type.caption, fontWeight: '600' },
  stageTextLarge: { ...type.footnote, fontWeight: '600' },
});
