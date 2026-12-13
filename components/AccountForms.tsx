import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { notify } from '../lib/confirm';
import { useCreateAccount } from '../lib/queries';
import { colors, MIN_TOUCH, radius, spacing, type } from '../lib/theme';
import type { Role, User } from '../shared/types';
import { Button } from './Button';
import { TextField } from './TextField';

/** A username suggestion from a name: "Maryam Khan" → "maryam.khan". */
export function suggestUsername(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 32);
}

/** Two options side by side, iOS segmented-control style. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <View style={styles.segWrap} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.seg, on && styles.segOn]}
          >
            <Text style={[styles.segText, on && styles.segTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface Created {
  account: User;
  temporaryPassword: string;
}

/** Name, username and (optionally) role for a new account. */
export function NewAccountForm({ fixedRole, submitLabel, onCreated }: { fixedRole?: Role; submitLabel?: string; onCreated: (c: Created) => void | Promise<void> }) {
  const create = useCreateAccount();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [touched, setTouched] = useState(false); // username edited by hand
  const [role, setRole] = useState<Role>(fixedRole ?? 'interviewer');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shownUsername = touched ? username : suggestUsername(name);
  const valid = name.trim().length >= 2 && /^[a-z0-9][a-z0-9._-]{2,31}$/.test(shownUsername);

  async function submit() {
    if (!valid || busy) return;
    setError(null);
    setBusy(true);
    try {
      const c = await create.mutateAsync({ displayName: name.trim(), username: shownUsername, role });
      await onCreated(c);
      setName('');
      setUsername('');
      setTouched(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <TextField label="Full name" value={name} onChangeText={setName} placeholder="e.g. Maryam Khan" maxLength={60} autoCapitalize="words" autoComplete="off" />
      <TextField
        label="Username"
        value={shownUsername}
        onChangeText={(v) => {
          setTouched(true);
          setUsername(v.toLowerCase().replace(/\s/g, ''));
        }}
        placeholder="e.g. maryam.khan"
        maxLength={32}
        autoCapitalize="none"
        autoComplete="off"
        hint="What they type to sign in: letters, numbers, dots or dashes."
        error={error}
        onSubmitEditing={submit}
      />
      {fixedRole ? null : (
        <Segmented
          label="Role"
          value={role}
          onChange={setRole}
          options={[
            { value: 'interviewer', label: 'Interviewer' },
            { value: 'admin', label: 'Admin' },
          ]}
        />
      )}
      <Button title={submitLabel ?? 'Create account'} onPress={submit} disabled={!valid} loading={busy} />
    </View>
  );
}

/**
 * A temporary password, shown to the admin once. The person signs in with it and is asked to
 * choose their own straight away.
 */
export function TempPasswordNotice({ name, username, password, onDone }: { name: string; username: string; password: string; onDone: () => void }) {
  const canCopy = Platform.OS === 'web' && typeof navigator !== 'undefined' && !!navigator.clipboard;
  async function copy() {
    try {
      await navigator.clipboard.writeText(`Username: ${username}\nTemporary password: ${password}`);
      notify('Copied', 'The username and temporary password are on your clipboard.');
    } catch {
      notify('Could not copy', 'Your browser blocked clipboard access. Select the text instead.');
    }
  }
  return (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      <Text style={styles.noticeTitle}>Sign-in details for {name}</Text>
      <View style={styles.cred}>
        <Text style={styles.credLabel}>Username</Text>
        <Text style={styles.credValue} selectable>{username}</Text>
      </View>
      <View style={styles.cred}>
        <Text style={styles.credLabel}>Temporary password</Text>
        <Text style={[styles.credValue, styles.mono]} selectable>{password}</Text>
      </View>
      <Text style={styles.noticeText}>
        Give these to {name.split(' ')[0]} privately. They choose their own password the first time they sign in. This password
        won’t be shown again.
      </Text>
      <View style={styles.noticeActions}>
        {canCopy ? <Button title="Copy" variant="secondary" onPress={copy} /> : null}
        <Button title="Done" variant="ghost" onPress={onDone} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
  segWrap: { flexDirection: 'row', backgroundColor: colors.tint, borderRadius: radius.sm, padding: 2, gap: 2 },
  seg: { flex: 1, minHeight: MIN_TOUCH - 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm - 2 },
  segOn: { backgroundColor: colors.elevated, boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.12)' },
  segText: { ...type.subhead, color: colors.textMuted, fontWeight: '500' },
  segTextOn: { color: colors.text, fontWeight: '600' },
  notice: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.success,
    backgroundColor: colors.successSoft,
  },
  noticeTitle: { ...type.headline, color: colors.text },
  cred: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.md, flexWrap: 'wrap' },
  credLabel: { ...type.subhead, color: colors.textMuted },
  credValue: { ...type.headline, color: colors.text },
  mono: { fontFamily: Platform.select({ web: 'ui-monospace, SFMono-Regular, Menlo, monospace', ios: 'Menlo', default: 'monospace' }), letterSpacing: 0.5 },
  noticeText: { ...type.footnote, color: colors.textMuted },
  noticeActions: { flexDirection: 'row', gap: spacing.sm },
});
