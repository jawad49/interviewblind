import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../../../../components/Avatar';
import { Badge, StagePill } from '../../../../components/Badge';
import { Button } from '../../../../components/Button';
import { Card } from '../../../../components/Card';
import { ScoreSelector } from '../../../../components/ScoreSelector';
import { Screen } from '../../../../components/Screen';
import { EmptyState, ErrorView, Loading } from '../../../../components/States';
import { TextField } from '../../../../components/TextField';
import { notify } from '../../../../lib/confirm';
import { useCandidate, useEvaluations, useJob, useSubmitEvaluation } from '../../../../lib/queries';
import { useSession } from '../../../../lib/session';
import { colors, spacing, type } from '../../../../lib/theme';
import type { CandidateDetailResponse, Evaluation, Interviewer, JobDetail, Stage } from '../../../../shared/types';

interface Entry {
  score: number | null;
  justification: string;
}

export default function Evaluate() {
  const { jobId, candidateId } = useLocalSearchParams<{ jobId: string; candidateId: string }>();
  const { getInterviewerId } = useSession();
  const job = useJob(jobId);
  const cand = useCandidate(candidateId);
  const meId = getInterviewerId(jobId);
  const me = job.data?.interviewers.find((i) => i.id === meId) ?? null;
  const stage = job.data?.job.stage;
  const mine = useEvaluations(stage && me ? jobId : undefined, { interviewerId: me?.id ?? null, phase: stage ?? null });

  if (job.isLoading || cand.isLoading) return <Loading label="Loading…" />;
  if (job.isError) return <ErrorView error={job.error} onRetry={() => job.refetch()} />;
  if (cand.isError) return <ErrorView error={cand.error} onRetry={() => cand.refetch()} />;
  if (!job.data || !cand.data || !stage) return <Loading label="Loading…" />;
  if (!me) {
    return (
      <EmptyState
        title="Choose who you are first"
        message="Pick your name so your scores are saved under the right interviewer."
        action={<Button title="Choose in Settings" onPress={() => router.replace(`/settings?jobId=${jobId}`)} />}
      />
    );
  }
  if (mine.isLoading) return <Loading label="Loading your scores…" />;
  const existing = (mine.data ?? []).find((e) => e.candidateId === candidateId) ?? null;
  return (
    <EvaluateForm
      key={`${candidateId}-${stage}-${me.id}`}
      jobId={jobId}
      candidateId={candidateId}
      me={me}
      stage={stage}
      jobData={job.data}
      candData={cand.data}
      existing={existing}
    />
  );
}

interface FormProps {
  jobId: string;
  candidateId: string;
  me: Interviewer;
  stage: Stage;
  jobData: JobDetail;
  candData: CandidateDetailResponse;
  existing: Evaluation | null;
}

/** Mounted once the saved scores are known, so it can start from them directly. */
function EvaluateForm({ jobId, candidateId, me, stage, jobData, candData, existing }: FormProps) {
  const submit = useSubmitEvaluation(jobId);
  const [entries, setEntries] = useState<Record<string, Entry>>(() => {
    const init: Record<string, Entry> = {};
    for (const sc of existing?.scores ?? []) init[sc.criterionId] = { score: sc.score, justification: sc.justification };
    return init;
  });
  const [notes, setNotes] = useState(existing?.overallNotes ?? '');
  const [error, setError] = useState<string | null>(null);
  const cand = { data: candData };

  const candidate = candData.candidate;
  const criteria = jobData.criteria;
  const blind = stage === 'blind';
  const ready = criteria.every((c) => {
    const e = entries[c.id];
    return e && e.score !== null && e.justification.trim().length >= 10;
  });

  const patch = (id: string, p: Partial<Entry>) =>
    setEntries((m) => ({ ...m, [id]: { ...(m[id] ?? { score: null, justification: '' }), ...p } }));

  async function save() {
    if (!ready) return;
    setError(null);
    try {
      await submit.mutateAsync({
        candidateId,
        interviewerId: me.id,
        phase: stage,
        overallNotes: notes,
        scores: criteria.map((c) => ({
          criterionId: c.id,
          score: entries[c.id]!.score!,
          justification: entries[c.id]!.justification.trim(),
        })),
      });
      notify('Saved', `Your ${stage} scores for ${candidate.anonCode} were saved.`);
      if (router.canGoBack()) router.back();
      else router.replace(`/jobs/${jobId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your scores.');
    }
  }

  return (
    <Screen back={{ label: 'All candidates', href: `/jobs/${jobId}` }}>
      <Stack.Screen options={{ title: candidate.anonCode }} />
      <View style={styles.head}>
        {candidate.revealed ? <Avatar revealed name={candidate.fullName} color={candidate.avatarColor} /> : <Avatar revealed={false} />}
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={styles.title} accessibilityRole="header">
            {candidate.anonCode}
          </Text>
          <Text style={styles.muted}>
            Scoring as {me.name} · {blind ? 'blind' : 'revealed'} phase
          </Text>
        </View>
        <StagePill stage={stage} />
      </View>

      {candidate.revealed ? (
        <Card>
          <Text style={styles.name}>{candidate.fullName}</Text>
          <Text style={styles.muted}>{candidate.gender}</Text>
          <Text style={styles.muted}>{candidate.university}</Text>
          <Badge label={candidate.universityTier === 'elite' ? 'Elite university' : 'Standard university'} tone={candidate.universityTier} />
          {candidate.background ? <Text style={styles.muted}>{candidate.background}</Text> : null}
        </Card>
      ) : null}

      <Text style={styles.h2}>Answers</Text>
      {cand.data.answers.map((a, i) => (
        <Card key={a.questionId}>
          <Text style={styles.q}>
            Q{i + 1}. {a.prompt}
          </Text>
          <Text style={styles.answer}>{a.answerText}</Text>
        </Card>
      ))}

      <Text style={styles.h2}>Your scores</Text>
      {criteria.map((c) => {
        const e = entries[c.id];
        return (
          <Card key={c.id}>
            <Text style={styles.q}>
              {c.name} <Text style={styles.muted}>({c.weight}%)</Text>
            </Text>
            {c.description ? <Text style={styles.muted}>{c.description}</Text> : null}
            <ScoreSelector value={e?.score ?? null} onChange={(n) => patch(c.id, { score: n })} rubric={c.rubric} criterionName={c.name} />
            <TextField
              label="Justification (cite the answer)"
              value={e?.justification ?? ''}
              onChangeText={(v) => patch(c.id, { justification: v })}
              multiline
              maxLength={1000}
              minLength={10}
            />
          </Card>
        );
      })}

      <TextField label="Overall notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={1000} />
      {!ready ? <Text style={styles.issue}>Give every criterion a score and a justification of at least 10 characters.</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Save scores" onPress={save} disabled={!ready} loading={submit.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { ...type.title1, color: colors.text },
  name: { ...type.headline, color: colors.text },
  h2: { ...type.title3, color: colors.text },
  q: { ...type.headline, color: colors.text },
  answer: { ...type.body, color: colors.text },
  muted: { ...type.subhead, color: colors.textMuted, fontWeight: '400' },
  issue: { ...type.subhead, color: colors.warningText },
  error: { ...type.subhead, color: colors.dangerText, fontWeight: '600' },
});
