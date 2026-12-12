import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { BarCompare } from '../../../components/BarCompare';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { FlagItem } from '../../../components/FlagItem';
import { Screen } from '../../../components/Screen';
import { StatTile } from '../../../components/StatTile';
import { ErrorView, Loading } from '../../../components/States';
import { notify } from '../../../lib/confirm';
import { useReport } from '../../../lib/queries';
import { colors, radius, spacing, type } from '../../../lib/theme';
import type { Report } from '../../../shared/types';

const f2 = (n: number | null) => (n === null ? '–' : n.toFixed(2));
const signed = (n: number | null) => (n === null ? '–' : `${n > 0 ? '+' : ''}${n.toFixed(2)}`);

function RankChange({ change }: { change: number | null }) {
  if (change === null) return <Text style={[styles.arrow, { color: colors.textMuted }]}>–</Text>;
  if (change === 0) return <Text style={[styles.arrow, { color: colors.textMuted }]} accessibilityLabel="No change">=</Text>;
  const up = change > 0;
  return (
    <Text
      style={[styles.arrow, { color: up ? colors.successText : colors.dangerText }]}
      accessibilityLabel={`${up ? 'Up' : 'Down'} ${Math.abs(change)}`}
    >
      {up ? '↑' : '↓'}
      {Math.abs(change)}
    </Text>
  );
}

function summaryText(r: Report): string {
  const lines = [
    `Bias-awareness report: ${r.job.title}`,
    `Blind ranking: ${r.summary.blindRanking.join(', ') || 'n/a'}`,
  ];
  if (r.job.stage === 'revealed') {
    lines.push(`Revealed ranking: ${r.summary.revealedRanking.join(', ') || 'n/a'}`);
    lines.push(`Ranking changed: ${r.summary.rankingChanged ? 'Yes' : 'No'}`);
    lines.push(`Average score shift: ${f2(r.summary.avgAbsDelta)}`);
  }
  lines.push(`Consistency index: ${r.summary.consistencyIndex ?? 'n/a'}`);
  lines.push('', 'Flags:');
  if (r.flags.length === 0) lines.push('- none');
  for (const f of r.flags) lines.push(`- [${f.severity.toUpperCase()}] ${f.message.replace(/\*\*/g, '')}`);
  lines.push('', r.summary.disclaimer);
  return lines.join('\n');
}

export default function ReportScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const q = useReport(jobId);

  if (q.isLoading) return <Loading label="Building report…" />;
  if (q.isError) return <ErrorView error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading label="Building report…" />;

  const r = q.data;
  const revealed = r.job.stage === 'revealed';
  const code = (c: Report['candidates'][number]) => (c.identity ? `${c.anonCode} · ${c.identity.fullName}` : c.anonCode);
  const byCode = new Map(r.candidates.map((c) => [c.anonCode, c]));
  const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
  const mover = revealed
    ? [...r.candidates].filter((c) => (c.rankChange ?? 0) !== 0).sort((a, b) => Math.abs(b.rankChange ?? 0) - Math.abs(a.rankChange ?? 0))[0]
    : undefined;
  const headline =
    !revealed
      ? null
      : mover && mover.blind.rank && mover.revealed.rank
        ? `${mover.identity?.fullName ?? mover.anonCode} moved from ${ordinal(mover.blind.rank)} to ${ordinal(mover.revealed.rank)} once the panel knew who the candidates were.`
        : 'The ranking did not change after identities were revealed.';
  const canCopy = Platform.OS === 'web' && typeof navigator !== 'undefined' && !!navigator.clipboard;

  async function copy() {
    try {
      await navigator.clipboard.writeText(summaryText(r));
      notify('Copied', 'The summary is on your clipboard.');
    } catch {
      notify('Could not copy', 'Your browser blocked clipboard access.');
    }
  }

  return (
    <Screen back={{ label: 'Back to job', href: `/jobs/${jobId}` }} title="Bias-awareness report" subtitle={r.job.title}>
      <Stack.Screen options={{ title: 'Bias report' }} />
      {!revealed ? (
        <Card style={styles.banner}>
          <Text style={styles.bannerText}>Reveal identities to see how scores change.</Text>
          <Button title="Back to job" variant="secondary" onPress={() => router.push(`/jobs/${jobId}`)} />
        </Card>
      ) : null}

      <View style={styles.tiles}>
        <StatTile value={r.summary.consistencyIndex === null ? '–' : String(Math.round(r.summary.consistencyIndex))} label="Consistency index" />
        {revealed ? (
          <>
            <StatTile value={r.summary.rankingChanged ? 'Yes' : 'No'} label="Ranking changed" />
            <StatTile value={f2(r.summary.avgAbsDelta)} label="Avg score shift" />
          </>
        ) : null}
        <StatTile value={String(r.flags.length)} label="Flags" />
      </View>
      {headline ? (
        <Card style={styles.finding}>
          <Text style={styles.findingLabel}>Key finding</Text>
          <Text style={styles.findingText}>{headline}</Text>
        </Card>
      ) : null}

      {revealed ? (
        <>
          <Text style={styles.h2} accessibilityRole="header">
            Ranking: before and after
          </Text>
          <Card>
            <View style={styles.rankHead}>
              <Text style={[styles.th, { flex: 1 }]}>Blind</Text>
              <Text style={[styles.th, { width: 64, textAlign: 'center' }]}>Change</Text>
              <Text style={[styles.th, { flex: 1 }]}>Revealed</Text>
            </View>
            {r.summary.blindRanking.map((bCode, i) => {
              const cand = byCode.get(bCode);
              if (!cand) return null;
              const rPos = r.summary.revealedRanking.indexOf(bCode) + 1;
              return (
                <View key={bCode} style={styles.rankRow}>
                  <Text style={[styles.td, { flex: 1 }]}>
                    {i + 1}. {code(cand)}
                  </Text>
                  <View style={{ width: 64, alignItems: 'center' }}>
                    <RankChange change={cand.rankChange} />
                  </View>
                  <Text style={[styles.td, { flex: 1 }]}>
                    {rPos > 0 ? `${rPos}. ${code(cand)}` : '–'}
                  </Text>
                </View>
              );
            })}
            <Text style={styles.muted}>Each row is one candidate, listed by blind rank. ↑ means they moved up after the reveal, ↓ down, = no change.</Text>
          </Card>

          <Text style={styles.h2} accessibilityRole="header">
            Blind vs revealed score
          </Text>
          {r.candidates.map((c) => (
            <Card key={c.id}>
              <BarCompare label={code(c)} blind={c.blind.avg} revealed={c.revealed.avg} delta={c.delta} />
            </Card>
          ))}
        </>
      ) : null}

      <Text style={styles.h2} accessibilityRole="header">
        Interviewer consistency
      </Text>
      <Card>
        <View style={styles.rankHead}>
          <Text style={[styles.th, { flex: 1.4 }]}>Interviewer</Text>
          <Text style={[styles.th, styles.num]}>Blind mean</Text>
          <Text style={[styles.th, styles.num]}>Leniency</Text>
          {revealed ? <Text style={[styles.th, styles.num]}>Avg shift</Text> : null}
        </View>
        {r.interviewers.map((i) => (
          <View key={i.id} style={styles.rankRow}>
            <Text style={[styles.td, { flex: 1.4 }]}>{i.name}</Text>
            <Text style={[styles.td, styles.num]}>{f2(i.blindMean)}</Text>
            <Text style={[styles.td, styles.num]}>{signed(i.leniency)}</Text>
            {revealed ? <Text style={[styles.td, styles.num]}>{signed(i.avgShift)}</Text> : null}
          </View>
        ))}
      </Card>

      <Text style={styles.h2} accessibilityRole="header">
        Disagreements
      </Text>
      {r.disagreements.length === 0 ? (
        <Text style={styles.muted}>No disagreement of 2 points or more.</Text>
      ) : (
        r.disagreements.map((d) => (
          <Card key={`${d.candidateId}-${d.criterionId}-${d.phase}`}>
            <Text style={styles.td}>
              {d.anonCode} · {d.criterionName} ({d.phase})
            </Text>
            <Text style={styles.muted}>
              {d.scores.map((s) => `${s.interviewerName}: ${s.score}`).join(', ')} · range {d.range}
            </Text>
          </Card>
        ))
      )}

      {revealed && r.groupShifts ? (
        <>
          <Text style={styles.h2} accessibilityRole="header">
            Group shifts
          </Text>
          <Card>
            <Text style={styles.h3}>By gender (gap {f2(r.groupShifts.genderGap)})</Text>
            {r.groupShifts.byGender.map((g) => (
              <ShiftBar key={g.group} name={`${g.group} (n=${g.n})`} value={g.avgDelta} />
            ))}
            <Text style={[styles.h3, { marginTop: spacing.md }]}>By university tier (gap {f2(r.groupShifts.tierGap)})</Text>
            {r.groupShifts.byUniversityTier.map((g) => (
              <ShiftBar key={g.group} name={`${g.group} (n=${g.n})`} value={g.avgDelta} />
            ))}
          </Card>
        </>
      ) : null}

      <Text style={styles.h2} accessibilityRole="header">
        Flags
      </Text>
      {r.flags.length === 0 ? <Text style={styles.muted}>No flags.</Text> : r.flags.map((f, i) => <FlagItem key={i} severity={f.severity} message={f.message.replace(/\*\*/g, '')} />)}

      {canCopy ? <Button title="Copy summary" variant="secondary" onPress={copy} /> : null}
      <Text style={styles.disclaimer}>{r.summary.disclaimer}</Text>
    </Screen>
  );
}

function ShiftBar({ name, value }: { name: string; value: number }) {
  const width = Math.min(100, (Math.abs(value) / 1.5) * 100);
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.td}>
        {name}: {signed(value)}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${width}%`, backgroundColor: value >= 0 ? colors.success : colors.danger }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  h2: { ...type.title3, color: colors.text },
  h3: { ...type.headline, color: colors.text },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  finding: { borderRadius: radius.xl, padding: spacing.xxl, gap: spacing.sm, borderWidth: 0 },
  findingLabel: { ...type.eyebrow, color: colors.accent },
  findingText: { ...type.title1, color: colors.text },
  banner: { backgroundColor: colors.revealedSoft, borderColor: colors.revealed },
  bannerText: { ...type.headline, color: colors.revealedText },
  rankHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  th: { ...type.caption, fontWeight: '700', color: colors.textMuted },
  td: { ...type.subhead, color: colors.text, fontWeight: '600' },
  num: { width: 72, textAlign: 'right' },
  arrow: { ...type.headline, fontWeight: '700' },
  muted: { ...type.subhead, color: colors.textMuted },
  disclaimer: { ...type.subhead, color: colors.textMuted, fontStyle: 'italic' },
  track: { height: 10, backgroundColor: colors.blindSoft, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
