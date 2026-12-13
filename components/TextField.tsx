import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, MIN_TOUCH, radius, spacing, type } from '../lib/theme';

interface Props {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  error?: string | null;
  hint?: string;
  maxLength?: number;
  /** Shows "n / min" until the minimum is reached, then "n". */
  minLength?: number;
  showCounter?: boolean;
  keyboardType?: 'default' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words';
  /** Lets password managers fill sign-in forms. */
  autoComplete?: 'username' | 'current-password' | 'new-password' | 'off';
  /** Enter (Return) submits a single-line field. */
  onSubmitEditing?: () => void;
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  secureTextEntry,
  error,
  hint,
  maxLength,
  minLength,
  showCounter,
  keyboardType,
  autoCapitalize,
  autoComplete,
  onSubmitEditing,
}: Props) {
  const [focused, setFocused] = useState(false);
  const len = value.trim().length;
  const short = minLength !== undefined && len < minLength;
  const counter = showCounter || minLength !== undefined;
  const footer = error ?? hint;
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        maxLength={maxLength}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        onSubmitEditing={onSubmitEditing}
        autoCorrect={false}
        accessibilityLabel={label}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          !!error && { borderColor: colors.danger },
        ]}
      />
      {footer || counter ? (
        <View style={styles.footer}>
          <Text style={[styles.small, error ? { color: colors.dangerText } : null, { flex: 1 }]}>{footer ?? ''}</Text>
          {counter ? (
            <Text style={[styles.small, short && len > 0 && { color: colors.warningText }]}>
              {minLength !== undefined ? (short ? `${len} / ${minLength} min` : `${len}`) : maxLength ? `${len} / ${maxLength}` : len}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { ...type.footnote, fontWeight: '600', color: colors.textMuted },
  input: {
    minHeight: MIN_TOUCH + 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.field,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 2,
    ...type.callout,
    color: colors.text,
    outlineWidth: 0,
  },
  focused: {
    borderColor: colors.primary,
    backgroundColor: colors.card,
    boxShadow: `0px 0px 0px 4px ${colors.focusRing}`,
  },
  multiline: { minHeight: 104, textAlignVertical: 'top' },
  footer: { flexDirection: 'row', gap: spacing.sm },
  small: { ...type.caption, fontWeight: '400', color: colors.textFaint },
});
