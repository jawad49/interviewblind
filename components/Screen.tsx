import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appear } from '../lib/motion';
import { colors, spacing, type } from '../lib/theme';

interface Props {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  children: ReactNode;
}

/** Scrollable page with an Apple-style large title, centered on wide screens. */
export function Screen({ title, subtitle, eyebrow, children }: Props) {
  const { width } = useWindowDimensions();
  const pad = width < 600 ? spacing.lg + 4 : spacing.xxl;
  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.inner, { paddingHorizontal: pad }]}>
          {title || subtitle || eyebrow ? (
            <Appear style={styles.head}>
              {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
              {title ? (
                <Text style={styles.h1} accessibilityRole="header">
                  {title}
                </Text>
              ) : null}
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </Appear>
          ) : null}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flexGrow: 1 },
  inner: { width: '100%', maxWidth: 980, alignSelf: 'center', paddingTop: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg + 4 },
  head: { gap: spacing.xs + 2, marginBottom: spacing.xs },
  eyebrow: { ...type.eyebrow, color: colors.textMuted },
  h1: { ...type.largeTitle, color: colors.text },
  subtitle: { ...type.body, color: colors.textMuted, maxWidth: 640 },
});
