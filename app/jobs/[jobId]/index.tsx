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

/** On a demo job, which panel member the admin is playing (kept while the app is open). */
const demoActor = new Map<string, string>();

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
  const { seatFor, isAdmin: admin } = useSession();
  const [editing, setEditing] = useState(false);
  const job = useJob(jobId);
  const stage = job.data?.job.stage;
  const isDemo = !!job.data?.job.isDemo;
  const candidates = useCandidates(jobId);
  const [actAs, setActAsState] = useState<string | null>(() => demoActor.get(jobId) ?? null);
  const setActAs = (id: string | null) => {
    if (id) demoActor.set(jobId, id);
    else demoActor.delete(jobId);
    setActAsState(id);
  };

  const interviewers = job.data?.interviewers ?? [];
  // You score as your own seat. Only on a demo job may an admin play a panel member.
  const seatId = seatFor(jobId);
  const playing = !seatId && admin && isDemo ? actAs : null;
  const me = interviewers.find((i) => i.id === (seatId ?? playing)) ?? null;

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
  // Admins follow the whole panel; an interviewer only ever sees their own scores.
  const total = admin ? list.length * interviewers.length : list.length;
  const done = admin ? (allEvals.data?.length ?? 0) : (myEvals.data?.length ?? 0);
  const myDone = new Set((myEvals.data ?? []).map((e) => e.candidateId));
  const mineLeft = list.length - myDone.size;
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
      notify('Could not delete', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  async function doRemoveCandidate(id: string, code: string, animateOut?: () => Promise<void>): Promise<boolean> {
    // Tapping the red button is the confirmation, as in iOS: no dialog.
    await animateOut?.();
    try {
      await removeCandidate.mutateAsync(id);
      if (list.length <= 1) setEditing(false);
      return true;
    } catch (e) {
      notify('Could not remove', e instanceof Error ? e.message : 'Unknown error');
      return false;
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
      notify('Could not reveal', e instanceof Error ? e.message : 'Unknown error');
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
        {me && playing ? (
          <Pressable
            onPress={() => setActAs(null)}
            accessibilityRole="button"
            accessibilityLabel={`Demo: scoring as ${me.name}. Change`}
            style={styles.me}
          >
            <Avatar revealed name={me.name} size={24} />
            <Text style={styles.meText}>
              Demo: scoring as <Text style={{ fontWeight: '600' }}>{me.name}</Text>
            </Text>
            <Text style={styles.meChange}>Change</Text>
          </Pressable>
        ) : me ? (
          <View style={styles.me} accessibilityLabel={`You score as ${me.name}`}>
            <Avatar revealed name={me.name} size={24} />
            <Text style={styles.meText}>
              You score as <Text style={{ fontWeight: '600' }}>{me.name}</Text>
            </Text>
          </View>
        ) : null}
      </Appear>

      {admin && isDemo && !me ? (
        <Appear index={1}>
          <Card tone="accent">
            <Text style={styles.cardTitle}>Demo: who are you playing?</Text>
            <Text style={styles.cardBody}>
              This is sample data, so as admin you can score as each panel member in turn. On real jobs everyone signs in and scores as themselves.
            </Text>
            <View style={styles.wrap}>
              {interviewers.map((i) => (
                <Button key={i.id} title={i.name} variant="secondary" onPress={() => setActAs(i.id)} />
              ))}
            </View>
          </Card>
        </Appear>
      ) : admin && !me ? (
        <Appear index={1}>
          <Card tone="accent">
            <Text style={styles.cardTitle}>You’re running this job</Text>
            <Text style={styles.cardBody}>
              {interviewers.length === 0
                ? 'Add the panel next. Each interviewer gets their own sign-in and scores from their own account.'
                : 'The panel scores from their own accounts. You can follow progress here and read the answers, but only panel members score.'}
            </Text>
            {interviewers.length === 0 ? <Button title="Add interviewers" onPress={() => router.push(`/jobs/${jobId}/interviewers`)} /> : null}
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
              ? 'Read each answer and score it against the rubric. When the whole panel is done, the admin reveals identities.'
              : 'Blind scores are locked. Each interviewer scores the same answers again, then the report compares both rounds.'}
          </Text>
          <View style={styles.progressRow}>
            <View style={{ flex: 1 }}>
              <ProgressBar value={total === 0 ? 0 : done / total} />
            </View>
            <Text style={styles.progressText}>
              {admin ? `${done} of ${total} ${phaseWord} scores` : `You’ve scored ${done} of ${total}`}
            </Text>
          </View>
          <View style={[styles.wrap, { marginTop: spacing.xs }]}>
            {!admin ? (
              <Text style={styles.footnote}>
                {blind ? 'The admin reveals identities once the whole panel has scored.' : 'The admin shares the report once the panel has scored again.'}
              </Text>
            ) : blind ? (
              <>
                <Button
                  title="Reveal identities"
                  variant="danger"
                  onPress={doReveal}
                  loading={reveal.isPending}
                  disabled={!canReveal}
                />
                <Text style={[styles.footnote, { flexShrink: 1 }]}>
                  {canReveal ? 'Everyone has scored · admin only · can’t be undone' : waitingText}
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
          message={blind ? (admin ? 'Add a candidate to start screening.' : 'The admin hasn’t added candidates yet.') : 'No candidates were added.'}
          action={blind && admin ? <Button title="Add candidate" onPress={() => router.push(`/jobs/${jobId}/candidates/new`)} /> : undefined}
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
                  onPress={() => router.push(`/jobs/${jobId}/evaluate/${c.id}${playing ? `?as=${playing}` : ''}`)}
                  accessibilityLabel={`${!me ? 'Read' : scored ? 'Edit scores for' : 'Score'} ${c.anonCode}`}
                  onDelete={editing && canEdit ? (out) => doRemoveCandidate(c.id, c.anonCode, out) : undefined}
                  deleteLabel={`Remove ${c.anonCode}`}
                  right={
                    editing && canEdit ? null : narrow ? (
                      <Text style={[styles.status, scored && styles.statusDone]}>{!me ? 'Read ›' : scored ? '✓' : 'Score ›'}</Text>
                    ) : (
                      <View style={styles.rowRight}>
                        {me ? (
                          <Text style={[styles.status, scored && styles.statusDone]}>{scored ? '✓ Scored' : 'Not scored'}</Text>
                        ) : null}
                        <View style={[styles.rowBtn, (scored || !me) && styles.rowBtnQuiet]}>
                          <Text style={[styles.rowBtnText, (scored || !me) && { color: colors.text }]}>{!me ? 'Read' : scored ? 'Edit' : 'Score'}</Text>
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
        {admin ? (
          <>
            <Tool title="Compare scores" body="Every interviewer's scores side by side." onPress={() => router.push(`/jobs/${jobId}/compare`)} />
            <Tool title="Bias report" body="How scores and rankings moved." onPress={() => router.push(`/jobs/${jobId}/report`)} />
          </>
        ) : null}
        <Tool title="Interviewers" body={`${interviewers.length} on the panel.`} onPress={() => router.push(`/jobs/${jobId}/interviewers`)} />
        {blind && admin ? (
          <Tool title="Add candidate" body="Answers stay anonymous." onPress={() => router.push(`/jobs/${jobId}/candidates/new`)} />
        ) : null}
      </Appear>

      {admin ? (
        <Appear index={5}>
          <Card tone="danger" style={styles.dangerCard}>
            <Text style={[styles.cardTitle, { color: colors.dangerText }]}>Delete this job</Text>
            <Text style={styles.cardBody}>
              Removes the job post with all its candidates, interviewers, scores and report. Admin only.
            </Text>
            <Button
              title="Delete job"
              variant="danger"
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
  dangerCard: { gap: spacing.sm, marginTop: spacing.lg },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  editBtn: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', alignItems: 'flex-end' },
  editText: { ...type.callout, fontWeight: '600', color: colors.text },
  tool: { flexGrow: 1, flexBasis: 200, gap: 4, padding: spacing.lg + 2 },
  toolTitle: { ...type.headline, color: colors.text },
});
