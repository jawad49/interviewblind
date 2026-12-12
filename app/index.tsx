import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StagePill } from '../components/Badge';
import { Button } from '../components/Button';
import { Group, Row, SectionHeader } from '../components/List';
import { Screen } from '../components/Screen';
import { EmptyState, ErrorView, Loading } from '../components/States';
import { ApiError } from '../lib/api';
import { confirmAsync, notify } from '../lib/confirm';
import { Appear } from '../lib/motion';
import { useJobs, useSeed } from '../lib/queries';
import { colors, MIN_TOUCH, radius, shadow, spacing, type } from '../lib/theme';

const STEPS = [
  { n: '1', title: 'Score blind', body: 'Interviewers see a code like C-2741 and the written answers. No names, no universities.' },
  { n: '2', title: 'Reveal', body: 'The facilitator shows who the candidates are. Blind scores are locked.' },
  { n: '3', title: 'See what changed', body: 'Everyone scores again, and the report shows how knowing the person moved the scores.' },
];

function Mark() {
  return (
    <View style={styles.mark} accessibilityElementsHidden importantForAccessibility="no">
      <View style={styles.markBar} />
    </View>
  );
}

export default function Home() {
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const jobs = useJobs();
  const seed = useSeed();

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
    <Screen>
      <View style={styles.nav}>
        <View style={styles.brand}>
          <Mark />
          <Text style={styles.brandText}>InterviewBlind</Text>
        </View>
        <View style={styles.navLinks}>
          <NavLink label="About" onPress={() => router.push('/about')} />
          <NavLink label="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>

      <Appear style={[styles.hero, wide && styles.heroWide]}>
        <Text style={styles.eyebrow}>Fair hiring, by design</Text>
        <Text style={wide ? styles.heroTitle : styles.heroTitleSmall} accessibilityRole="header">
          Judge the answer,{'\n'}not the person.
        </Text>
        <Text style={styles.lede}>
          Interviewers score written answers without knowing who wrote them. Then you reveal the candidates and see how much the
          scores move.
        </Text>
        <View style={styles.ctas}>
          <Button title="Start live demo" size="large" onPress={() => startDemo(false)} loading={seed.isPending} />
          <Button title="Create a job" size="large" variant="secondary" onPress={() => router.push('/jobs/new')} />
        </View>
        <Pressable
          onPress={() => startDemo(true)}
          disabled={seed.isPending}
          accessibilityRole="button"
          accessibilityLabel="See a finished example report"
          style={styles.textLink}
        >
          <Text style={styles.textLinkText}>Or see a finished example report ›</Text>
        </Pressable>
      </Appear>

      <SectionHeader title="How it works" />
      <View style={styles.steps}>
        {STEPS.map((s, i) => (
          <Appear key={s.n} index={i + 1} style={styles.step}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>{s.n}</Text>
            </View>
            <Text style={styles.stepTitle}>{s.title}</Text>
            <Text style={styles.stepBody}>{s.body}</Text>
          </Appear>
        ))}
      </View>

      <SectionHeader title="Your jobs" />
      {jobs.isLoading ? (
        <Loading label="Loading jobs…" />
      ) : jobs.isError ? (
        <ErrorView error={jobs.error} onRetry={() => jobs.refetch()} />
      ) : jobs.data && jobs.data.length === 0 ? (
        <EmptyState title="No jobs yet" message="Start the live demo or create a job to begin." />
      ) : (
        <Appear index={2}>
          <Group>
            {jobs.data?.map((job, i) => (
              <Row
                key={job.id}
                first={i === 0}
                chevron
                onPress={() => router.push(`/jobs/${job.id}`)}
                accessibilityLabel={`Open job ${job.title}, ${job.stage}`}
                right={<StagePill stage={job.stage} />}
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
    </Screen>
  );
}

function NavLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.navLink,
        (hovered || pressed) && { backgroundColor: colors.tint },
      ]}
    >
      <Text style={styles.navLinkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -spacing.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  mark: { width: 28, height: 28, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  markBar: { width: 16, height: 5, borderRadius: 3, backgroundColor: colors.primarySoft },
  brandText: { ...type.headline, color: colors.text },
  navLinks: { flexDirection: 'row', gap: spacing.xs },
  navLink: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md + 2, borderRadius: radius.pill, justifyContent: 'center' },
  navLinkText: { ...type.subhead, fontWeight: '500', color: colors.text },
  hero: {
    gap: spacing.lg,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.lg + 6,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(194, 223, 227, 0.9)',
    marginTop: spacing.sm,
  },
  heroWide: { paddingVertical: spacing.xxxl + 16, paddingHorizontal: spacing.xxxl },
  eyebrow: { ...type.eyebrow, color: colors.textMuted },
  heroTitle: { ...type.hero, fontSize: 56, lineHeight: 60, letterSpacing: -1.8, color: colors.text },
  heroTitleSmall: { ...type.largeTitle, fontSize: 38, lineHeight: 42, letterSpacing: -1, color: colors.text },
  lede: { ...type.body, fontSize: 19, lineHeight: 28, color: colors.textMuted, maxWidth: 560 },
  ctas: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  textLink: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  textLinkText: { ...type.subhead, fontWeight: '600', color: colors.text },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md + 2 },
  step: {
    flexGrow: 1,
    flexBasis: 240,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.xl - 2,
    gap: spacing.sm,
    ...shadow,
  },
  stepNum: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  stepNumText: { ...type.footnote, fontWeight: '700', color: colors.primaryText },
  stepTitle: { ...type.headline, color: colors.text },
  stepBody: { ...type.subhead, color: colors.textMuted },
  jobTitle: { ...type.headline, color: colors.text },
  muted: { ...type.footnote, color: colors.textMuted },
});
