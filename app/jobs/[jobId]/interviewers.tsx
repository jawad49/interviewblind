import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NewAccountForm, Segmented, TempPasswordNotice, type Created } from '../../../components/AccountForms';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Group, Row } from '../../../components/List';
import { TextLink } from '../../../components/TextLink';
import { Screen } from '../../../components/Screen';
import { EmptyState, ErrorView, SkeletonList } from '../../../components/States';
import { notify } from '../../../lib/confirm';
import { useAccounts, useCreateInterviewer, useDeleteInterviewer, useInterviewers, useJob, useLinkInterviewer } from '../../../lib/queries';
import { useSession } from '../../../lib/session';
import { colors, spacing, type } from '../../../lib/theme';
import type { Interviewer } from '../../../shared/types';

/**
 * Picks the account for a panel seat: someone who already has an account, or a new one
 * (whose temporary password is then shown once).
 */
function AccountPicker({ takenUserIds, verb, onPick, onCreated, onCancel }: {
  takenUserIds: Set<string>;
  verb: string;
  onPick: (userId: string) => Promise<void>;
  onCreated: (c: Created) => Promise<void>;
  onCancel?: () => void;
}) {
  const accounts = useAccounts();
  const free = (accounts.data ?? []).filter((a) => !takenUserIds.has(a.id));
  const [tab, setTab] = useState<'existing' | 'new'>('new');
  const [busyId, setBusyId] = useState<string | null>(null);
  const showTabs = free.length > 0;

  async function pick(id: string) {
    setBusyId(id);
    try {
      await onPick(id);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={styles.picker}>
      {showTabs ? (
        <Segmented
          label="Whose account"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'new', label: 'New person' },
            { value: 'existing', label: 'Existing account' },
          ]}
        />
      ) : null}
      {tab === 'existing' && showTabs ? (
        <Group>
          {free.map((a, idx) => (
            <Row
              key={a.id}
              first={idx === 0}
              right={<Button title={verb} variant="secondary" onPress={() => pick(a.id)} loading={busyId === a.id} accessibilityLabel={`${verb} ${a.displayName}`} />}
            >
              <Text style={styles.name}>{a.displayName}</Text>
              <Text style={styles.muted}>
                {a.username}
                {a.role === 'admin' ? ' · Admin' : ''}
              </Text>
            </Row>
          ))}
        </Group>
      ) : (
        <NewAccountForm fixedRole="interviewer" submitLabel={`Create account and ${verb.toLowerCase()}`} onCreated={onCreated} />
      )}
      {onCancel ? <Button title="Cancel" variant="ghost" onPress={onCancel} /> : null}
    </View>
  );
}

export default function Interviewers() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const { isAdmin, seatFor, refresh } = useSession();
  const job = useJob(jobId);
  const list = useInterviewers(jobId);
  const add = useCreateInterviewer(jobId);
  const link = useLinkInterviewer(jobId);
  const remove = useDeleteInterviewer(jobId);
  const [shown, setShown] = useState<(Created & { name: string }) | null>(null);
  const [linking, setLinking] = useState<Interviewer | null>(null);
  const [editing, setEditing] = useState(false);

  const meId = seatFor(jobId);
  const blind = job.data?.job.stage === 'blind';
  const canRemove = isAdmin && blind;
  const deleting = editing && canRemove;
  const takenUserIds = new Set((list.data ?? []).map((i) => i.userId).filter((x): x is string => !!x));

  async function removeInterviewer(id: string, animateOut?: () => Promise<void>): Promise<boolean> {
    // Tapping the red button is the confirmation, as in iOS: no dialog.
    await animateOut?.();
    try {
      await remove.mutateAsync(id);
      if ((list.data?.length ?? 0) <= 1) setEditing(false);
      return true;
    } catch (e) {
      notify('Could not remove', e instanceof Error ? e.message : 'Unknown error');
      return false;
    }
  }

  async function addToPanel(userId: string) {
    try {
      await add.mutateAsync({ jobId, userId });
      void refresh(); // the admin may have added themselves
    } catch (e) {
      notify('Could not add to the panel', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  async function linkSeat(seat: Interviewer, userId: string) {
    try {
      await link.mutateAsync({ interviewerId: seat.id, userId });
      setLinking(null);
      void refresh();
    } catch (e) {
      notify('Could not link the account', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  const subtitle = isAdmin
    ? 'The panel that scores candidates for this job. Each person signs in with their own account and can only score as themselves.'
    : 'The panel that scores candidates for this job.';

  return (
    <Screen back={{ label: 'Back to job', href: `/jobs/${jobId}` }} title="Interviewers" subtitle={subtitle}>
      <Stack.Screen options={{ title: 'Interviewers' }} />

      {list.isLoading ? (
        <SkeletonList rows={3} label="Loading interviewers…" />
      ) : list.isError ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.data && list.data.length === 0 ? (
        <EmptyState title="No interviewers yet" message={isAdmin ? 'Add the people who will score candidates.' : 'The admin hasn’t added the panel yet.'} />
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
                onDelete={deleting ? (out) => removeInterviewer(i.id, out) : undefined}
                deleteLabel={`Remove ${i.name}`}
                right={
                  !deleting && isAdmin && !i.userId ? (
                    <Button title="Give a login" variant="secondary" onPress={() => setLinking(i)} accessibilityLabel={`Give ${i.name} a login`} />
                  ) : null
                }
              >
                <Text style={styles.name}>{i.name}</Text>
                {isAdmin ? <Text style={styles.muted}>{i.username ? `Signs in as ${i.username}` : 'No account yet: can’t sign in to score'}</Text> : null}
                {i.id === meId ? <Badge label="This is you" tone="success" /> : null}
              </Row>
            ))}
          </Group>
        </View>
      )}

      {/* Shown next to the form that made it, so it isn't missed on a phone. */}
      {shown ? (
        <TempPasswordNotice name={shown.name} username={shown.account.username} password={shown.temporaryPassword} onDone={() => setShown(null)} />
      ) : null}

      {isAdmin && linking ? (
        <Card>
          <Text style={styles.h2}>A login for {linking.name}</Text>
          <Text style={styles.muted}>Their seat and any scores they’ve given stay as they are; from now on they sign in to score.</Text>
          <AccountPicker
            takenUserIds={takenUserIds}
            verb="Link"
            onPick={(userId) => linkSeat(linking, userId)}
            onCreated={async (c) => {
              await linkSeat(linking, c.account.id);
              setShown({ ...c, name: c.account.displayName });
            }}
            onCancel={() => setLinking(null)}
          />
        </Card>
      ) : null}

      {isAdmin && !linking && job.data ? (
        blind ? (
          <Card>
            <Text style={styles.h2}>Add to the panel</Text>
            <AccountPicker
              takenUserIds={takenUserIds}
              verb="Add"
              onPick={addToPanel}
              onCreated={async (c) => {
                await addToPanel(c.account.id);
                setShown({ ...c, name: c.account.displayName });
              }}
            />
          </Card>
        ) : (
          // Someone who joins now has no blind scores, so their scores couldn't show a change.
          <Text style={styles.note}>The panel is fixed now that identities are revealed: new interviewers would have no blind scores to compare with.</Text>
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  editRow: { alignItems: 'flex-end', marginBottom: spacing.sm },
  picker: { gap: spacing.sm },
  name: { ...type.headline, color: colors.text },
  muted: { ...type.subhead, color: colors.textMuted },
  h2: { ...type.title3, color: colors.text },
  note: { ...type.subhead, color: colors.textMuted, marginTop: spacing.md },
});
