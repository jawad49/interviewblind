import { StyleSheet, View } from 'react-native';
import { dataProps } from '../lib/glass';

type Tone = 'blue' | 'purple' | 'pink' | 'teal';

interface Blob {
  tone: Tone;
  size: number;
  /** Position as a share of the container (0–1); the blob is centred there. */
  x: number;
  y: number;
}

const PRESETS: Record<'hero' | 'section' | 'page', Blob[]> = {
  hero: [
    { tone: 'blue', size: 620, x: 0.22, y: 0.32 },
    { tone: 'purple', size: 520, x: 0.8, y: 0.25 },
    { tone: 'pink', size: 440, x: 0.62, y: 0.78 },
    { tone: 'teal', size: 480, x: 0.1, y: 0.85 },
  ],
  section: [
    { tone: 'teal', size: 560, x: 0.15, y: 0.6 },
    { tone: 'purple', size: 500, x: 0.85, y: 0.45 },
    { tone: 'blue', size: 420, x: 0.5, y: 0.95 },
  ],
  page: [
    { tone: 'blue', size: 520, x: 0.12, y: 0.0 },
    { tone: 'purple', size: 440, x: 0.88, y: 0.05 },
  ],
};

/**
 * Large, soft, slowly drifting colour blobs (blurred 100px) placed behind a
 * section. Purely decorative: hidden from assistive tech and from touches,
 * and switched off for reduced transparency.
 */
export function Glow({ preset = 'hero' }: { preset?: keyof typeof PRESETS }) {
  return (
    <View {...dataProps({ glow: '' })} style={styles.layer} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {PRESETS[preset].map((b, i) => (
        <View
          key={i}
          {...dataProps({ blob: b.tone })}
          style={{
            width: b.size,
            height: b.size,
            left: `${b.x * 100}%`,
            top: `${b.y * 100}%`,
            marginLeft: -b.size / 2,
            marginTop: -b.size / 2,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden', zIndex: 0 },
});
