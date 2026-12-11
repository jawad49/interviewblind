import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { EmptyState, ErrorView, Loading } from '../components/States';
import { TextField } from '../components/TextField';
import { ApiError, apiBase, apiBaseMissing } from '../lib/api';
import { confirmAsync, notify } from '../lib/confirm';
import { useInterviewers, useJobs, useReset } from '../lib/queries';
import { useSession } from '../lib/session';
import { colors, font, MIN_TOUCH, radius, spacing } from '../lib/theme';

function Choice({ label, selected, onPress, hint }: { label: string; selected: boolean; onPress: () => void; hint?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[styles.choice, selected && styles.choiceOn]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.choiceText, selected && { color: colors.primary }]}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {selected ? <Text style={styles.check}>✓</Text> : null}
    </Pressable>
  );
}

export default function Settings() {
  const params = useLocalSearchParams<{ jobId?: string }>();
  const { adminKey, setAdminKey, getInterviewerId, setInterviewerId } = useSession();
  const jobs = useJobs();
  const [pickedJobId, setPickedJobId] = useState<string | null>(typeof params.jobId === 'string' ? params.jobId : null);
  const jobId = pickedJobId ?? jobs.data?.[0]?.id ?? null;
  const interviewers = useInterviewers(jobId ?? undefined);
  const reset = useReset();
  const [keyInput, setKeyInput] = useState('');
  const meId = jobId ? getInterviewerId(jobId) : null;

  async function saveKey() {
    await setAdminKey(keyInput);
    setKeyInput('');
    notify('Saved', keyInput.trim() ? 'Admin key saved on this device.' : 'Admin key removed from this device.');
  }

  async function resetAll() {
    const ok = await confirmAsync(
      'Reset all data',
      'This permanently deletes every job, candidate and score. It cannot be undone.',
      'Delete everything',
    );
    if (!ok) return;
    try {
      await reset.mutateAsync();
      notify('Data reset', 'All jobs, candidates and scores were deleted.');
      router.replace('/');
    } catch (e) {
      notify(
        'Could not reset',
        e instanceof ApiError && e.status === 401 ? 'The admin key is missing or incorrect.' : e instanceof Error ? e.message : 'Unknown error',
      );
    }
  }

  return (
    <Screen title="Settings">
      <Card>
        <Text style={styles.h2}>Who are you?</Text>
        <Text style={styles.muted}>Pick a job, then pick your name. This is remembered on this device only.</Text>
        {jobs.isLoading ? (
          <Loading label="Loading jobs…" />
        ) : jobs.isError ? (
          <ErrorView error={jobs.error} onRetry={() => jobs.refetch()} />
        ) : !jobs.data || jobs.data.length === 0 ? (
          <EmptyState title="No jobs yet" message="Create a job or start the demo from the home screen first." />
        ) : (
          <>
            <Text style={styles.label}>Job</Text>
            {jobs.data.map((j) => (
              <Choice
                key={j.id}
                label={j.title}
                selected={j.id === jobId}
                onPress={() => setPickedJobId(j.id)}
                hint={j.stage === 'blind' ? 'Blind screening' : 'Identities revealed'}
              />
            ))}
            <Text style={styles.label}>I am interviewer</Text>
            {interviewers.isLoading ? (
              <Loading label="Loading interviewers…" />
            ) : interviewers.isError ? (
              <ErrorView error={interviewers.error} onRetry={() => interviewers.refetch()} />
            ) : interviewers.data && interviewers.data.length === 0 ? (
              <Text style={styles.muted}>This job has no interviewers yet. Add some from the job screen.</Text>
            ) : (
              interviewers.data?.map((i) => (
                <Choice
                  key={i.id}
                  label={i.name}
                  selected={i.id === meId}
                  onPress={() => jobId && setInterviewerId(jobId, i.id)}
                />
              ))
            )}
            {meId ? <Badge label="Identity saved for this job" tone="success" /> : null}
          </>
        )}
      </Card>

      <Card>
        <Text style={styles.h2}>Admin key</Text>
        <Text style={styles.muted}>
          The facilitator needs this to start the demo, reveal identities and reset data. Saved on this device only.
        </Text>
        {adminKey ? <Badge label="Admin key saved" tone="success" /> : <Badge label="No admin key saved" tone="warning" />}
        <TextField
          label={adminKey ? 'Replace admin key' : 'Admin key'}
          value={keyInput}
          onChangeText={setKeyInput}
          secureTextEntry
          autoCapitalize="none"
          placeholder="Paste the admin key"
        />
        <View style={styles.row}>
          <Button title="Save key" onPress={saveKey} disabled={keyInput.trim().length === 0} />
          {adminKey ? <Button title="Remove key" variant="secondary" onPress={() => setAdminKey(null)} /> : null}
        </View>
      </Card>

      <Card>
        <Text style={styles.h2}>Connection</Text>
        <Text style={styles.muted}>API address: {apiBase}</Text>
        {apiBaseMissing && Platform.OS !== 'web' ? (
          <Text style={styles.warn}>
            EXPO_PUBLIC_API_URL is not set. On a phone the app cannot reach the API until it points at your Vercel URL.
          </Text>
        ) : null}
      </Card>

      <Card style={styles.danger}>
        <Text style={[styles.h2, { color: colors.dangerText }]}>Danger zone</Text>
        <Text style={styles.muted}>Deletes every job, candidate and score. Requires the admin key.</Text>
        <Button title="Reset all data" variant="danger" onPress={resetAll} loading={reset.isPending} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  muted: { fontSize: font.sm, color: colors.textMuted },
  label: { fontSize: font.sm, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
  hint: { fontSize: font.xs, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  choice: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
  },
  choiceOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  choiceText: { fontSize: font.md, color: colors.text, fontWeight: '600' },
  check: { fontSize: font.lg, color: colors.primary, fontWeight: '700' },
  warn: { fontSize: font.sm, color: colors.warningText },
  danger: { borderColor: colors.danger },
});
