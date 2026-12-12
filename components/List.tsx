import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, spacing, type } from '../lib/theme';

/** Apple-style inset grouped list: one rounded surface, rows split by hairlines. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.group, style]}>{children}</View>;
}

interface RowProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  first?: boolean;
  chevron?: boolean;
  right?: ReactNode;
}

export function Row({ children, onPress, accessibilityLabel, first, chevron, right }: RowProps) {
  const [hover, setHover] = useState(false);
  const body = (
    <>
      <View style={styles.main}>{children}</View>
      {right}
      {chevron ? <Text style={styles.chevron}>›</Text> : null}
    </>
  );
  const sep = first ? null : styles.sep;
  if (!onPress) return <View style={[styles.row, sep]}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, sep, (hover || pressed) && { backgroundColor: pressed ? colors.blindSoft : colors.rowHover }]}
    >
      {body}
    </Pressable>
  );
}

/** Section heading above a group, with an optional trailing action. */
export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadow,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + 2,
    paddingHorizontal: spacing.lg + 2,
    paddingVertical: spacing.md + 2,
    minHeight: 64,
  },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  main: { flex: 1, gap: 3 },
  chevron: { fontSize: 24, lineHeight: 24, color: colors.textFaint, fontWeight: '300' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.md },
  title: { ...type.title2, color: colors.text },
});
