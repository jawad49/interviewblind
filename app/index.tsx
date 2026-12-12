import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StagePill } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Footer } from '../components/Footer';
import { Glow } from '../components/Glow';
import { useScrollReporter } from '../lib/scroll';
import { Group, Row } from '../components/List';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState, ErrorView, SkeletonList } from '../components/States';
import { TextLink } from '../components/TextLink';
import { ApiError } from '../lib/api';
import { confirmAsync, notify } from '../lib/confirm';
import { Appear } from '../lib/motion';
import { useDeleteJob, useJobs, useSeed } from '../lib/queries';
import { useSession } from '../lib/session';
import { colors, layout, radius, spacing, type } from '../lib/theme';

const STEPS = [
  { n: '01', title: 'Score blind.', body: 'Interviewers see a code like C‑2741 and the written answers. No names, no universities.' },
  { n: '02', title: 'Reveal.', body: 'Once the whole panel has scored, the facilitator shows who the candidates are. Blind scores lock.' },
  { n: '03', title: 'See what changed.', body: 'Everyone scores the same answers again. The report shows how knowing the person moved the scores.' },
];

/** The built-in demo's results, as its bias report shows them. */
const EXAMPLE = [
  { code: 'C-2741', name: 'Amara Okafor', blind: 4.27, revealed: 3.83, delta: -0.43 },
  { code: 'C-5108', name: 'James Whitmore', blind: 3.18, revealed: 3.93, delta: 0.75 },
  { code: 'C-8392', name: 'Daniel Kowalski', blind: 3.72, revealed: 3.57, delta: -0.15 },
];

/** A full-width band with centred content, like a section of apple.com. */
function Section({
  children,
  alt,
  narrow,
  glow,
  top,
}: {
  children: ReactNode;
  alt?: boolean;
  narrow: boolean;
  /** Soft colour blobs behind the section, for the glass on top to pick up. */
  glow?: 'hero' | 'section';
  /** First section: leave room for the floating header. */
  top?: boolean;
}) {
  return (
    <View
      style={[
        styles.section,
        { backgroundColor: alt ? colors.surfaceAlt : colors.surface },
        narrow && styles.sectionNarrow,
        top && { paddingTop: (narrow ? spacing.xxxl + 16 : spacing.section) + layout.nav },
      ]}
    >
      {glow ? <Glow preset={glow} /> : null}
      <View style={styles.sectionInner}>{children}</View>
    </View>
  );
}

function ExampleCard() {
  return (
    <Card glass style={styles.example}>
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
  const jobs = useJobs();
  const scroll = useScrollReporter();
  const seed = useSeed();
  const removeJob = useDeleteJob();
  const { adminKey } = useSession();
  const [editing, setEditing] = useState(false);
  const canEdit = !!adminKey && (jobs.data?.length ?? 0) > 0;

  async function deleteJob(id: string, title: string) {
    const ok = await confirmAsync(
      `Delete “${title}”?`,
      'The job, its candidates, interviewers, scores and report will be deleted for everyone. This can’t be undone.',
      'Delete job',
    );
    if (!ok) return;
    try {
      await removeJob.mutateAsync(id);
      if ((jobs.data?.length ?? 0) <= 1) setEditing(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        notify('Admin key needed', 'The saved admin key is missing or incorrect. Check it in Settings.');
      } else {
        notify('Could not delete', e instanceof Error ? e.message : 'Unknown error');
      }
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
      if (e instanceof ApiError && e.status === 401) {
        notify('Admin key needed', 'Enter the admin key in Settings first.');
        router.push('/settings');
      } else {
        notify('Could not create the demo', e instanceof Error ? e.message : 'Unknown error');
      }
    }
  }

  return (
    <ScrollView
      {...scroll}
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={[{ flexGrow: 1 }, narrow && { paddingBottom: layout.tabBar + layout.tabBarGap * 2 }]}
    >
      {/* Hero */}
      <Section narrow={narrow} glow="hero" top>
        <Appear style={styles.center}>
          <Text style={styles.eyebrow}>Fair hiring, by design</Text>
          <Text style={narrow ? styles.heroSmall : styles.hero} accessibilityRole="header">
            Judge the answer.{'\n'}Not the person.
          </Text>
          <Text style={[styles.lead, narrow && styles.leadNarrow]}>
            Score interview answers without knowing who wrote them. Then reveal the candidates and see what changed.
          </Text>
        </Appear>
        <Appear index={1} style={styles.ctas}>
          <Button title="Start live demo" onPress={() => startDemo(false)} loading={seed.isPending} />
          <Button title="Create a job" variant="glass" onPress={() => router.push('/jobs/new')} />
        </Appear>
        <Appear index={2} style={styles.center}>
          <TextLink title="See a finished example report" chevron onPress={() => startDemo(true)} />
        </Appear>
        <Appear index={3} style={styles.exampleWrap}>
          <ExampleCard />
        </Appear>
      </Section>

      {/* How it works */}
      <Section alt narrow={narrow} glow="section">
        <Appear style={styles.center}>
          <Text style={[styles.sectionTitle, narrow && styles.sectionTitleNarrow]} accessibilityRole="header">
            How it works.
          </Text>
          <Text style={[styles.lead, narrow && styles.leadNarrow]}>Three steps. One honest answer about bias.</Text>
        </Appear>
        <View style={styles.bento}>
          {STEPS.map((s, i) => (
            <Appear key={s.n} index={i} style={styles.tileWrap}>
              <Card glass onPress={() => router.push('/about')} accessibilityLabel={`${s.title} Learn more`} style={styles.tile}>
                <Text style={styles.tileNum}>{s.n}</Text>
                <Text style={styles.tileTitle}>{s.title}</Text>
                <Text style={styles.tileBody}>{s.body}</Text>
                <Text style={styles.tileMore}>Learn more ›</Text>
              </Card>
            </Appear>
          ))}
        </View>
      </Section>

      {/* Jobs */}
      <Section narrow={narrow}>
        <Appear style={styles.center}>
          <Text style={[styles.sectionTitle, narrow && styles.sectionTitleNarrow]} accessibilityRole="header">
            Your jobs.
          </Text>
          <Text style={[styles.lead, narrow && styles.leadNarrow]}>Pick up where your panel left off.</Text>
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
            <EmptyState title="No jobs yet" message="Start the live demo or create a job to begin." />
          ) : (
            <Appear index={1}>
              <Group style={styles.jobGroup}>
                {jobs.data?.map((job, i) => (
                  <Row
                    key={job.id}
                    first={i === 0}
                    chevron={!(editing && canEdit)}
                    onPress={() => (editing && canEdit ? deleteJob(job.id, job.title) : router.push(`/jobs/${job.id}`))}
                    accessibilityLabel={editing && canEdit ? `Delete job ${job.title}` : `Open job ${job.title}, ${job.stage}`}
                    right={
                      editing && canEdit ? (
                        <View style={styles.removePill}>
                          <Text style={styles.removeText}>Delete</Text>
                        </View>
                      ) : (
                        <StagePill stage={job.stage} />
                      )
                    }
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

      <Footer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { paddingVertical: spacing.section, paddingHorizontal: spacing.xxl, overflow: 'hidden' },
  sectionNarrow: { paddingVertical: spacing.xxxl + 16, paddingHorizontal: spacing.lg + 4 },
  sectionInner: { width: '100%', maxWidth: layout.wide, alignSelf: 'center', alignItems: 'center', gap: spacing.xl, zIndex: 1 },
  center: { alignItems: 'center', gap: spacing.md, maxWidth: layout.text },
  eyebrow: { ...type.lead, fontSize: 21, lineHeight: 25, fontWeight: '600', color: colors.accent, textAlign: 'center' },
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
  tile: { flexGrow: 1, borderRadius: radius.xl, padding: spacing.xxl, gap: spacing.sm, minHeight: 280, borderWidth: 0 },
  tileNum: { ...type.title1, fontSize: 40, lineHeight: 44, color: colors.accent, marginBottom: spacing.lg },
  tileTitle: { ...type.title2, color: colors.text },
  tileBody: { ...type.body, color: colors.textMuted },
  tileMore: { ...type.body, color: colors.accent, marginTop: 'auto', paddingTop: spacing.md },
  jobs: { width: '100%', maxWidth: 760, marginTop: spacing.lg },
  editRow: { alignItems: 'flex-end', marginBottom: spacing.sm },
  removePill: { backgroundColor: colors.dangerSoft, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: 6 },
  removeText: { ...type.footnote, fontWeight: '600', color: colors.dangerText },
  jobGroup: { backgroundColor: colors.surfaceAlt, borderWidth: 0 },
  jobTitle: { ...type.headline, color: colors.text },
  muted: { ...type.footnote, color: colors.textMuted, marginTop: 2 },
});
