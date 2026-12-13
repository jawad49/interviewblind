import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Group, Row } from '../../../components/List';
import { TextLink } from '../../../components/TextLink';
import { Screen } from '../../../components/Screen';
import { EmptyState, ErrorView, SkeletonList } from '../../../components/States';
import { TextField } from '../../../components/TextField';
import { ApiError } from '../../../lib/api';
import { notify } from '../../../lib/confirm';
import { useCreateInterviewer, useDeleteInterviewer, useInterviewers, useJob } from '../../../lib/queries';
import { useSession } from '../../../lib/session';
import { colors, spacing, type } from '../../../lib/theme';

export default function Interviewers() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const { getInterviewerId, setInterviewerId, adminKey } = useSession();
  const job = useJob(jobId);
  const remove = useDeleteInterviewer(jobId);
  const list = useInterviewers(jobId);
  const add = useCreateInterviewer(jobId);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const meId = getInterviewerId(jobId);
  const blind = job.data?.job.stage === 'blind';
  const canRemove = !!adminKey && blind;
  const [editing, setEditing] = useState(false);
  const deleting = editing && canRemove;

  async function removeInterviewer(id: string, who: string, animateOut?: () => Promise<void>): Promise<boolean> {
    // Tapping the red button is the confirmation, as in iOS: no dialog.
    await animateOut?.();
    try {
      await remove.mutateAsync(id);
      if (id === meId) setInterviewerId(jobId, null);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        notify('Admin key needed', 'The saved admin key is missing or incorrect. Check it in Settings.');
      } else {
        notify('Could not remove', e instanceof Error ? e.message : 'Unknown error');
      }
      return false;
    }
  }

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
    <Screen
      back={{ label: 'Back to job', href: `/jobs/${jobId}` }}
      title="Interviewers"
      subtitle={
        canRemove
          ? 'The panel that scores candidates for this job. Admin mode: you can remove interviewers until identities are revealed.'
          : 'The panel that scores candidates for this job.'
      }
    >
      <Stack.Screen options={{ title: 'Interviewers' }} />
      {list.isLoading ? (
        <SkeletonList rows={3} label="Loading interviewers…" />
      ) : list.isError ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.data && list.data.length === 0 ? (
        <EmptyState title="No interviewers yet" message="Add the people who will score candidates." />
      ) : (
        <View>
          {canRemove ? (
            <View style={styles.editRow}>
              <TextLink
                title={editing ? 'Done' : 'Edit'}
                onPress={() => setEditing((v) => !v)}
                accessibilityLabel={editing ? 'Done removing interviewers' : 'Remove interviewers'}
              />
            </View>
          ) : null}
          <Group>
            {list.data?.map((i, idx) => (
              <Row
                key={i.id}
                first={idx === 0}
                onDelete={deleting ? (out) => removeInterviewer(i.id, i.name, out) : undefined}
                deleteLabel={`Remove ${i.name}`}
                right={
                  deleting ? null : i.id === meId ? (
                    <Button title="Not me" variant="ghost" onPress={() => setInterviewerId(jobId, null)} />
                  ) : (
                    <Button
                      title="Set as me"
                      variant="secondary"
                      onPress={() => setInterviewerId(jobId, i.id)}
                      accessibilityLabel={`Set ${i.name} as me`}
                    />
                  )
                }
              >
                <Text style={styles.name}>{i.name}</Text>
                {i.id === meId ? <Badge label="This is you" tone="success" /> : null}
              </Row>
            ))}
          </Group>
        </View>
      )}

      {job.data && !blind ? (
        // Someone who joins now has no blind scores, so their scores couldn't show a change.
        <Text style={styles.note}>The panel is fixed now that identities are revealed: new interviewers would have no blind scores to compare with.</Text>
      ) : (
        <Card>
          <Text style={styles.h2}>Add an interviewer</Text>
          <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Pat Lee" maxLength={60} error={error} autoCapitalize="words" />
          <Button title="Add interviewer" onPress={addInterviewer} disabled={name.trim().length < 2} loading={add.isPending} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  editRow: { alignItems: 'flex-end', marginBottom: spacing.sm },
  name: { ...type.headline, color: colors.text },
  h2: { ...type.title3, color: colors.text },
  note: { ...type.subhead, color: colors.textMuted, marginTop: spacing.md },
});
