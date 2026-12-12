import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { colors, radius, shadow, spacing, type } from '../lib/theme';
import { Icon } from './Icon';

/** Width of the red delete action, as in iOS lists. */
const ACTION_WIDTH = 76;

/** iOS-style trailing delete action: a full-height red block with a white trash can. */
function DeleteAction({ onPress, label }: { onPress: () => void; label: string }) {
  const [hover, setHover] = useState(false);
  return (
    <Animated.View entering={SlideInRight.duration(260)} exiting={SlideOutRight.duration(200)} style={styles.actionWrap}>
      <Pressable
        onPress={onPress}
        onHoverIn={() => setHover(true)}
        onHoverOut={() => setHover(false)}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.action, { opacity: pressed ? 0.75 : hover ? 0.9 : 1 }]}
      >
        <Icon name="trash" size={26} color="#FFFFFF" strokeWidth={1.8} />
      </Pressable>
    </Animated.View>
  );
}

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
  /** Shows the red trash action at the row's trailing edge (edit mode). The row itself stops navigating. */
  onDelete?: () => void;
  deleteLabel?: string;
}

export function Row({ children, onPress, accessibilityLabel, first, chevron, right, onDelete, deleteLabel }: RowProps) {
  const [hover, setHover] = useState(false);
  const body = (
    <>
      <View style={styles.main}>{children}</View>
      {right}
      {chevron && !onDelete ? <Text style={styles.chevron}>›</Text> : null}
      {onDelete ? <DeleteAction onPress={onDelete} label={deleteLabel ?? 'Delete'} /> : null}
    </>
  );
  const sep = first ? null : styles.sep;
  if (onDelete) return <View style={[styles.row, sep, styles.rowEditing]}>{body}</View>;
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
  rowEditing: { paddingRight: ACTION_WIDTH + spacing.md },
  actionWrap: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ACTION_WIDTH },
  action: { flex: 1, backgroundColor: colors.destructiveFill, alignItems: 'center', justifyContent: 'center' },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  main: { flex: 1, gap: 3 },
  chevron: { fontSize: 24, lineHeight: 24, color: colors.textFaint, fontWeight: '300' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.md },
  title: { ...type.title2, color: colors.text },
});
