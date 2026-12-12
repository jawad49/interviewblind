import { useState } from 'react';
import { Pressable, Text, type StyleProp, type TextStyle } from 'react-native';
import { colors, type } from '../lib/theme';

interface Props {
  title: string;
  onPress: () => void;
  /** Adds Apple's trailing chevron, as in "Learn more ›". */
  chevron?: boolean;
  size?: 'body' | 'small';
  color?: string;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/** Plain text action: accent colour, underline on hover. */
export function TextLink({ title, onPress, chevron, size = 'body', color = colors.accent, style, accessibilityLabel }: Props) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? title}
      hitSlop={8}
    >
      {({ pressed }) => (
        <Text
          style={[
            size === 'body' ? type.body : type.footnote,
            { color, opacity: pressed ? 0.6 : 1 },
            hover && { textDecorationLine: 'underline' },
            style,
          ]}
        >
          {title}
          {chevron ? ' ›' : ''}
        </Text>
      )}
    </Pressable>
  );
}
