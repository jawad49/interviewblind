import { StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, spacing } from '../lib/theme';

interface Props {
  label: string;
  blind: number | null;
  revealed: number | null;
  delta: number | null;
}

/** Position on a 1-5 scale as a percentage of the bar. */
export const pct = (v: number | null) => (v === null ? 0 : Math.max(0, Math.min(100, ((v - 1) / 4) * 100)));

function Bar({ value, color, name }: { value: number | null; color: string; name: string }) {
  return (
    <View style={styles.barRow}>
      <Text style={styles.barName}>{name}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct(value)}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.value}>{value === null ? '–' : value.toFixed(2)}</Text>
    </View>
  );
}

export function BarCompare({ label, blind, revealed, delta }: Props) {
  const tone =
    delta === null || Math.abs(delta) < 0.1
      ? { bg: colors.blindSoft, fg: colors.textMuted }
      : delta > 0
        ? { bg: colors.successSoft, fg: colors.successText }
        : { bg: colors.dangerSoft, fg: colors.dangerText };
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`${label}: blind ${blind?.toFixed(2) ?? 'none'}, revealed ${revealed?.toFixed(2) ?? 'none'}`}
    >
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <View style={[styles.chip, { backgroundColor: tone.bg }]}>
          <Text style={[styles.chipText, { color: tone.fg }]}>
            {delta === null ? 'no change data' : `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}`}
          </Text>
        </View>
      </View>
      <Bar value={blind} color={colors.blind} name="Blind" />
      <Bar value={revealed} color={colors.revealed} name="Revealed" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: font.md, fontWeight: '600', color: colors.text },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 2 },
  chipText: { fontSize: font.xs, fontWeight: '700' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barName: { width: 64, fontSize: font.xs, color: colors.textMuted },
  track: { flex: 1, height: 12, backgroundColor: colors.blindSoft, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  value: { width: 40, textAlign: 'right', fontSize: font.sm, color: colors.text },
});
