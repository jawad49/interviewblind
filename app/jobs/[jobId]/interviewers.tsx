import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { EmptyState, ErrorView, Loading } from '../../../components/States';
import { TextField } from '../../../components/TextField';
import { useCreateInterviewer, useInterviewers } from '../../../lib/queries';
import { useSession } from '../../../lib/session';
import { colors, font, spacing } from '../../../lib/theme';

export default function Interviewers() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const { getInterviewerId, setInterviewerId } = useSession();
  const list = useInterviewers(jobId);
  const add = useCreateInterviewer(jobId);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const meId = getInterviewerId(jobId);

  async function addInterviewer() {
    setError(null);
    try {
      await add.mutateAsync({ jobId, name });
      setName('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the interviewer.');
    }
  }

  return (
    <Screen title="Interviewers" subtitle="The panel that scores candidates for this job.">
      <Stack.Screen options={{ title: 'Interviewers' }} />
      {list.isLoading ? (
        <Loading label="Loading interviewers…" />
      ) : list.isError ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.data && list.data.length === 0 ? (
        <EmptyState title="No interviewers yet" message="Add the people who will score candidates." />
      ) : (
        list.data?.map((i) => (
          <Card key={i.id}>
            <View style={styles.row}>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text style={styles.name}>{i.name}</Text>
                {i.id === meId ? <Badge label="This is you" tone="success" /> : null}
              </View>
              {i.id === meId ? (
                <Button title="Not me" variant="ghost" onPress={() => setInterviewerId(jobId, null)} />
              ) : (
                <Button title="Set as me" variant="secondary" onPress={() => setInterviewerId(jobId, i.id)} accessibilityLabel={`Set ${i.name} as me`} />
              )}
            </View>
          </Card>
        ))
      )}

      <Card>
        <Text style={styles.h2}>Add an interviewer</Text>
        <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Pat Lee" maxLength={60} error={error} autoCapitalize="words" />
        <Button title="Add interviewer" onPress={addInterviewer} disabled={name.trim().length < 2} loading={add.isPending} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { fontSize: font.md, fontWeight: '700', color: colors.text },
  h2: { fontSize: font.lg, fontWeight: '700', color: colors.text },
});
