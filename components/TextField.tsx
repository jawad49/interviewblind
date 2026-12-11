import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, font, MIN_TOUCH, radius, spacing } from '../lib/theme';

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
}: Props) {
  const len = value.trim().length;
  const short = minLength !== undefined && len < minLength;
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.blind}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        maxLength={maxLength}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        accessibilityLabel={label}
        style={[styles.input, multiline && styles.multiline, !!error && { borderColor: colors.danger }]}
      />
      <View style={styles.footer}>
        <Text style={[styles.small, error ? { color: colors.dangerText } : null, { flex: 1 }]}>
          {error ?? hint ?? ' '}
        </Text>
        {showCounter ? (
          <Text style={[styles.small, short && { color: colors.warningText }]}>
            {minLength !== undefined ? (short ? `${len} / ${minLength} min` : `${len}`) : maxLength ? `${len} / ${maxLength}` : len}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { fontSize: font.sm, fontWeight: '600', color: colors.text },
  input: {
    minHeight: MIN_TOUCH,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: font.md,
    color: colors.text,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  footer: { flexDirection: 'row', gap: spacing.sm },
  small: { fontSize: font.xs, color: colors.textMuted },
});
