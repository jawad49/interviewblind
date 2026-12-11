import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { useCreateJob } from '../../lib/queries';
import { colors, font, spacing } from '../../lib/theme';
import { createJobSchema } from '../../shared/schemas';

const LEVELS = ['1', '2', '3', '4', '5'] as const;
type Level = (typeof LEVELS)[number];
const LEVEL_LABEL: Record<Level, string> = {
  '1': 'Level 1 (weakest answer)',
  '2': 'Level 2',
  '3': 'Level 3',
  '4': 'Level 4',
  '5': 'Level 5 (strongest answer)',
};

interface CriterionForm {
  key: number;
  name: string;
  description: string;
  weight: string;
  rubric: Record<Level, string>;
}
interface QuestionForm {
  key: number;
  prompt: string;
}

let nextKey = 1;
const newCriterion = (): CriterionForm => ({
  key: nextKey++,
  name: '',
  description: '',
  weight: '',
  rubric: { '1': '', '2': '', '3': '', '4': '', '5': '' },
});
const newQuestion = (): QuestionForm => ({ key: nextKey++, prompt: '' });

/** Turns a zod issue into a readable sentence. */
function describeIssue(path: PropertyKey[], message: string): string {
  const [section, index, field, level] = path;
  if (section === 'criteria' && typeof index === 'number') {
    const where = `Criterion ${index + 1}`;
    if (field === 'rubric') return `${where}, ${level ? `level ${String(level)}` : 'rubric'}: ${message}`;
    return `${where}${typeof field === 'string' ? ` ${field}` : ''}: ${message}`;
  }
  if (section === 'criteria') return message;
  if (section === 'questions' && typeof index === 'number') return `Question ${index + 1}: ${message}`;
  return `${String(section ?? 'Form')}: ${message}`;
}

export default function NewJob() {
  const create = useCreateJob();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [criteria, setCriteria] = useState<CriterionForm[]>(() => [newCriterion()]);
  const [questions, setQuestions] = useState<QuestionForm[]>(() => [newQuestion()]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const total = criteria.reduce((s, c) => s + (/^\d+$/.test(c.weight) ? Number(c.weight) : 0), 0);

  const parsed = createJobSchema.safeParse({
    title,
    description,
    criteria: criteria.map((c) => ({
      name: c.name,
      description: c.description,
      weight: /^\d+$/.test(c.weight) ? Number(c.weight) : Number.NaN,
      rubric: c.rubric,
    })),
    questions: questions.map((q) => ({ prompt: q.prompt })),
  });
  const firstIssue = parsed.success ? null : describeIssue(parsed.error.issues[0].path, parsed.error.issues[0].message);

  const patchCriterion = (key: number, patch: Partial<CriterionForm>) =>
    setCriteria((list) => list.map((c) => (c.key === key ? { ...c, ...patch } : c)));

  async function submit() {
    if (!parsed.success) return;
    setSubmitError(null);
    try {
      const { job } = await create.mutateAsync(parsed.data);
      router.replace(`/jobs/${job.id}`);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not create the job.');
    }
  }

  return (
    <Screen title="Create a job" subtitle="Define what you are hiring for and how every candidate will be scored.">
      <Card>
        <Text style={styles.h2}>Role</Text>
        <TextField label="Job title" value={title} onChangeText={setTitle} placeholder="e.g. Junior Data Analyst" maxLength={100} />
        <TextField label="Description (optional)" value={description} onChangeText={setDescription} multiline maxLength={1000} />
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={styles.h2}>Criteria</Text>
        <Text
          style={[styles.total, total === 100 ? { color: colors.successText } : { color: colors.dangerText }]}
          accessibilityLabel={`Weights total ${total} of 100`}
        >
          Weights total: {total} / 100
        </Text>
      </View>
      {criteria.map((c, i) => (
        <Card key={c.key}>
          <View style={styles.sectionHeader}>
            <Text style={styles.h3}>Criterion {i + 1}</Text>
            {criteria.length > 1 ? (
              <Button
                title="Remove"
                variant="ghost"
                accessibilityLabel={`Remove criterion ${i + 1}`}
                onPress={() => setCriteria((l) => l.filter((x) => x.key !== c.key))}
              />
            ) : null}
          </View>
          <TextField label="Name" value={c.name} onChangeText={(v) => patchCriterion(c.key, { name: v })} placeholder="e.g. Analytical Thinking" />
          <TextField label="What it measures (optional)" value={c.description} onChangeText={(v) => patchCriterion(c.key, { description: v })} maxLength={300} />
          <TextField
            label="Weight (%)"
            value={c.weight}
            onChangeText={(v) => patchCriterion(c.key, { weight: v.replace(/[^0-9]/g, '').slice(0, 3) })}
            keyboardType="number-pad"
            placeholder="e.g. 30"
          />
          <Text style={styles.label}>Scoring rubric: what each score means</Text>
          {LEVELS.map((lv) => (
            <TextField
              key={lv}
              label={LEVEL_LABEL[lv]}
              value={c.rubric[lv]}
              onChangeText={(v) => patchCriterion(c.key, { rubric: { ...c.rubric, [lv]: v } })}
              multiline
              maxLength={300}
            />
          ))}
        </Card>
      ))}
      {criteria.length < 8 ? (
        <Button title="+ Add criterion" variant="secondary" onPress={() => setCriteria((l) => [...l, newCriterion()])} />
      ) : null}

      <Text style={styles.h2}>Interview questions</Text>
      {questions.map((q, i) => (
        <Card key={q.key}>
          <View style={styles.sectionHeader}>
            <Text style={styles.h3}>Question {i + 1}</Text>
            {questions.length > 1 ? (
              <Button
                title="Remove"
                variant="ghost"
                accessibilityLabel={`Remove question ${i + 1}`}
                onPress={() => setQuestions((l) => l.filter((x) => x.key !== q.key))}
              />
            ) : null}
          </View>
          <TextField
            label="Question"
            value={q.prompt}
            onChangeText={(v) => setQuestions((l) => l.map((x) => (x.key === q.key ? { ...x, prompt: v } : x)))}
            multiline
            maxLength={500}
          />
        </Card>
      ))}
      {questions.length < 10 ? (
        <Button title="+ Add question" variant="secondary" onPress={() => setQuestions((l) => [...l, newQuestion()])} />
      ) : null}

      {firstIssue ? <Text style={styles.issue}>To finish: {firstIssue}</Text> : null}
      {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
      <Button title="Create job" onPress={submit} disabled={!parsed.success} loading={create.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  h3: { fontSize: font.md, fontWeight: '700', color: colors.text },
  label: { fontSize: font.sm, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  total: { fontSize: font.sm, fontWeight: '700' },
  issue: { fontSize: font.sm, color: colors.warningText },
  error: { fontSize: font.sm, color: colors.dangerText, fontWeight: '600' },
});
