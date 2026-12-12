import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  withDelay,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { colors, radius, shadow, spacing, type } from '../lib/theme';
import { Icon } from './Icon';
import { paneProps } from '../lib/glass';

/** Width of the red delete action, as in iOS lists. */
const ACTION_WIDTH = 76;
/** Room for the red minus circle that edit mode slides in at the leading edge. */
const MINUS_ROOM = 34;
/** iOS list editing curve: quick start, long soft settle. */
const SLIDE = { duration: 420, easing: Easing.bezier(0.32, 0.72, 0, 1) };

/**
 * Animates 0 → 1 while `on` is true and back to 0 after. `shown` stays true
 * until the slide-out has finished, so the element can animate away.
 */
function useSlide(on: boolean) {
  const reduce = useReducedMotion();
  const value = useSharedValue(on ? 1 : 0);
  const [closing, setClosing] = useState(false);
  const [was, setWas] = useState(on);
  if (was !== on) {
    setWas(on);
    setClosing(!on);
  }
  useEffect(() => {
    value.set(
      withTiming(on ? 1 : 0, reduce ? { duration: 0 } : SLIDE, (done) => {
        if (done && !on) runOnJS(setClosing)(false);
      }),
    );
  }, [on, reduce, value]);
  return { value, shown: on || closing };
}

/** Which row in a list has its delete button showing: one at a time, as in iOS. */
const OpenRow = createContext<{ openId: string | null; setOpenId: (id: string | null) => void } | null>(null);

/** iOS edit-mode badge: a red circle with a white bar that turns upright when its row is open. */
function MinusBadge({ edit, reveal }: { edit: SharedValue<number>; reveal: SharedValue<number> }) {
  const room = useAnimatedStyle(() => ({ width: edit.get() * MINUS_ROOM, opacity: edit.get() }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${reveal.get() * -90}deg` }] }));
  return (
    <Animated.View style={[styles.minusRoom, room]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.minus, turn]}>
        <View style={styles.minusBar} />
      </Animated.View>
    </Animated.View>
  );
}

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

/** Apple-style inset grouped list: one rounded surface, rows split by hairlines. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const value = useMemo(() => ({ openId, setOpenId }), [openId]);
  return (
    <OpenRow.Provider value={value}>
      <View {...paneProps()} style={[styles.group, style]}>
        {children}
      </View>
    </OpenRow.Provider>
  );
}

interface RowProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  first?: boolean;
  chevron?: boolean;
  right?: ReactNode;
  /**
   * Edit mode. Rows show a red minus circle; tapping a row slides in its red
   * trash button (one row at a time), which calls this. Call `animateOut` once
   * the delete is confirmed: the row slides away left and collapses, as in iOS.
   * Return false if the delete then fails, and the row comes back.
   */
  onDelete?: (animateOut: () => Promise<void>) => Promise<boolean> | void;
  deleteLabel?: string;
}

export function Row({ children, onPress, accessibilityLabel, first, chevron, right, onDelete, deleteLabel }: RowProps) {
  const [hover, setHover] = useState(false);
  const id = useId();
  const group = useContext(OpenRow);
  const [ownOpen, setOwnOpen] = useState(false);
  const editing = !!onDelete;
  const open = editing && (group ? group.openId === id : ownOpen);
  const setOpen = (v: boolean) => (group ? group.setOpenId(v ? id : null) : setOwnOpen(v));

  // Leaving edit mode closes this row, so it doesn't reopen next time.
  const groupOpenId = group?.openId;
  const closeGroupRow = group?.setOpenId;
  useEffect(() => {
    if (!editing && groupOpenId === id) closeGroupRow?.(null);
  }, [editing, groupOpenId, id, closeGroupRow]);

  const edit = useSlide(editing);
  const reveal = useSlide(open);
  const room = useAnimatedStyle(() => ({ width: reveal.value.get() * ACTION_WIDTH }));
  const label = deleteLabel ?? 'Delete';

  // iOS delete: the row slides off to the left (away from the red button),
  // then the gap closes as it collapses to nothing.
  const reduce = useReducedMotion();
  const size = useSharedValue({ w: 0, h: 0 });
  // Size at rest, recorded outside the animation so a collapsing row can't overwrite it.
  const rest = useRef({ w: 0, h: 0, leaving: false });
  const leaving = useSharedValue(0);
  const away = useSharedValue(0);
  const shrink = useSharedValue(0);
  const slideAway = useAnimatedStyle(() => ({ transform: [{ translateX: -away.get() * size.get().w }] }));
  const collapse = useAnimatedStyle(() =>
    // At rest, set height and opacity back explicitly: on web an empty style leaves the last inline values in place.
    leaving.get()
      ? { height: size.get().h * (1 - shrink.get()), opacity: 1 - shrink.get() * 0.5 }
      : { height: 'auto', opacity: 1 },
  );

  async function runDelete() {
    if (!onDelete) return;
    let started = false;
    const animateOut = () =>
      new Promise<void>((resolve) => {
        started = true;
        rest.current.leaving = true;
        size.set({ w: rest.current.w, h: rest.current.h });
        leaving.set(1);
        if (reduce) {
          away.set(1);
          shrink.set(1);
          resolve();
          return;
        }
        away.set(withTiming(1, { duration: 300, easing: Easing.bezier(0.4, 0, 1, 1) }));
        shrink.set(
          withDelay(
            200,
            withTiming(1, { duration: 280, easing: Easing.bezier(0.32, 0.72, 0, 1) }, (done) => {
              if (done) runOnJS(resolve)();
            }),
          ),
        );
      });
    const removed = await onDelete(animateOut);
    if (started && removed === false) {
      // The server refused: bring the row back.
      away.set(withTiming(0, SLIDE));
      shrink.set(
        withTiming(0, SLIDE, (done) => {
          if (done) leaving.set(0);
        }),
      );
      rest.current.leaving = false;
      setOpen(false);
    }
  }

  const body = (
    <>
      {edit.shown ? <MinusBadge edit={edit.value} reveal={reveal.value} /> : null}
      <View style={styles.main}>{children}</View>
      {right}
      {chevron && !edit.shown ? <Text style={styles.chevron}>›</Text> : null}
      {reveal.shown ? <Animated.View style={room} /> : null}
    </>
  );
  const press = editing ? () => setOpen(!open) : onPress;
  const content = !press ? (
    <View style={styles.row}>{body}</View>
  ) : (
    <Pressable
      onPress={press}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={editing ? (open ? `Hide ${label} button` : `Show ${label} button`) : accessibilityLabel}
      accessibilityState={editing ? { expanded: open } : undefined}
      style={({ pressed }) => [
        styles.row,
        (hover || pressed) && { backgroundColor: pressed ? colors.blindSoft : colors.rowHover },
      ]}
    >
      {body}
    </Pressable>
  );
  // The delete action sits beside the row's button, not inside it (a button can't contain a button).
  return (
    <Animated.View
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (!rest.current.leaving && height > 0) rest.current = { w: width, h: height, leaving: false };
      }}
      style={[!first && styles.sep, reveal.shown && styles.clip, collapse]}
    >
      <Animated.View style={slideAway}>
        {content}
        {reveal.shown ? <DeleteAction onPress={() => void runDelete()} label={label} open={reveal.value} /> : null}
      </Animated.View>
    </Animated.View>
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
  minusRoom: { overflow: 'hidden', justifyContent: 'center', marginRight: -(spacing.md + 2) / 2 },
  minus: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.destructiveFill, alignItems: 'center', justifyContent: 'center' },
  minusBar: { width: 11, height: 2, borderRadius: 1, backgroundColor: '#FFFFFF' },
  actionWrap: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ACTION_WIDTH },
  action: { flex: 1, backgroundColor: colors.destructiveFill, alignItems: 'center', justifyContent: 'center' },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  main: { flex: 1, gap: 3 },
  chevron: { fontSize: 24, lineHeight: 24, color: colors.textFaint, fontWeight: '300' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.md },
  title: { ...type.title2, color: colors.text },
});
