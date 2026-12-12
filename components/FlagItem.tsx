import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../lib/theme';
import type { Severity } from '../shared/types';
import { paneProps } from '../lib/glass';

const tone: Record<Severity, { dot: string; label: string; fg: string; bg: string }> = {
  high: { dot: colors.danger, label: 'High', fg: colors.dangerText, bg: colors.dangerSoft },
  warning: { dot: colors.warning, label: 'Warning', fg: colors.warningText, bg: colors.warningSoft },
  info: { dot: colors.textFaint, label: 'Info', fg: colors.textMuted, bg: colors.blindSoft },
};

export function FlagItem({ severity, message }: { severity: Severity; message: string }) {
  const t = tone[severity];
  return (
    <View {...paneProps()} style={styles.item} accessible accessibilityLabel={`${t.label}: ${message}`}>
      <View style={[styles.tag, { backgroundColor: t.bg }]}>
        <View style={[styles.dot, { backgroundColor: t.dot }]} />
        <Text style={[styles.tagText, { color: t.fg }]}>{t.label}</Text>
      </View>
      <Text style={styles.msg}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  tagText: { ...type.caption, fontWeight: '700' },
  msg: { ...type.subhead, color: colors.text },
});
