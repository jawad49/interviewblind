import { StyleSheet, Text, View } from 'react-native';
import { avatarTone, colors } from '../lib/theme';

interface Props {
  revealed: boolean;
  name?: string;
  /** Kept for compatibility; avatars use palette tones derived from the name. */
  color?: string;
  size?: number;
}

export function Avatar({ revealed, name, size = 44 }: Props) {
  const initials = revealed
    ? (name ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]!.toUpperCase())
        .join('')
    : '?';
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={revealed ? `Avatar for ${name}` : 'Hidden identity'}
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
        revealed ? { backgroundColor: avatarTone(name ?? '') } : styles.hidden,
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.38 }, !revealed && { color: colors.textMuted }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  hidden: { backgroundColor: colors.blindSoft, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  text: { color: '#FFFFFF', fontWeight: '600', letterSpacing: 0.2 },
});
