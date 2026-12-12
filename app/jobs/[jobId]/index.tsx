import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Avatar } from '../../../components/Avatar';
import { Badge, StagePill } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Group, Row, SectionHeader } from '../../../components/List';
import { ProgressBar } from '../../../components/ProgressBar';
import { Screen } from '../../../components/Screen';
import { EmptyState, ErrorView, Loading } from '../../../components/States';
import { ApiError } from '../../../lib/api';
import { confirmAsync, notify } from '../../../lib/confirm';
import { Appear } from '../../../lib/motion';
import { useCandidates, useDeleteCandidate, useDeleteJob, useEvaluations, useJob, useReveal } from '../../../lib/queries';
import { useSession } from '../../../lib/session';
import { colors, MIN_TOUCH, radius, spacing, type } from '../../../lib/theme';

const STEPS = ['Score blind', 'Reveal', 'See what changed'];

function Journey({ current }: { current: 0 | 1 | 2 }) {
  return (
    <View style={styles.journey} accessibilityLabel={`Step ${current + 1} of 3: ${STEPS[current]}`}>
      {STEPS.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <View key={s} style={styles.jStep}>
            <View style={[styles.jDot, done && styles.jDotDone, on && styles.jDotOn]}>
              <Text style={[styles.jDotText, (done || on) && { color: colors.primaryText }]}>{done ? '✓' : i + 1}</Text>
            </View>
            <Text style={[styles.jLabel, on && styles.jLabelOn]}>{s}</Text>
            {i < STEPS.length - 1 ? <View style={[styles.jLine, done && { backgroundColor: colors.primary }]} /> : null}
          </View>
        );
      })}
    </View>
  );
}

export default function JobDashboard() {
  const { width } = useWindowDimensions();
  const narrow = width < 600;
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const { getInterviewerId, setInterviewerId, ready, adminKey } = useSession();
  const [editing, setEditing] = useState(false);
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
  const removeCandidate = useDeleteCandidate(jobId);
  const removeJob = useDeleteJob();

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
  const myDone = new Set((myEvals.data ?? []).map((e) => e.candidateId));
  const mineLeft = list.length - myDone.size;
  const admin = !!adminKey;
  const canEdit = admin && blind && list.length > 0;
  const canReveal = list.length > 0 && interviewers.length > 0 && done >= total;
  const waiting = interviewers
    .map((i) => ({ name: i.name, left: list.length - (allEvals.data ?? []).filter((e) => e.interviewerId === i.id).length }))
    .filter((w) => w.left > 0);
  const waitingText =
    list.length === 0 || interviewers.length === 0
      ? 'Add candidates and interviewers first.'
      : waiting.length <= 3
        ? `Waiting on ${waiting.map((w) => `${w.name} (${w.left} left)`).join(', ')}.`
        : `Waiting on ${waiting.slice(0, 3).map((w) => w.name).join(', ')} and ${waiting.length - 3} more.`;

  async function doDeleteJob(title: string) {
    const ok = await confirmAsync(
      `Delete “${title}”?`,
      'The job, its candidates, interviewers, scores and report will be deleted for everyone. This can’t be undone.',
      'Delete job',
    );
    if (!ok) return;
    try {
      await removeJob.mutateAsync(jobId);
      router.replace('/');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        notify('Admin key needed', 'The saved admin key is missing or incorrect. Check it in Settings.');
      } else {
        notify('Could not delete', e instanceof Error ? e.message : 'Unknown error');
      }
    }
  }

  async function doRemoveCandidate(id: string, code: string) {
    const ok = await confirmAsync(
      `Remove ${code}?`,
      'Their answers and every score given to them will be deleted. This can’t be undone.',
      'Remove',
    );
    if (!ok) return;
    try {
      await removeCandidate.mutateAsync(id);
      if (list.length <= 1) setEditing(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        notify('Admin key needed', 'The saved admin key is missing or incorrect. Check it in Settings.');
      } else {
        notify('Could not remove', e instanceof Error ? e.message : 'Unknown error');
      }
    }
  }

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
    <Screen back={{ label: 'All jobs', href: '/' }}>
      <Stack.Screen options={{ title: job.data.job.title }} />

      <Appear style={styles.header}>
        <StagePill stage={stage} large />
        <Text style={styles.title} accessibilityRole="header">
          {job.data.job.title}
        </Text>
        {job.data.job.description ? <Text style={styles.desc}>{job.data.job.description}</Text> : null}
        {me ? (
          <Pressable
            onPress={() => router.push(`/settings?jobId=${jobId}`)}
            accessibilityRole="button"
            accessibilityLabel={`You are ${me.name}. Change`}
            style={styles.me}
          >
            <Avatar revealed name={me.name} size={24} />
            <Text style={styles.meText}>
              Scoring as <Text style={{ fontWeight: '600' }}>{me.name}</Text>
            </Text>
            <Text style={styles.meChange}>Change</Text>
          </Pressable>
        ) : null}
      </Appear>

      {ready && !me ? (
        <Appear index={1}>
          <Card style={styles.who}>
            <Text style={styles.cardTitle}>Who are you?</Text>
            <Text style={styles.cardBody}>Pick your name so your scores are saved under the right interviewer.</Text>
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
        </Appear>
      ) : null}

      <Appear index={2}>
        <Card style={styles.journeyCard}>
          <Journey current={blind ? 0 : 2} />
          <View style={styles.divider} />
          <Text style={styles.cardTitle}>
            {blind ? 'Score every candidate without knowing who they are' : 'Score again, now with profiles visible'}
          </Text>
          <Text style={styles.cardBody}>
            {blind
              ? 'Read each answer and score it against the rubric. When the whole panel is done, the facilitator reveals identities.'
              : 'Blind scores are locked. Each interviewer scores the same answers again, then the report compares both rounds.'}
          </Text>
          <View style={styles.progressRow}>
            <View style={{ flex: 1 }}>
              <ProgressBar value={total === 0 ? 0 : done / total} />
            </View>
            <Text style={styles.progressText}>
              {done} of {total} {phaseWord} scores
            </Text>
          </View>
          <View style={[styles.wrap, { marginTop: spacing.xs }]}>
            {blind ? (
              <>
                <Button
                  title="Reveal identities"
                  variant="danger"
                  onPress={doReveal}
                  loading={reveal.isPending}
                  disabled={!canReveal}
                />
                <Text style={[styles.footnote, { flexShrink: 1 }]}>
                  {canReveal ? 'Everyone has scored · facilitator only · can’t be undone' : waitingText}
                </Text>
              </>
            ) : (
              <Button title="View bias report" onPress={() => router.push(`/jobs/${jobId}/report`)} />
            )}
          </View>
        </Card>
      </Appear>

      <SectionHeader
        title="Candidates"
        action={
          <View style={styles.headerActions}>
            {me && list.length > 0 && !editing ? (
              <Text style={styles.footnote}>{mineLeft === 0 ? 'You have scored everyone' : `${mineLeft} left for you`}</Text>
            ) : null}
            {canEdit ? (
              <Pressable
                onPress={() => setEditing((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={editing ? 'Done removing candidates' : 'Remove candidates'}
                style={styles.editBtn}
              >
                <Text style={styles.editText}>{editing ? 'Done' : 'Edit'}</Text>
              </Pressable>
            ) : null}
          </View>
        }
      />
      {list.length === 0 ? (
        <EmptyState
          title="No candidates yet"
          message={blind ? 'Add a candidate to start screening.' : 'No candidates were added.'}
          action={blind ? <Button title="Add candidate" onPress={() => router.push(`/jobs/${jobId}/candidates/new`)} /> : undefined}
        />
      ) : (
        <Appear index={3}>
          <Group>
            {list.map((c, i) => {
              const scored = myDone.has(c.id);
              return (
                <Row
                  key={c.id}
                  first={i === 0}
                  onPress={() =>
                    editing && canEdit ? doRemoveCandidate(c.id, c.anonCode) : router.push(`/jobs/${jobId}/evaluate/${c.id}`)
                  }
                  accessibilityLabel={editing && canEdit ? `Remove ${c.anonCode}` : `${scored ? 'Edit scores for' : 'Score'} ${c.anonCode}`}
                  right={
                    editing && canEdit ? (
                      <View style={styles.removePill}>
                        <Text style={styles.removeText}>Remove</Text>
                      </View>
                    ) : narrow ? (
                      <Text style={[styles.status, scored && styles.statusDone]}>{scored ? '✓' : 'Score ›'}</Text>
                    ) : (
                      <View style={styles.rowRight}>
                        {me ? (
                          <Text style={[styles.status, scored && styles.statusDone]}>{scored ? '✓ Scored' : 'Not scored'}</Text>
                        ) : null}
                        <View style={[styles.rowBtn, scored && styles.rowBtnQuiet]}>
                          <Text style={[styles.rowBtnText, scored && { color: colors.text }]}>{scored ? 'Edit' : 'Score'}</Text>
                        </View>
                      </View>
                    )
                  }
                >
                  <View style={styles.cand}>
                    {c.revealed ? <Avatar revealed name={c.fullName} /> : <Avatar revealed={false} />}
                    <View style={{ flex: 1, gap: 2 }}>
                      {c.revealed ? (
                        <>
                          <Text style={styles.candName}>{c.fullName}</Text>
                          <Text style={styles.candMeta} numberOfLines={1}>
                            {c.anonCode} · {c.gender} · {c.university}
                          </Text>
                          <Badge label={c.universityTier === 'elite' ? 'Elite university' : 'Standard university'} tone={c.universityTier} />
                        </>
                      ) : (
                        <>
                          <Text style={styles.candName}>{c.anonCode}</Text>
                          <Text style={styles.candMeta}>Identity hidden</Text>
                        </>
                      )}
                    </View>
                  </View>
                </Row>
              );
            })}
          </Group>
        </Appear>
      )}

      <SectionHeader title="More" />
      <Appear index={4} style={styles.tools}>
        <Tool title="Compare scores" body="Every interviewer's scores side by side." onPress={() => router.push(`/jobs/${jobId}/compare`)} />
        <Tool title="Bias report" body="How scores and rankings moved." onPress={() => router.push(`/jobs/${jobId}/report`)} />
        <Tool title="Interviewers" body={`${interviewers.length} on the panel.`} onPress={() => router.push(`/jobs/${jobId}/interviewers`)} />
        {blind ? (
          <Tool title="Add candidate" body="Answers stay anonymous." onPress={() => router.push(`/jobs/${jobId}/candidates/new`)} />
        ) : null}
      </Appear>

      {admin ? (
        <Appear index={5}>
          <Card style={styles.dangerCard}>
            <Text style={[styles.cardTitle, { color: colors.dangerText }]}>Delete this job</Text>
            <Text style={styles.cardBody}>
              Removes the job post with all its candidates, interviewers, scores and report. Admin only.
            </Text>
            <Button
              title="Delete job"
              variant="destructive"
              onPress={() => doDeleteJob(job.data!.job.title)}
              loading={removeJob.isPending}
            />
          </Card>
        </Appear>
      ) : null}
    </Screen>
  );
}

function Tool({ title, body, onPress }: { title: string; body: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} accessibilityLabel={title} style={styles.tool}>
      <Text style={styles.toolTitle}>{title} ›</Text>
      <Text style={styles.footnote}>{body}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  title: { ...type.largeTitle, color: colors.text },
  desc: { ...type.body, color: colors.textMuted, maxWidth: 680 },
  me: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    minHeight: MIN_TOUCH,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginTop: spacing.xs,
  },
  meText: { ...type.subhead, color: colors.text },
  meChange: { ...type.subhead, color: colors.textMuted, textDecorationLine: 'underline' },
  who: { backgroundColor: colors.primarySoft, borderColor: colors.mist },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  cardTitle: { ...type.title3, color: colors.text },
  cardBody: { ...type.subhead, color: colors.textMuted, maxWidth: 640 },
  journeyCard: { gap: spacing.md },
  journey: { flexDirection: 'row' },
  jStep: { flex: 1, alignItems: 'center', gap: spacing.sm, position: 'relative' },
  jDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.blindSoft,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  jDotOn: { backgroundColor: colors.primary, boxShadow: `0px 0px 0px 5px ${colors.focusRing}` },
  jDotDone: { backgroundColor: colors.textMuted },
  jDotText: { ...type.footnote, fontWeight: '700', color: colors.textMuted },
  jLabel: { ...type.footnote, color: colors.textFaint, textAlign: 'center' },
  jLabelOn: { color: colors.text, fontWeight: '600' },
  jLine: { position: 'absolute', top: 15, left: '60%', right: '-40%', height: 2, borderRadius: 1, backgroundColor: colors.blindSoft },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairline, marginVertical: spacing.xs },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  progressText: { ...type.footnote, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  footnote: { ...type.footnote, color: colors.textMuted },
  cand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  candName: { ...type.headline, color: colors.text },
  candMeta: { ...type.footnote, color: colors.textMuted },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  status: { ...type.footnote, color: colors.textFaint },
  statusDone: { color: colors.successText, fontWeight: '600' },
  rowBtn: { backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: 7 },
  rowBtnQuiet: { backgroundColor: colors.tint },
  rowBtnText: { ...type.footnote, fontWeight: '600', color: colors.primaryText },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  dangerCard: { borderColor: colors.danger, gap: spacing.sm, marginTop: spacing.lg },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  editBtn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', alignItems: 'flex-end' },
  editText: { ...type.callout, fontWeight: '600', color: colors.text },
  removePill: { backgroundColor: colors.dangerSoft, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: 7 },
  removeText: { ...type.footnote, fontWeight: '600', color: colors.dangerText },
  tool: { flexGrow: 1, flexBasis: 200, gap: 4, padding: spacing.lg + 2 },
  toolTitle: { ...type.headline, color: colors.text },
});
