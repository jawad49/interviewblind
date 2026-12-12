import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { EmptyState, ErrorView, SkeletonList } from '../components/States';
import { TextField } from '../components/TextField';
import { api, ApiError, apiBase, apiBaseMissing } from '../lib/api';
import { confirmAsync, notify } from '../lib/confirm';
import { useInterviewers, useJobs, useReset } from '../lib/queries';
import { useSession } from '../lib/session';
import { colors, MIN_TOUCH, radius, spacing, type } from '../lib/theme';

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
  const [keyError, setKeyError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const meId = jobId ? getInterviewerId(jobId) : null;
  const adminOn = !!adminKey;

  async function turnOnAdmin() {
    const key = keyInput.trim();
    if (!key) return;
    setKeyError(null);
    setChecking(true);
    try {
      // Check the key with the server first, so admin mode never turns on with a wrong key.
      const res = await api<{ admin?: boolean }>('/health', { adminKey: key });
      if (!res.admin) {
        setKeyError('That admin key isn’t right. Check it and try again.');
        return;
      }
      await setAdminKey(key);
      setKeyInput('');
    } catch (e) {
      setKeyError(e instanceof Error ? e.message : 'Could not check the key.');
    } finally {
      setChecking(false);
    }
  }

  async function turnOffAdmin() {
    const ok = await confirmAsync('Turn off admin mode', 'The admin key will be removed from this device.', 'Turn off');
    if (ok) await setAdminKey(null);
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
        e instanceof ApiError && e.status === 401
          ? 'The admin key is missing or incorrect.'
          : e instanceof Error
            ? e.message
            : 'Unknown error',
      );
    }
  }

  return (
    <Screen title="Settings" subtitle="Choose who you are, and turn on admin mode if you’re running the session.">
      <Card>
        <Text style={styles.h2}>Who are you?</Text>
        <Text style={styles.muted}>Pick a job, then pick your name. This is remembered on this device only.</Text>
        {jobs.isLoading ? (
          <SkeletonList rows={3} label="Loading jobs…" />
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
              <SkeletonList rows={3} label="Loading interviewers…" />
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

      <Card style={adminOn ? styles.adminOn : null}>
        <View style={styles.adminHead}>
          <Text style={styles.h2}>Admin mode</Text>
          <View style={[styles.status, adminOn ? styles.statusOn : styles.statusOff]}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: adminOn ? colors.success : colors.textFaint,
                },
              ]}
            />
            <Text style={[styles.statusText, { color: adminOn ? colors.successText : colors.textMuted }]}>
              {adminOn ? 'On' : 'Off'}
            </Text>
          </View>
        </View>
        <Text style={styles.muted}>
          For the facilitator running the session. Turn it on with the admin key; it stays on for this device only.
        </Text>
        <View style={styles.unlocks}>
          {[
            'Start the live demo and the example report',
            'Reveal identities once everyone has scored',
            'Remove candidates and interviewers while a job is blind',
            'Reset all data',
          ].map((t) => (
            <View key={t} style={styles.unlock}>
              <Text style={[styles.unlockMark, adminOn && { color: colors.success }]}>{adminOn ? '✓' : '·'}</Text>
              <Text style={styles.unlockText}>{t}</Text>
            </View>
          ))}
        </View>
        {adminOn ? (
          <Button title="Turn off admin mode" variant="secondary" onPress={turnOffAdmin} />
        ) : (
          <>
            <TextField
              label="Admin key"
              value={keyInput}
              onChangeText={(v) => {
                setKeyInput(v);
                setKeyError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Paste the admin key"
              error={keyError}
            />
            <Button title="Turn on admin mode" onPress={turnOnAdmin} disabled={keyInput.trim().length === 0} loading={checking} />
          </>
        )}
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

      {adminOn ? (
        <Card style={styles.danger}>
          <Text style={[styles.h2, { color: colors.dangerText }]}>Danger zone</Text>
          <Text style={styles.muted}>Deletes every job, candidate and score, for everyone. This can’t be undone.</Text>
          <Button title="Reset all data" variant="danger" onPress={resetAll} loading={reset.isPending} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { ...type.title3, color: colors.text },
  muted: { ...type.subhead, color: colors.textMuted },
  label: {
    ...type.footnote,
    fontWeight: '600',
    color: colors.text,
    marginTop: spacing.sm,
  },
  hint: { ...type.caption, color: colors.textMuted },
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
  choiceOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  choiceText: { ...type.callout, color: colors.text, fontWeight: '600' },
  check: { ...type.title3, color: colors.primary },
  warn: { ...type.subhead, color: colors.warningText },
  danger: { borderColor: colors.danger },
  adminOn: { borderColor: colors.success },
  adminHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  statusOn: { backgroundColor: colors.successSoft },
  statusOff: { backgroundColor: colors.blindSoft },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { ...type.footnote, fontWeight: '600' },
  unlocks: { gap: spacing.xs, marginVertical: spacing.xs },
  unlock: { flexDirection: 'row', gap: spacing.sm },
  unlockMark: {
    ...type.subhead,
    width: 14,
    fontWeight: '700',
    color: colors.textFaint,
  },
  unlockText: { ...type.subhead, color: colors.text, flex: 1 },
});
