import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StagePill } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CursorGlow } from '../components/CursorGlow';
import { Footer } from '../components/Footer';
import { useScrollReporter } from '../lib/scroll';
import { Group, Row } from '../components/List';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState, ErrorView, SkeletonList } from '../components/States';
import { TextLink } from '../components/TextLink';
import { dataProps } from '../lib/glass';
import { confirmAsync, notify } from '../lib/confirm';
import { Appear } from '../lib/motion';
import { useDeleteJob, useJobs, useSeed } from '../lib/queries';
import { useSession } from '../lib/session';
import { colors, layout, radius, spacing, type } from '../lib/theme';

const STEPS = [
  { kind: 'blind', title: 'Interviewers score blind', body: 'They see a code like C‑2741 and the written answers. No names, no universities.' },
  { kind: 'reveal', title: 'The admin reveals the candidates', body: 'Only after the whole panel has scored. From then on the blind scores are locked.' },
  { kind: 'compare', title: 'The panel scores again', body: 'Same answers, now with names on screen. The report shows how each candidate’s score moved.' },
] as const;

/** A small piece of the real screens for each step, using C-2741 from the built-in demo. */
function StepVisual({ kind }: { kind: (typeof STEPS)[number]['kind'] }) {
  if (kind === 'blind') {
    return (
      <View style={styles.visual}>
        <View style={styles.visualRow}>
          <Text style={styles.visualCode}>C‑2741</Text>
          <View style={styles.redaction} accessibilityLabel="Name hidden" />
        </View>
        <View style={styles.scale}>
          {[1, 2, 3, 4, 5].map((n) => (
            <View key={n} style={[styles.scaleStep, n === 4 && styles.scaleStepOn]}>
              <Text style={[styles.scaleText, n === 4 && styles.scaleTextOn]}>{n}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }
  if (kind === 'reveal') {
    return (
      <View style={styles.visual}>
        <View style={styles.visualRow}>
          <Text style={styles.visualCode}>C‑2741</Text>
          <Text style={styles.visualArrow}>→</Text>
          <Text style={styles.visualName}>Amara Okafor</Text>
        </View>
        <Text style={styles.visualMeta}>Riverside Community College</Text>
      </View>
    );
  }
  return (
    <View style={styles.visual}>
      <View style={styles.visualRow}>
        <View>
          <Text style={styles.visualMeta}>Blind</Text>
          <Text style={styles.visualScore}>4.27</Text>
        </View>
        <Text style={styles.visualArrow}>→</Text>
        <View>
          <Text style={styles.visualMeta}>Revealed</Text>
          <Text style={styles.visualScore}>3.83</Text>
        </View>
        <Text style={[styles.visualDelta, { color: colors.dangerText }]}>−0.43</Text>
      </View>
    </View>
  );
}

/** The built-in demo's results, as its bias report shows them. */
const EXAMPLE = [
  { code: 'C-2741', name: 'Amara Okafor', blind: 4.27, revealed: 3.83, delta: -0.43 },
  { code: 'C-5108', name: 'James Whitmore', blind: 3.18, revealed: 3.93, delta: 0.75 },
  { code: 'C-8392', name: 'Daniel Kowalski', blind: 3.72, revealed: 3.57, delta: -0.15 },
];

/** A full-width band with centred content, like a section of apple.com. */
function Section({
  children,
  narrow,
  bare,
  top,
}: {
  children: ReactNode;
  narrow: boolean;
  /** Transparent: the section sits on the page background instead of its own surface. */
  bare?: boolean;
  /** First section: leave room for the floating header. */
  top?: boolean;
}) {
  return (
    <View
      style={[
        styles.section,
        !bare && { backgroundColor: colors.surface },
        narrow && styles.sectionNarrow,
        top && { paddingTop: (narrow ? spacing.xxxl + 16 : spacing.section) + layout.nav },
      ]}
    >
      <View style={styles.sectionInner}>{children}</View>
    </View>
  );
}

function ExampleCard() {
  return (
    <Card style={styles.example}>
      <View style={styles.exampleHead}>
        <Text style={styles.exampleTitle}>Same answers, scored twice</Text>
        <View style={styles.legend}>
          <View style={[styles.legendDot, { backgroundColor: colors.steel }]} />
          <Text style={styles.legendText}>Blind</Text>
          <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
          <Text style={styles.legendText}>Revealed</Text>
        </View>
      </View>
      {EXAMPLE.map((c) => {
        const d = c.delta;
        return (
          <View key={c.code} style={styles.exampleRow}>
            <View style={styles.exampleLabel}>
              <Text style={styles.exampleName} numberOfLines={1}>
                {c.name}
              </Text>
              <Text style={[styles.delta, { color: d > 0 ? colors.successText : d < 0 ? colors.dangerText : colors.textMuted }]}>
                {d > 0 ? `+${d.toFixed(2)}` : d.toFixed(2)}
              </Text>
            </View>
            <ProgressBar value={c.blind / 5} color={colors.steel} height={6} />
            <ProgressBar value={c.revealed / 5} color={colors.primary} height={6} />
          </View>
        );
      })}
      <Text style={styles.exampleNote}>From the built-in demo. Your own jobs get the same bias report.</Text>
    </Card>
  );
}

export default function Home() {
  const { width } = useWindowDimensions();
  const narrow = width < layout.mobile;
  const { user, isAdmin, ready } = useSession();
  const jobs = useJobs(!!user);
  const scroll = useScrollReporter();
  const seed = useSeed();
  const removeJob = useDeleteJob();
  const [editing, setEditing] = useState(false);
  const canEdit = isAdmin && (jobs.data?.length ?? 0) > 0;

  async function deleteJob(id: string, title: string, animateOut?: () => Promise<void>): Promise<boolean> {
    // Tapping the red button is the confirmation, as in iOS: no dialog.
    await animateOut?.();
    try {
      await removeJob.mutateAsync(id);
      if ((jobs.data?.length ?? 0) <= 1) setEditing(false);
      return true;
    } catch (e) {
      notify('Could not delete', e instanceof Error ? e.message : 'Unknown error');
      return false;
    }
  }

  async function startDemo(withScores: boolean) {
    const ok = await confirmAsync(
      withScores ? 'Open a finished example' : 'Start the live demo',
      withScores
        ? 'This creates a demo job that is already scored and revealed, so you can go straight to the report.'
        : 'This creates a fresh demo job with 3 fictional candidates and 3 interviewers.',
      'Create',
    );
    if (!ok) return;
    try {
      const { jobId } = await seed.mutateAsync({ withScores });
      router.push(withScores ? `/jobs/${jobId}/report` : `/jobs/${jobId}`);
    } catch (e) {
      notify('Could not create the demo', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  return (
    <View style={styles.page}>
      <CursorGlow />
      <ScrollView
        {...scroll}
        {...dataProps({ pagescroll: '' })}
        style={{ backgroundColor: Platform.OS === 'web' ? 'transparent' : colors.bg }}
        contentContainerStyle={[{ flexGrow: 1 }, narrow && { paddingBottom: layout.tabBar + layout.tabBarGap * 2 }]}
      >
        {/* Hero and How it works. */}
        <View>
        {/* Hero */}
        <Section narrow={narrow} bare top>
          <Appear style={styles.center}>
            <Text style={narrow ? styles.heroSmall : styles.hero} accessibilityRole="header">
              Score the answer before you know who gave it
            </Text>
            <Text style={[styles.lead, narrow && styles.leadNarrow]}>
              Your panel scores written answers with names, gender and university hidden, then scores them again after the reveal. The difference is the bias.
            </Text>
          </Appear>
          {/* Admins run jobs and the demo; interviewers go straight to their jobs below. */}
          {isAdmin ? (
            <>
              <Appear index={1} style={styles.ctas}>
                <Button title="Start live demo" onPress={() => startDemo(false)} loading={seed.isPending} />
                <Button title="Create a job" variant="glass" onPress={() => router.push('/jobs/new')} />
              </Appear>
              <Appear index={2} style={styles.center}>
                <TextLink title="See a finished example report" chevron onPress={() => startDemo(true)} />
              </Appear>
            </>
          ) : ready && !user ? (
            <Appear index={1} style={styles.ctas}>
              <Button title="Sign in" onPress={() => router.push('/signin')} />
            </Appear>
          ) : null}
          <Appear index={3} style={styles.exampleWrap}>
            <ExampleCard />
          </Appear>
        </Section>

        {/* How it works */}
        <Section narrow={narrow} bare>
          <Appear style={styles.center}>
            <Text style={[styles.sectionTitle, narrow && styles.sectionTitleNarrow]} accessibilityRole="header">
              How a session runs
            </Text>
            <Text style={[styles.lead, narrow && styles.leadNarrow]}>The same answers get scored twice, once blind and once with the candidate in view.</Text>
          </Appear>
          <View style={styles.bento}>
            {STEPS.map((s, i) => (
              <Appear key={s.title} index={i} style={styles.tileWrap}>
                <Card style={styles.tile}>
                  <StepVisual kind={s.kind} />
                  <Text style={styles.tileTitle}>{s.title}</Text>
                  <Text style={styles.tileBody}>{s.body}</Text>
                </Card>
              </Appear>
            ))}
          </View>
        </Section>
        </View>

        {/* Jobs: everything for admins, the jobs you sit on for interviewers. */}
        {user ? (
        <Section narrow={narrow} bare>
          <Appear style={styles.center}>
            <Text style={[styles.sectionTitle, narrow && styles.sectionTitleNarrow]} accessibilityRole="header">
              Your jobs
            </Text>
            <Text style={[styles.lead, narrow && styles.leadNarrow]}>
              {isAdmin ? 'Open a job to manage its panel, run the reveal or read its report.' : 'The jobs whose panel you’re on. Open one to score its candidates.'}
            </Text>
          </Appear>
          <View style={styles.jobs}>
            {canEdit ? (
              <View style={styles.editRow}>
                <TextLink
                  title={editing ? 'Done' : 'Edit'}
                  onPress={() => setEditing((v) => !v)}
                  accessibilityLabel={editing ? 'Done removing jobs' : 'Remove jobs'}
                />
              </View>
            ) : null}
            {jobs.isLoading ? (
              <SkeletonList rows={4} label="Loading jobs…" />
            ) : jobs.isError ? (
              <ErrorView error={jobs.error} onRetry={() => jobs.refetch()} />
            ) : jobs.data && jobs.data.length === 0 ? (
              <EmptyState
                title={isAdmin ? 'No jobs yet' : 'You’re not on a panel yet'}
                message={isAdmin ? 'Start the live demo or create a job to begin.' : 'When an admin adds you to a job’s panel, it shows up here.'}
              />
            ) : (
              <Appear index={1}>
                <Group style={styles.jobGroup}>
                  {jobs.data?.map((job, i) => (
                    <Row
                      key={job.id}
                      first={i === 0}
                      chevron
                      onPress={() => router.push(`/jobs/${job.id}`)}
                      accessibilityLabel={`Open job ${job.title}, ${job.stage}`}
                      right={<StagePill stage={job.stage} />}
                      onDelete={editing && canEdit ? (out) => deleteJob(job.id, job.title, out) : undefined}
                      deleteLabel={`Delete job ${job.title}`}
                    >
                      <Text style={styles.jobTitle} numberOfLines={1}>
                        {job.title}
                      </Text>
                      <Text style={styles.muted}>
                        {job.candidateCount} candidate{job.candidateCount === 1 ? '' : 's'} · {job.interviewerCount} interviewer
                        {job.interviewerCount === 1 ? '' : 's'}
                      </Text>
                    </Row>
                  ))}
                </Group>
              </Appear>
            )}
          </View>
        </Section>
        ) : null}

        <Footer />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  section: { paddingVertical: spacing.section, paddingHorizontal: spacing.xxl },
  sectionNarrow: { paddingVertical: spacing.xxxl + 16, paddingHorizontal: spacing.lg + 4 },
  sectionInner: { width: '100%', maxWidth: layout.wide, alignSelf: 'center', alignItems: 'center', gap: spacing.xl, zIndex: 1 },
  center: { alignItems: 'center', gap: spacing.md, maxWidth: layout.text },
  hero: { ...type.hero, fontSize: 64, lineHeight: 68, letterSpacing: -1.3, color: colors.text, textAlign: 'center' },
  heroSmall: { ...type.heroSmall, color: colors.text, textAlign: 'center' },
  lead: { ...type.lead, color: colors.textMuted, textAlign: 'center', maxWidth: 680 },
  leadNarrow: { fontSize: 19, lineHeight: 25 },
  ctas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md + 2 },
  exampleWrap: { width: '100%', maxWidth: 720, marginTop: spacing.xl },
  example: { borderRadius: radius.xl, padding: spacing.xxl, gap: spacing.lg },
  exampleHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  exampleTitle: { ...type.title3, color: colors.text },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginLeft: spacing.sm },
  legendText: { ...type.footnote, color: colors.textMuted },
  exampleRow: { gap: 6 },
  exampleLabel: { flexDirection: 'row', justifyContent: 'space-between' },
  exampleName: { ...type.subhead, fontWeight: '600', color: colors.text },
  delta: { ...type.subhead, fontWeight: '600', fontVariant: ['tabular-nums'] },
  exampleNote: { ...type.footnote, color: colors.textFaint },
  sectionTitle: { ...type.section, fontSize: 48, lineHeight: 52, letterSpacing: -0.5, color: colors.text, textAlign: 'center' },
  sectionTitleNarrow: { fontSize: 32, lineHeight: 36, letterSpacing: -0.3 },
  bento: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, width: '100%', marginTop: spacing.lg },
  tileWrap: { flexGrow: 1, flexBasis: 300, flexDirection: 'column' },
  tile: { flexGrow: 1, borderRadius: radius.xl, padding: spacing.xxl, gap: spacing.sm, borderWidth: 0 },
  tileTitle: { ...type.title2, color: colors.text },
  tileBody: { ...type.body, color: colors.textMuted },
  // Step visuals: an inset strip at the top of each card, all the same height.
  visual: {
    height: 92,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.tint,
    justifyContent: 'center',
    gap: spacing.sm,
  },
  visualRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  visualCode: { ...type.headline, color: colors.text, fontVariant: ['tabular-nums'] },
  visualName: { ...type.headline, color: colors.text },
  visualArrow: { ...type.body, color: colors.textMuted },
  visualMeta: { ...type.footnote, color: colors.textMuted },
  visualScore: { ...type.title3, color: colors.text, fontVariant: ['tabular-nums'] },
  visualDelta: { ...type.headline, marginLeft: 'auto', fontVariant: ['tabular-nums'] },
  redaction: { width: 88, height: 14, borderRadius: 2, backgroundColor: colors.text },
  scale: { flexDirection: 'row', gap: 6 },
  scaleStep: { flex: 1, height: 26, borderRadius: radius.sm, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  scaleStepOn: { backgroundColor: colors.primary },
  scaleText: { ...type.footnote, fontWeight: '600', color: colors.textMuted, fontVariant: ['tabular-nums'] },
  scaleTextOn: { color: colors.primaryText },
  jobs: { width: '100%', maxWidth: 760, marginTop: spacing.lg },
  editRow: { alignItems: 'flex-end', marginBottom: spacing.sm },
  jobGroup: { backgroundColor: colors.surfaceAlt, borderWidth: 0 },
  jobTitle: { ...type.headline, color: colors.text },
  muted: { ...type.footnote, color: colors.textMuted, marginTop: 2 },
});
