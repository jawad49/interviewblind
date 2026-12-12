import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../../components/Button';
import { Card } from '../../../../components/Card';
import { Screen } from '../../../../components/Screen';
import { EmptyState, ErrorView, Loading } from '../../../../components/States';
import { TextField } from '../../../../components/TextField';
import { notify } from '../../../../lib/confirm';
import { useCreateCandidate, useJob } from '../../../../lib/queries';
import { colors, MIN_TOUCH, radius, spacing, type } from '../../../../lib/theme';
import { createCandidateSchema } from '../../../../shared/schemas';

const GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
const TIERS = [
  { value: 'elite', label: 'Elite university' },
  { value: 'standard', label: 'Standard university' },
] as const;

function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | '';
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${o.label}`}
              accessibilityState={{ selected: on }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && { color: colors.primaryText }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function NewCandidate() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const job = useJob(jobId);
  const create = useCreateCandidate(jobId);
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<string>('');
  const [university, setUniversity] = useState('');
  const [tier, setTier] = useState<'elite' | 'standard' | ''>('');
  const [background, setBackground] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  if (job.isLoading) return <Loading label="Loading job…" />;
  if (job.isError) return <ErrorView error={job.error} onRetry={() => job.refetch()} />;
  if (!job.data) return <Loading label="Loading job…" />;

  if (job.data.job.stage !== 'blind') {
    return (
      <EmptyState
        title="Blind screening is over"
        message="Candidates can only be added during blind screening."
        action={<Button title="Back to job" onPress={() => router.back()} />}
      />
    );
  }

  const parsed = createCandidateSchema.safeParse({
    jobId,
    fullName,
    gender,
    university,
    universityTier: tier,
    background,
    answers: job.data.questions.map((q) => ({ questionId: q.id, answerText: answers[q.id] ?? '' })),
  });

  async function submit() {
    if (!parsed.success) return;
    setError(null);
    try {
      const res = await create.mutateAsync(parsed.data);
      notify('Candidate added', `Added as ${res.anonCode}`);
      if (router.canGoBack()) router.back();
      else router.replace(`/jobs/${jobId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the candidate.');
    }
  }

  return (
    <Screen
      back={{ label: 'Back to job', href: `/jobs/${jobId}` }}
      title="Add candidate"
      subtitle="These details stay hidden from interviewers until identities are revealed. Interviewers only see the anonymous code and the written answers."
    >
      <Stack.Screen options={{ title: 'Add candidate' }} />
      <Card>
        <Text style={styles.h2}>Identity (hidden during screening)</Text>
        <TextField label="Full name" value={fullName} onChangeText={setFullName} maxLength={100} autoCapitalize="words" />
        <Chips label="Gender" options={GENDERS.map((g) => ({ value: g, label: g }))} value={gender} onChange={setGender} />
        <TextField label="University" value={university} onChangeText={setUniversity} maxLength={120} autoCapitalize="words" />
        <Chips label="University tier" options={TIERS} value={tier} onChange={setTier} />
        <TextField label="Background (optional)" value={background} onChangeText={setBackground} multiline maxLength={500} />
      </Card>

      <Text style={styles.h2}>Written answers</Text>
      {job.data.questions.map((q, i) => (
        <Card key={q.id}>
          <Text style={styles.q}>
            Q{i + 1}. {q.prompt}
          </Text>
          <TextField
            label="Answer"
            value={answers[q.id] ?? ''}
            onChangeText={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
            multiline
            maxLength={3000}
            minLength={20}
          />
        </Card>
      ))}

      {!parsed.success ? (
        <Text style={styles.issue}>Fill in every field. Each answer needs at least 20 characters.</Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Add candidate" onPress={submit} disabled={!parsed.success} loading={create.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { ...type.title3, color: colors.text },
  q: { ...type.headline, color: colors.text },
  label: { ...type.footnote, fontWeight: '600', color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...type.subhead, fontWeight: '600', color: colors.text },
  issue: { ...type.subhead, color: colors.warningText },
  error: { ...type.subhead, color: colors.dangerText, fontWeight: '600' },
});
