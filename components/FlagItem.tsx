import { StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, spacing } from '../lib/theme';
import type { Severity } from '../shared/types';

const tone: Record<Severity, { border: string; bg: string; label: string; fg: string }> = {
  high: { border: colors.danger, bg: colors.dangerSoft, label: 'HIGH', fg: colors.dangerText },
  warning: { border: colors.revealed, bg: colors.warningSoft, label: 'WARNING', fg: colors.warningText },
  info: { border: colors.primary, bg: colors.primarySoft, label: 'INFO', fg: colors.primary },
};

export function FlagItem({ severity, message }: { severity: Severity; message: string }) {
  const t = tone[severity];
  return (
    <View style={[styles.item, { borderLeftColor: t.border, backgroundColor: t.bg }]} accessible>
      <Text style={[styles.tag, { color: t.fg }]}>{t.label}</Text>
      <Text style={styles.msg}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { borderLeftWidth: 4, borderRadius: radius.sm, padding: spacing.md, gap: 2 },
  tag: { fontSize: font.xs, fontWeight: '800' },
  msg: { fontSize: font.sm, color: colors.text },
});
