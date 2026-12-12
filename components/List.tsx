import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { colors, radius, shadow, spacing, type } from '../lib/theme';
import { Icon } from './Icon';

/** Width of the red delete action, as in iOS lists. */
const ACTION_WIDTH = 76;
/** iOS list editing curve: quick start, long soft settle. */
const SLIDE = { duration: 420, easing: Easing.bezier(0.32, 0.72, 0, 1) };

/** iOS-style trailing delete action: a full-height red block with a white trash can. */
function DeleteAction({ onPress, label, open }: { onPress: () => void; label: string; open: SharedValue<number> }) {
  const [hover, setHover] = useState(false);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - open.get()) * ACTION_WIDTH }] }));
  return (
    <Animated.View style={[styles.actionWrap, slide]}>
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

/**
 * Slides the delete action in when `onDelete` is set and back out when it is
 * cleared. The action stays mounted until it has slid away.
 */
function useDeleteSlide(onDelete?: () => void) {
  const reduce = useReducedMotion();
  const editing = !!onDelete;
  const open = useSharedValue(editing ? 1 : 0);
  // While sliding back out, the action stays on screen (but does nothing).
  const [closing, setClosing] = useState(false);
  const [wasEditing, setWasEditing] = useState(editing);
  if (wasEditing !== editing) {
    setWasEditing(editing);
    setClosing(!editing);
  }

  useEffect(() => {
    const timing = reduce ? { duration: 0 } : SLIDE;
    open.set(
      withTiming(editing ? 1 : 0, timing, (done) => {
        if (done && !editing) runOnJS(setClosing)(false);
      }),
    );
  }, [editing, reduce, open]);

  // The row content makes room as the action arrives.
  const room = useAnimatedStyle(() => ({ width: open.get() * ACTION_WIDTH }));
  return { open, shown: editing || closing, room, fire: onDelete ?? (() => undefined) };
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
  const del = useDeleteSlide(onDelete);
  const editing = !!onDelete;
  const body = (
    <>
      <View style={styles.main}>{children}</View>
      {right}
      {chevron && !del.shown ? <Text style={styles.chevron}>›</Text> : null}
      {del.shown ? <Animated.View style={del.room} /> : null}
    </>
  );
  const content = !onPress ? (
    <View style={styles.row}>{body}</View>
  ) : (
    <Pressable
      onPress={onPress}
      disabled={editing}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.row,
        !editing && (hover || pressed) && { backgroundColor: pressed ? colors.blindSoft : colors.rowHover },
      ]}
    >
      {body}
    </Pressable>
  );
  // The delete action sits beside the row's button, not inside it (a button can't contain a button).
  return (
    <View style={[!first && styles.sep, del.shown && styles.clip]}>
      {content}
      {del.shown ? <DeleteAction onPress={del.fire} label={deleteLabel ?? 'Delete'} open={del.open} /> : null}
    </View>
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
  clip: { overflow: 'hidden' },
  actionWrap: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ACTION_WIDTH },
  action: { flex: 1, backgroundColor: colors.destructiveFill, alignItems: 'center', justifyContent: 'center' },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  main: { flex: 1, gap: 3 },
  chevron: { fontSize: 24, lineHeight: 24, color: colors.textFaint, fontWeight: '300' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.md },
  title: { ...type.title2, color: colors.text },
});
