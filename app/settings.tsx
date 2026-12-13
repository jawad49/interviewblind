import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { NewAccountForm, TempPasswordNotice, type Created } from '../components/AccountForms';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Group, Row } from '../components/List';
import { Screen } from '../components/Screen';
import { ErrorView, SkeletonList } from '../components/States';
import { TextField } from '../components/TextField';
import { ApiError, apiBase, apiBaseMissing } from '../lib/api';
import { confirmAsync, notify } from '../lib/confirm';
import { useAccounts, useDeleteAccount, useReset, useResetPassword } from '../lib/queries';
import { useSession } from '../lib/session';
import { colors, spacing, type } from '../lib/theme';
import type { Account } from '../shared/types';

function ChangePassword({ onDone }: { onDone: () => void }) {
  const { changePassword } = useSession();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mismatch = repeat.length > 0 && next !== repeat;

  async function save() {
    if (busy || !current || next.length < 8 || next !== repeat) return;
    setError(null);
    setBusy(true);
    try {
      await changePassword(current, next);
      notify('Password changed', 'You’ve been signed out on your other devices.');
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <TextField label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoComplete="current-password" maxLength={200} />
      <TextField label="New password" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" autoComplete="new-password" maxLength={200} hint="At least 8 characters." />
      <TextField
        label="Type it again"
        value={repeat}
        onChangeText={setRepeat}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        maxLength={200}
        error={error ?? (mismatch ? 'The two passwords don’t match' : null)}
        onSubmitEditing={save}
      />
      <View style={styles.row}>
        <Button title="Save password" onPress={save} disabled={!current || next.length < 8 || next !== repeat} loading={busy} />
        <Button title="Cancel" variant="ghost" onPress={onDone} />
      </View>
    </View>
  );
}

function AccountsCard() {
  const { user } = useSession();
  const narrow = useWindowDimensions().width < 600;
  const accounts = useAccounts();
  const reset = useResetPassword();
  const remove = useDeleteAccount();
  const [shown, setShown] = useState<(Created & { name: string }) | null>(null);
  const [adding, setAdding] = useState(false);

  async function resetPassword(a: Account) {
    const ok = await confirmAsync(
      `Reset ${a.displayName}’s password`,
      'They’ll be signed out everywhere and get a new temporary password to sign in with.',
      'Reset password',
    );
    if (!ok) return;
    try {
      const r = await reset.mutateAsync(a.id);
      setShown({ ...r, name: a.displayName });
    } catch (e) {
      notify('Could not reset the password', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  async function deleteAccount(a: Account) {
    const ok = await confirmAsync(
      `Delete ${a.displayName}’s account`,
      a.panels > 0
        ? `They can no longer sign in. Their seat on ${a.panels === 1 ? 'one panel' : `${a.panels} panels`} and the scores they gave stay.`
        : 'They can no longer sign in.',
      'Delete account',
    );
    if (!ok) return;
    try {
      await remove.mutateAsync(a.id);
    } catch (e) {
      notify('Could not delete the account', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  return (
    <Card>
      <View style={styles.head}>
        <Text style={styles.h2}>Accounts</Text>
        {adding ? null : <Button title="New account" variant="secondary" onPress={() => setAdding(true)} />}
      </View>
      <Text style={styles.muted}>Everyone who can sign in. Add interviewers to a job’s panel from its Interviewers page.</Text>
      {shown ? (
        <TempPasswordNotice name={shown.name} username={shown.account.username} password={shown.temporaryPassword} onDone={() => setShown(null)} />
      ) : null}
      {adding ? (
        <View style={styles.sub}>
          <NewAccountForm
            onCreated={(c) => {
              setShown({ ...c, name: c.account.displayName });
              setAdding(false);
            }}
          />
          <Button title="Cancel" variant="ghost" onPress={() => setAdding(false)} />
        </View>
      ) : null}
      {accounts.isLoading ? (
        <SkeletonList rows={3} label="Loading accounts…" />
      ) : accounts.isError ? (
        <ErrorView error={accounts.error} onRetry={() => accounts.refetch()} />
      ) : (
        <Group>
          {accounts.data?.map((a, idx) => (
            <Row
              key={a.id}
              first={idx === 0}
              right={
                <View style={styles.rowActions}>
                  <Button title={narrow ? 'Reset' : 'Reset password'} variant="ghost" onPress={() => resetPassword(a)} accessibilityLabel={`Reset ${a.displayName}’s password`} />
                  {a.id === user?.id ? null : (
                    <Button title="Delete" variant="destructive" onPress={() => deleteAccount(a)} accessibilityLabel={`Delete ${a.displayName}’s account`} />
                  )}
                </View>
              }
            >
              <View style={styles.who}>
                <Text style={styles.name}>
                  {a.displayName}
                  {a.id === user?.id ? <Text style={styles.muted}>  (you)</Text> : null}
                </Text>
                <Text style={styles.muted}>
                  {a.username} · {a.role === 'admin' ? 'Admin' : 'Interviewer'}
                  {a.panels > 0 ? ` · on ${a.panels === 1 ? '1 panel' : `${a.panels} panels`}` : ''}
                </Text>
                <View style={styles.badges}>
                  {a.mustChangePassword ? <Badge label="Hasn’t signed in yet" tone="warning" /> : null}
                  {a.locked ? <Badge label="Locked: too many wrong passwords" tone="high" /> : null}
                </View>
              </View>
            </Row>
          ))}
        </Group>
      )}
    </Card>
  );
}

export default function Settings() {
  const { user, isAdmin, signOut, ready } = useSession();
  const reset = useReset();
  const [changing, setChanging] = useState(false);

  async function confirmSignOut() {
    const ok = await confirmAsync('Sign out', 'You’ll need your username and password to sign in again.', 'Sign out');
    if (!ok) return;
    await signOut();
    router.replace('/');
  }

  async function resetAll() {
    const ok = await confirmAsync(
      'Reset all data',
      'This permanently deletes every job, candidate and score. Accounts stay. It cannot be undone.',
      'Delete everything',
    );
    if (!ok) return;
    try {
      await reset.mutateAsync();
      notify('Data reset', 'All jobs, candidates and scores were deleted.');
      router.replace('/');
    } catch (e) {
      notify('Could not reset', e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Unknown error');
    }
  }

  return (
    <Screen title="Settings" subtitle={user || !ready ? 'Your account, and the people who can sign in.' : 'Sign in to score candidates or run a job.'}>
      <Card tone={user ? (isAdmin ? 'success' : undefined) : undefined}>
        <Text style={styles.h2}>Your account</Text>
        {user ? (
          <>
            <View style={styles.who}>
              <Text style={styles.name}>{user.displayName}</Text>
              <Text style={styles.muted}>Signed in as {user.username}</Text>
              <Badge label={isAdmin ? 'Admin: runs jobs, panels and the reveal' : 'Interviewer: scores the jobs you’re on'} tone={isAdmin ? 'success' : 'info'} />
            </View>
            {changing ? (
              <ChangePassword onDone={() => setChanging(false)} />
            ) : (
              <View style={styles.row}>
                <Button title="Change password" variant="secondary" onPress={() => setChanging(true)} />
                <Button title="Sign out" variant="ghost" onPress={confirmSignOut} />
              </View>
            )}
          </>
        ) : !ready ? (
          <Text style={styles.muted}>Checking your sign-in…</Text>
        ) : (
          <>
            <Text style={styles.muted}>You’re not signed in. Admins and interviewers each have their own username and password.</Text>
            <View style={styles.row}>
              <Button title="Sign in" onPress={() => router.push('/signin?next=/settings')} />
            </View>
          </>
        )}
      </Card>

      {isAdmin ? <AccountsCard /> : null}

      <Card>
        <Text style={styles.h2}>Connection</Text>
        <Text style={styles.muted}>API address: {apiBase}</Text>
        {apiBaseMissing && Platform.OS !== 'web' ? (
          <Text style={styles.warn}>
            EXPO_PUBLIC_API_URL is not set. On a phone the app cannot reach the API until it points at your Vercel URL.
          </Text>
        ) : null}
      </Card>

      {isAdmin ? (
        <Card tone="danger">
          <Text style={[styles.h2, { color: colors.dangerText }]}>Danger zone</Text>
          <Text style={styles.muted}>Deletes every job, candidate and score, for everyone. Accounts stay. This can’t be undone.</Text>
          <Button title="Reset all data" variant="danger" onPress={resetAll} loading={reset.isPending} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  h2: { ...type.title3, color: colors.text },
  muted: { ...type.subhead, color: colors.textMuted },
  name: { ...type.headline, color: colors.text },
  warn: { ...type.subhead, color: colors.warningText },
  form: { gap: spacing.sm },
  sub: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  who: { gap: 4, flex: 1 },
  badges: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  rowActions: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', justifyContent: 'flex-end' },
});
