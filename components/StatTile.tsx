import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing, type } from '../lib/theme';
import { paneProps } from '../lib/glass';

export function StatTile({ value, label, hint }: { value: string; label: string; hint?: string }) {
  return (
    <View {...paneProps()} style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg + 2,
    gap: 2,
    ...shadow,
  },
  label: { ...type.footnote, fontWeight: '500', color: colors.textMuted },
  value: { ...type.largeTitle, color: colors.text, fontVariant: ['tabular-nums'] },
  hint: { ...type.caption, color: colors.textFaint },
});
