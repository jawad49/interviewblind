import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, MIN_TOUCH, radius, spacing } from '../lib/theme';
import type { Rubric } from '../shared/types';

interface Props {
  value: number | null;
  onChange: (score: number) => void;
  rubric: Rubric;
  criterionName: string;
}

const LEVELS = [1, 2, 3, 4, 5] as const;

export function ScoreSelector({ value, onChange, rubric, criterionName }: Props) {
  const [showAll, setShowAll] = useState(false);
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {LEVELS.map((n) => {
          const selected = value === n;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(n)}
              accessibilityRole="button"
              accessibilityLabel={`${criterionName}: score ${n}`}
              accessibilityState={{ selected }}
              style={[styles.pill, selected && styles.pillOn]}
            >
              <Text style={[styles.pillText, selected && { color: colors.primaryText }]}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
      {value ? (
        <Text style={styles.selected}>
          <Text style={styles.bold}>{value} — </Text>
          {rubric[String(value) as keyof Rubric]}
        </Text>
      ) : (
        <Text style={styles.hint}>Pick a score from 1 to 5 using the rubric.</Text>
      )}
      <Pressable onPress={() => setShowAll((s) => !s)} accessibilityRole="button" style={styles.toggle}>
        <Text style={styles.link}>{showAll ? 'Hide full rubric' : 'Show full rubric'}</Text>
      </Pressable>
      {showAll
        ? LEVELS.map((n) => (
            <Text key={n} style={styles.level}>
              <Text style={styles.bold}>{n} — </Text>
              {rubric[String(n) as keyof Rubric]}
            </Text>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  pill: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontSize: font.md, fontWeight: '700', color: colors.text },
  selected: { fontSize: font.sm, color: colors.text },
  hint: { fontSize: font.sm, color: colors.textMuted },
  bold: { fontWeight: '700' },
  toggle: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { fontSize: font.sm, color: colors.primary, fontWeight: '600' },
  level: { fontSize: font.sm, color: colors.textMuted },
});
