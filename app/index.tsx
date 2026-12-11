import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { EmptyState, ErrorView, Loading } from '../components/States';
import { ApiError } from '../lib/api';
import { confirmAsync, notify } from '../lib/confirm';
import { useJobs, useSeed } from '../lib/queries';
import { colors, font, spacing } from '../lib/theme';

const FEATURES = [
  'Candidate names, photos, gender and university stay hidden during screening.',
  'Every interviewer scores against the same job-related rubric, with written evidence.',
  'A bias-awareness report shows how scores change once identities are revealed.',
];

export default function Home() {
  const jobs = useJobs();
  const seed = useSeed();

  async function startDemo(withScores: boolean) {
    const ok = await confirmAsync(
      withScores ? 'Load sample scores' : 'Start demo',
      withScores
        ? 'Create a demo job with 3 fictional candidates and pre-filled scores?'
        : 'Create a fresh demo job with 3 fictional candidates?',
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
      <View style={styles.hero}>
        <Text style={styles.logo} accessibilityRole="header">
          InterviewBlind
        </Text>
        <Text style={styles.tagline}>Judge the answer, not the person.</Text>
        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f} style={styles.featureRow}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.feature}>{f}</Text>
            </View>
          ))}
        </View>
        <View style={styles.actions}>
          <Button title="Start live demo" onPress={() => startDemo(false)} loading={seed.isPending} />
          <Button title="Create a job" variant="secondary" onPress={() => router.push('/jobs/new')} />
        </View>
        <View style={styles.links}>
          <Button
            title="Load demo with sample scores"
            variant="ghost"
            onPress={() => startDemo(true)}
            disabled={seed.isPending}
          />
          <Button title="Settings" variant="ghost" onPress={() => router.push('/settings')} />
          <Button title="About" variant="ghost" onPress={() => router.push('/about')} />
        </View>
      </View>

      <Text style={styles.h2} accessibilityRole="header">
        Jobs
      </Text>
      {jobs.isLoading ? (
        <Loading label="Loading jobs…" />
      ) : jobs.isError ? (
        <ErrorView error={jobs.error} onRetry={() => jobs.refetch()} />
      ) : jobs.data && jobs.data.length === 0 ? (
        <EmptyState title="No jobs yet" message="Start the live demo or create your own job to begin." />
      ) : (
        jobs.data?.map((job) => (
          <Pressable
            key={job.id}
            onPress={() => router.push(`/jobs/${job.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`Open job ${job.title}, ${job.stage}`}
          >
            <Card>
              <View style={styles.jobHeader}>
                <Text style={styles.jobTitle}>{job.title}</Text>
                <Badge
                  label={job.stage === 'blind' ? '🔒 BLIND' : '👁 REVEALED'}
                  tone={job.stage === 'blind' ? 'blind' : 'revealed'}
                />
              </View>
              <Text style={styles.muted}>
                {job.candidateCount} candidate{job.candidateCount === 1 ? '' : 's'} · {job.interviewerCount} interviewer
                {job.interviewerCount === 1 ? '' : 's'}
              </Text>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.md, paddingVertical: spacing.md },
  logo: { fontSize: font.xxl, fontWeight: '800', color: colors.primary },
  tagline: { fontSize: font.lg, color: colors.text, fontWeight: '600' },
  features: { gap: spacing.sm },
  featureRow: { flexDirection: 'row', gap: spacing.sm },
  bullet: { fontSize: font.md, color: colors.primary },
  feature: { flex: 1, fontSize: font.md, color: colors.textMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  jobHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  jobTitle: { flex: 1, fontSize: font.md, fontWeight: '700', color: colors.text },
  muted: { fontSize: font.sm, color: colors.textMuted },
});
