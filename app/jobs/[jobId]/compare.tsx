import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { ErrorView, Loading } from '../../../components/States';
import { useCandidates, useEvaluations, useJob } from '../../../lib/queries';
import { colors, MIN_TOUCH, radius, spacing, type } from '../../../lib/theme';
import type { Candidate, Evaluation, Phase } from '../../../shared/types';

const DEVIATION = 0.75;
const f2 = (n: number | null) => (n === null ? '–' : n.toFixed(2));

function weighted(e: Evaluation, weights: Record<string, number>): number | null {
  let num = 0;
  let den = 0;
  for (const s of e.scores) {
    const w = weights[s.criterionId];
    if (w === undefined) continue;
    num += s.score * w;
    den += w;
  }
  return den === 0 ? null : num / den;
}
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const label = (c: Candidate) => (c.revealed ? `${c.anonCode} · ${c.fullName}` : c.anonCode);

export default function Compare() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const job = useJob(jobId);
  const cands = useCandidates(jobId);
  const stage = job.data?.job.stage;
  const [picked, setPicked] = useState<Phase | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const phase: Phase = picked ?? stage ?? 'blind';
  const evals = useEvaluations(stage ? jobId : undefined, { phase });

  if (job.isLoading || cands.isLoading) return <Loading label="Loading…" />;
  if (job.isError) return <ErrorView error={job.error} onRetry={() => job.refetch()} />;
  if (cands.isError) return <ErrorView error={cands.error} onRetry={() => cands.refetch()} />;
  if (!job.data || !cands.data || !stage) return <Loading label="Loading…" />;

  const { interviewers, criteria } = job.data;
  const candidates = cands.data.candidates;
  const weights = Object.fromEntries(criteria.map((c) => [c.id, c.weight]));
  const list = evals.data ?? [];
  const cell = (cId: string, iId: string) => {
    const e = list.find((x) => x.candidateId === cId && x.interviewerId === iId);
    return e ? weighted(e, weights) : null;
  };
  const sel = candidates.find((c) => c.id === selected) ?? null;
  const selEvals = sel ? list.filter((e) => e.candidateId === sel.id) : [];

  return (
    <Screen back={{ label: 'Back to job', href: `/jobs/${jobId}` }} title="Compare scores" subtitle="Facilitator view: interviewers should finish scoring before looking.">
      <Stack.Screen options={{ title: 'Compare scores' }} />
      <View style={styles.toggle}>
        {(['blind', 'revealed'] as const).map((p) => {
          const disabled = p === 'revealed' && stage === 'blind';
          const on = phase === p;
          return (
            <Pressable
              key={p}
              disabled={disabled}
              onPress={() => setPicked(p)}
              accessibilityRole="button"
              accessibilityLabel={`Show ${p} scores`}
              accessibilityState={{ selected: on, disabled }}
              style={[styles.seg, on && styles.segOn, disabled && { opacity: 0.4 }]}
            >
              <Text style={[styles.segText, on && { color: colors.primaryText }]}>{p === 'blind' ? 'Blind' : 'Revealed'}</Text>
            </Pressable>
          );
        })}
      </View>

      {evals.isLoading ? (
        <Loading label="Loading scores…" />
      ) : evals.isError ? (
        <ErrorView error={evals.error} onRetry={() => evals.refetch()} />
      ) : (
        <>
          <Text style={styles.note}>
            Weighted score per interviewer (1–5). Amber cells differ from the candidate’s average by {DEVIATION} or more. Tap a row for the breakdown.
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View>
              <View style={styles.row}>
                <Text style={[styles.cellHead, styles.first]}>Candidate</Text>
                {interviewers.map((i) => (
                  <Text key={i.id} style={styles.cellHead}>
                    {i.name}
                  </Text>
                ))}
                <Text style={styles.cellHead}>Average</Text>
              </View>
              {candidates.map((c) => {
                const vals = interviewers.map((i) => cell(c.id, i.id));
                const present = vals.filter((v): v is number => v !== null);
                const mean = avg(present);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelected(c.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Show breakdown for ${label(c)}`}
                    style={[styles.row, selected === c.id && { backgroundColor: colors.primarySoft }]}
                  >
                    <Text style={[styles.cell, styles.first, styles.bold]}>{label(c)}</Text>
                    {vals.map((v, idx) => {
                      const off = v !== null && mean !== null && present.length >= 2 && Math.abs(v - mean) >= DEVIATION - 1e-9;
                      return (
                        <Text key={interviewers[idx]!.id} style={[styles.cell, off && styles.amber]}>
                          {f2(v)}
                        </Text>
                      );
                    })}
                    <Text style={[styles.cell, styles.bold]}>{f2(mean)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          {list.length === 0 ? <Text style={styles.note}>No {phase} scores yet.</Text> : null}

          {sel ? (
            <Card>
              <Text style={styles.h2}>Breakdown: {label(sel)}</Text>
              {selEvals.length === 0 ? (
                <Text style={styles.note}>No {phase} scores for this candidate yet.</Text>
              ) : (
                <ScrollView horizontal>
                  <View>
                    <View style={styles.row}>
                      <Text style={[styles.cellHead, styles.first]}>Criterion</Text>
                      {selEvals.map((e) => (
                        <Text key={e.id} style={styles.cellHead}>
                          {e.interviewerName}
                        </Text>
                      ))}
                    </View>
                    {criteria.map((cr) => {
                      const scores = selEvals.map((e) => e.scores.find((s) => s.criterionId === cr.id)?.score ?? null);
                      const nums = scores.filter((s): s is number => s !== null);
                      const wide = nums.length >= 2 && Math.max(...nums) - Math.min(...nums) >= 2;
                      return (
                        <View key={cr.id} style={styles.row}>
                          <Text style={[styles.cell, styles.first]}>
                            {cr.name} ({cr.weight}%)
                          </Text>
                          {scores.map((s, i) => (
                            <Text key={selEvals[i]!.id} style={[styles.cell, wide && styles.amber]}>
                              {s ?? '–'}
                            </Text>
                          ))}
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
              )}
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const W = 110;
const styles = StyleSheet.create({
  h2: { ...type.title3, color: colors.text },
  note: { ...type.subhead, color: colors.textMuted },
  toggle: { flexDirection: 'row', gap: spacing.sm },
  seg: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  segOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  segText: { ...type.footnote, fontWeight: '600', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: 1, borderBottomColor: colors.border },
  first: { width: 190 },
  cellHead: { width: W, padding: spacing.sm, ...type.footnote, fontWeight: '600', color: colors.textMuted },
  cell: { width: W, padding: spacing.sm, ...type.callout, color: colors.text },
  bold: { fontWeight: '700' },
  amber: { backgroundColor: colors.warningSoft, color: colors.warningText, fontWeight: '700' },
});
