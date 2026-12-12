import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Appear, springs } from '../lib/motion';
import { colors, MIN_TOUCH, radius, shadow, spacing, type } from '../lib/theme';
import type { Rubric } from '../shared/types';

interface Props {
  value: number | null;
  onChange: (score: number) => void;
  rubric: Rubric;
  criterionName: string;
}

const LEVELS = [1, 2, 3, 4, 5] as const;
const PAD = 3;

/** iOS-style segmented control for a 1–5 score; the thumb slides to the choice. */
export function ScoreSelector({ value, onChange, rubric, criterionName }: Props) {
  const reduce = useReducedMotion();
  const [showAll, setShowAll] = useState(false);
  const [width, setWidth] = useState(0);
  const seg = width > 0 ? (width - PAD * 2) / LEVELS.length : 0;
  const x = useSharedValue(0);
  const shown = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    if (!seg) return;
    const target = value ? (value - 1) * seg : 0;
    if (!value) {
      shown.set(withTiming(0, { duration: 150 }));
      return;
    }
    if (shown.get() === 0 || reduce) {
      x.set(target); // appear in place, never slide in from the left
      shown.set(withTiming(1, { duration: 160 }));
    } else {
      x.set(withSpring(target, springs.slide));
    }
  }, [value, seg, x, shown, reduce]);

  const thumb = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ translateX: x.get() }] }));

  return (
    <View style={styles.wrap}>
      <View style={styles.track} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {seg ? <Animated.View style={[styles.thumb, { width: seg }, thumb]} /> : null}
        {LEVELS.map((n) => {
          const selected = value === n;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(n)}
              accessibilityRole="button"
              accessibilityLabel={`${criterionName}: score ${n}`}
              accessibilityState={{ selected }}
              style={styles.seg}
            >
              <Text style={[styles.segText, selected && styles.segTextOn]}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.scale}>
        <Text style={styles.scaleText}>Weak</Text>
        <Text style={styles.scaleText}>Strong</Text>
      </View>

      {value ? (
        <Appear key={value} style={styles.chosen}>
          <Text style={styles.chosenText}>
            <Text style={styles.bold}>{value} · </Text>
            {rubric[String(value) as keyof Rubric]}
          </Text>
        </Appear>
      ) : (
        <Text style={styles.hint}>Choose the score whose description best matches the answer.</Text>
      )}

      <Pressable onPress={() => setShowAll((s) => !s)} accessibilityRole="button" style={styles.toggle}>
        <Text style={styles.link}>{showAll ? 'Hide rubric' : 'Show full rubric'}</Text>
      </Pressable>
      {showAll ? (
        <Appear style={styles.rubric}>
          {LEVELS.map((n) => (
            <View key={n} style={styles.level}>
              <Text style={[styles.levelNum, value === n && { color: colors.text }]}>{n}</Text>
              <Text style={[styles.levelText, value === n && { color: colors.text }]}>{rubric[String(n) as keyof Rubric]}</Text>
            </View>
          ))}
        </Appear>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  track: {
    flexDirection: 'row',
    backgroundColor: colors.blindSoft,
    borderRadius: radius.sm + 4,
    padding: PAD,
    height: MIN_TOUCH + PAD * 2 + 2,
  },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: radius.sm + 1,
    backgroundColor: colors.primary,
    ...shadow,
  },
  seg: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  segText: { ...type.headline, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  segTextOn: { color: colors.primaryText },
  scale: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.xs },
  scaleText: { ...type.caption, fontWeight: '400', color: colors.textFaint },
  chosen: { backgroundColor: colors.primarySoft, borderRadius: radius.sm + 2, padding: spacing.md, borderWidth: 1, borderColor: colors.mist },
  chosenText: { ...type.subhead, color: colors.text },
  hint: { ...type.subhead, color: colors.textMuted },
  bold: { fontWeight: '700' },
  toggle: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { ...type.subhead, color: colors.text, fontWeight: '600', textDecorationLine: 'underline' },
  rubric: { gap: spacing.sm, paddingLeft: spacing.xs },
  level: { flexDirection: 'row', gap: spacing.md },
  levelNum: { ...type.subhead, width: 14, fontWeight: '700', color: colors.textFaint },
  levelText: { ...type.subhead, flex: 1, color: colors.textMuted },
});
