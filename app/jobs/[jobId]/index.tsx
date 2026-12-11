import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../../../components/Avatar';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { EmptyState, ErrorView, Loading } from '../../../components/States';
import { ApiError } from '../../../lib/api';
import { confirmAsync, notify } from '../../../lib/confirm';
import { useCandidates, useEvaluations, useJob, useReveal } from '../../../lib/queries';
import { useSession } from '../../../lib/session';
import { colors, font, MIN_TOUCH, radius, spacing } from '../../../lib/theme';

export default function JobDashboard() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const { getInterviewerId, setInterviewerId, ready } = useSession();
  const job = useJob(jobId);
  const stage = job.data?.job.stage;
  const candidates = useCandidates(jobId);

  const interviewers = job.data?.interviewers ?? [];
  const storedId = getInterviewerId(jobId);
  const me = interviewers.find((i) => i.id === storedId) ?? null;

  // Only ask for evaluations once the stage is known, so we never mix phases.
  const known = stage ? jobId : undefined;
  const allEvals = useEvaluations(known, { phase: stage ?? null });
  const myEvals = useEvaluations(known && me ? jobId : undefined, { interviewerId: me?.id ?? null, phase: stage ?? null });
  const reveal = useReveal(jobId);

  if (job.isLoading || candidates.isLoading) return <Loading label="Loading job…" />;
  if (job.isError) {
    const notFound = job.error instanceof ApiError && job.error.status === 404;
    return notFound ? (
      <EmptyState
        title="Job not found"
        message="It may have been deleted or reset."
        action={<Button title="Back to home" onPress={() => router.replace('/')} />}
      />
    ) : (
      <ErrorView error={job.error} onRetry={() => job.refetch()} />
    );
  }
  if (!job.data || !stage) return <Loading label="Loading job…" />;
  if (candidates.isError) return <ErrorView error={candidates.error} onRetry={() => candidates.refetch()} />;

  const blind = stage === 'blind';
  const phaseWord = blind ? 'blind' : 'revealed';
  const list = candidates.data?.candidates ?? [];
  const total = list.length * interviewers.length;
  const done = allEvals.data?.length ?? 0;
  const pct = total === 0 ? 0 : Math.min(100, Math.round((done / total) * 100));
  const myDone = new Set((myEvals.data ?? []).map((e) => e.candidateId));

  async function doReveal() {
    const ok = await confirmAsync(
      'Reveal identities',
      'This locks all blind scores and shows candidate profiles to everyone. Continue?',
      'Reveal',
    );
    if (!ok) return;
    try {
      await reveal.mutateAsync();
      notify('Identities revealed', 'Blind scores are now locked. Please evaluate again.');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        notify('Admin key needed', 'Enter the admin key in Settings first.');
        router.push('/settings');
      } else {
        notify('Could not reveal', e instanceof Error ? e.message : 'Unknown error');
      }
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: job.data.job.title }} />
      <View style={styles.header}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={styles.title} accessibilityRole="header">
            {job.data.job.title}
          </Text>
          {job.data.job.description ? <Text style={styles.muted}>{job.data.job.description}</Text> : null}
        </View>
        <View style={[styles.stage, blind ? styles.stageBlind : styles.stageRevealed]} accessibilityLabel={`Stage: ${phaseWord}`}>
          <Text style={[styles.stageText, { color: blind ? colors.textMuted : colors.revealedText }]}>
            {blind ? '🔒 BLIND' : '👁 REVEALED'}
          </Text>
        </View>
      </View>

      {ready && !me ? (
        <Card style={styles.banner}>
          <Text style={styles.bannerTitle}>Choose who you are</Text>
          <Text style={styles.muted}>Pick your name so your scores are saved under the right interviewer.</Text>
          {interviewers.length === 0 ? (
            <Button title="Add interviewers" onPress={() => router.push(`/jobs/${jobId}/interviewers`)} />
          ) : (
            <View style={styles.wrap}>
              {interviewers.map((i) => (
                <Button key={i.id} title={i.name} variant="secondary" onPress={() => setInterviewerId(jobId, i.id)} />
              ))}
            </View>
          )}
        </Card>
      ) : me ? (
        <Pressable
          onPress={() => router.push(`/settings?jobId=${jobId}`)}
          accessibilityRole="button"
          accessibilityLabel={`You are ${me.name}. Change`}
          style={styles.chip}
        >
          <Text style={styles.chipText}>You are: {me.name} ▾</Text>
        </Pressable>
      ) : null}

      <Card>
        <Text style={styles.progressLabel}>
          {blind ? 'Blind' : 'Revealed'} evaluations: {done} / {total}
        </Text>
        <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
          <View style={[styles.fill, { width: `${pct}%` }]} />
        </View>
        {!blind ? <Text style={styles.muted}>Blind scores are locked. Everyone scores again now that profiles are visible.</Text> : null}
      </Card>

      <View style={styles.wrap}>
        {blind ? (
          <Button title="+ Add candidate" variant="secondary" onPress={() => router.push(`/jobs/${jobId}/candidates/new`)} />
        ) : null}
        <Button title="Manage interviewers" variant="secondary" onPress={() => router.push(`/jobs/${jobId}/interviewers`)} />
        <Button title="Compare scores" variant="secondary" onPress={() => router.push(`/jobs/${jobId}/compare`)} />
        <Button title="Bias report" variant="secondary" onPress={() => router.push(`/jobs/${jobId}/report`)} />
        {blind ? <Button title="Reveal identities" variant="danger" onPress={doReveal} loading={reveal.isPending} /> : null}
      </View>

      <Text style={styles.h2} accessibilityRole="header">
        Candidates
      </Text>
      {list.length === 0 ? (
        <EmptyState title="No candidates yet" message={blind ? 'Add a candidate to start screening.' : 'No candidates were added.'} />
      ) : (
        list.map((c) => {
          const scored = myDone.has(c.id);
          return (
            <Card key={c.id}>
              <View style={styles.cardRow}>
                {c.revealed ? <Avatar revealed name={c.fullName} color={c.avatarColor} /> : <Avatar revealed={false} />}
                <View style={{ flex: 1, gap: spacing.xs }}>
                  {c.revealed ? (
                    <>
                      <Text style={styles.name}>{c.fullName}</Text>
                      <Text style={styles.muted}>
                        {c.anonCode} · {c.gender}
                      </Text>
                      <Text style={styles.muted}>{c.university}</Text>
                      <Badge label={c.universityTier === 'elite' ? 'Elite university' : 'Standard university'} tone={c.universityTier} />
                    </>
                  ) : (
                    <Text style={styles.name}>{c.anonCode}</Text>
                  )}
                  {me ? (
                    <Text style={[styles.muted, scored && { color: colors.successText, fontWeight: '600' }]}>
                      Your {phaseWord} score: {scored ? 'done ✔' : 'not done'}
                    </Text>
                  ) : null}
                </View>
                <Button
                  title={scored ? 'Update scores' : 'Evaluate'}
                  variant={scored ? 'secondary' : 'primary'}
                  accessibilityLabel={`${scored ? 'Update scores for' : 'Evaluate'} ${c.anonCode}`}
                  onPress={() => router.push(`/jobs/${jobId}/evaluate/${c.id}`)}
                />
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  title: { fontSize: font.xl, fontWeight: '700', color: colors.text },
  muted: { fontSize: font.sm, color: colors.textMuted },
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  stage: { borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  stageBlind: { backgroundColor: colors.blindSoft },
  stageRevealed: { backgroundColor: colors.revealedSoft },
  stageText: { fontSize: font.md, fontWeight: '800' },
  banner: { backgroundColor: colors.revealedSoft, borderColor: colors.revealed },
  bannerTitle: { fontSize: font.md, fontWeight: '700', color: colors.revealedText },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    alignSelf: 'flex-start',
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  chipText: { fontSize: font.sm, fontWeight: '700', color: colors.primary },
  progressLabel: { fontSize: font.md, fontWeight: '700', color: colors.text },
  track: { height: 12, backgroundColor: colors.blindSoft, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary, borderRadius: radius.pill },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  name: { fontSize: font.md, fontWeight: '700', color: colors.text },
});
