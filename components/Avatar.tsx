import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';

interface Props {
  revealed: boolean;
  name?: string;
  color?: string;
  size?: number;
}

export function Avatar({ revealed, name, color, size = 48 }: Props) {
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
        { width: size, height: size, borderRadius: size / 2, backgroundColor: revealed ? (color ?? colors.primary) : colors.blind },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.4 }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#FFFFFF', fontWeight: '700' },
});
