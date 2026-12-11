import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { colors, font, MIN_TOUCH, radius, spacing } from '../lib/theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
}

const bg: Record<Variant, string> = {
  primary: colors.primary,
  secondary: colors.card,
  danger: colors.danger,
  ghost: 'transparent',
};
const fg: Record<Variant, string> = {
  primary: colors.primaryText,
  secondary: colors.primary,
  danger: '#FFFFFF',
  ghost: colors.primary,
};

export function Button({ title, onPress, variant = 'primary', disabled, loading, accessibilityLabel, style }: Props) {
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: off && variant !== 'ghost' ? colors.disabled : bg[variant] },
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.primary },
        pressed && !off && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg[variant]} />
      ) : (
        <Text style={[styles.text, { color: off ? (variant === 'ghost' ? colors.blind : '#FFFFFF') : fg[variant] }]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: font.md, fontWeight: '600' },
});
