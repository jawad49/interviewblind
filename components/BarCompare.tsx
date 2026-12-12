import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../lib/theme';
import { ProgressBar } from './ProgressBar';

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
      <View style={{ flex: 1 }}>
        <ProgressBar value={pct(value) / 100} color={color} height={10} />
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
            {delta === null ? 'no data' : `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}`}
          </Text>
        </View>
      </View>
      <Bar value={blind} color={colors.steel} name="Blind" />
      <Bar value={revealed} color={colors.primary} name="Revealed" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  label: { ...type.headline, color: colors.text, flex: 1 },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 3 },
  chipText: { ...type.caption, fontWeight: '700', fontVariant: ['tabular-nums'] },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  barName: { width: 64, ...type.footnote, color: colors.textMuted },
  value: { width: 40, textAlign: 'right', ...type.subhead, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
});
