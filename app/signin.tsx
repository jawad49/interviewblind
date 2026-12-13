import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import { TextLink } from '../components/TextLink';
import { useSession } from '../lib/session';
import { colors, spacing, type } from '../lib/theme';

type Mode = 'signin' | 'choose' | 'setup';

/** Only go back to a page inside the app. */
const safeNext = (n: unknown) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/');

export default function SignIn() {
  const params = useLocalSearchParams<{ next?: string; setup?: string }>();
  const next = safeNext(params.next);
  const { user, ready, signIn, changePassword, setupAdmin } = useSession();
  const [picked, setMode] = useState<'signin' | 'setup'>(params.setup ? 'setup' : 'signin');
  // Signed in with a temporary password (here or after a reload): choose your own first.
  const mode: Mode = user?.mustChangePassword ? 'choose' : picked;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Fully signed in: carry on to where you were going.
  useEffect(() => {
    if (ready && user && !user.mustChangePassword) router.replace(next);
  }, [ready, user, next]);

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const submitSignIn = () =>
    run(async () => {
      // Where to go next is decided above, once the session is in.
      await signIn(username.trim(), password);
    });

  const mismatch = repeat.length > 0 && newPassword !== repeat;
  const submitChoose = () =>
    run(async () => {
      if (newPassword !== repeat) throw new Error('The two passwords don’t match');
      // The temporary password was typed a moment ago; after a reload it has to be typed again.
      await changePassword(password, newPassword);
      setPassword('');
    });

  const submitSetup = () =>
    run(async () => {
      if (newPassword !== repeat) throw new Error('The two passwords don’t match');
      await setupAdmin({ adminKey: adminKey.trim(), username: username.trim().toLowerCase(), displayName: displayName.trim(), password: newPassword });
    });

  const title = mode === 'signin' ? 'Sign in' : mode === 'choose' ? 'Choose your password' : 'Set up an admin account';
  const subtitle =
    mode === 'signin'
      ? 'Use the username and password your admin gave you.'
      : mode === 'choose'
        ? `Welcome${user ? `, ${user.displayName.split(' ')[0]}` : ''}. Replace the temporary password with one only you know.`
        : 'For whoever runs InterviewBlind: create an admin account with the deployment’s admin key.';

  return (
    <Screen title={title} subtitle={subtitle}>
      <Stack.Screen options={{ title }} />
      <Card style={styles.card}>
        {mode === 'signin' ? (
          <View style={styles.form}>
            <TextField label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoComplete="username" maxLength={64} />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              maxLength={200}
              error={error}
              onSubmitEditing={submitSignIn}
            />
            <Button title="Sign in" onPress={submitSignIn} disabled={!username.trim() || !password} loading={busy} size="large" />
            <Text style={styles.muted}>Forgot your password? Ask an admin to reset it.</Text>
          </View>
        ) : mode === 'choose' ? (
          <View style={styles.form}>
            {password ? null : (
              <TextField label="Temporary password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" maxLength={200} />
            )}
            <TextField label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" maxLength={200} hint="At least 8 characters." />
            <TextField
              label="Type it again"
              value={repeat}
              onChangeText={setRepeat}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              maxLength={200}
              error={error ?? (mismatch ? 'The two passwords don’t match' : null)}
              onSubmitEditing={submitChoose}
            />
            <Button title="Save and continue" onPress={submitChoose} disabled={!password || newPassword.length < 8 || newPassword !== repeat} loading={busy} size="large" />
          </View>
        ) : (
          <View style={styles.form}>
            <TextField label="Admin key" value={adminKey} onChangeText={setAdminKey} secureTextEntry autoCapitalize="none" autoComplete="off" hint="The ADMIN_KEY set on the server (in Vercel)." />
            <TextField label="Your name" value={displayName} onChangeText={setDisplayName} autoCapitalize="words" maxLength={60} />
            <TextField label="Username" value={username} onChangeText={(v) => setUsername(v.toLowerCase().replace(/\s/g, ''))} autoCapitalize="none" autoComplete="username" maxLength={32} />
            <TextField label="Password" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" maxLength={200} hint="At least 8 characters." />
            <TextField
              label="Type it again"
              value={repeat}
              onChangeText={setRepeat}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              maxLength={200}
              error={error ?? (mismatch ? 'The two passwords don’t match' : null)}
              onSubmitEditing={submitSetup}
            />
            <Button
              title="Create admin account"
              onPress={submitSetup}
              disabled={!adminKey.trim() || displayName.trim().length < 2 || username.trim().length < 3 || newPassword.length < 8 || newPassword !== repeat}
              loading={busy}
              size="large"
            />
          </View>
        )}
      </Card>
      {mode === 'signin' ? (
        <TextLink title="Setting up InterviewBlind? Create the admin account" chevron onPress={() => { setError(null); setMode('setup'); }} />
      ) : mode === 'setup' ? (
        <TextLink title="I already have an account" chevron onPress={() => { setError(null); setMode('signin'); }} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { maxWidth: 460, width: '100%', alignSelf: 'center' },
  form: { gap: spacing.sm },
  muted: { ...type.footnote, color: colors.textMuted, textAlign: 'center' },
});
