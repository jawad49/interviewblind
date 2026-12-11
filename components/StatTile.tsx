import { StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, shadow, spacing } from '../lib/theme';

export function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: 140,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
    ...shadow,
  },
  value: { fontSize: font.xxl, fontWeight: '700', color: colors.text },
  label: { fontSize: font.sm, color: colors.textMuted },
});
