import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Appear } from '../lib/motion';
import { useScrollReporter } from '../lib/scroll';
import { colors, layout, spacing, type } from '../lib/theme';
import { Footer } from './Footer';
import { TextLink } from './TextLink';
import { CursorGlow } from './CursorGlow';
import { dataProps } from '../lib/glass';

interface Props {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  /** A "‹ Back" link above the title, for pages inside a job. */
  back?: { label: string; href: Href };
  children: ReactNode;
}

/** Scrollable page with a large title, content up to 980px wide, and the footer at the bottom. */
export function Screen({ title, subtitle, eyebrow, back, children }: Props) {
  const { width } = useWindowDimensions();
  const narrow = width < layout.mobile;
  const pad = narrow ? spacing.lg + 4 : spacing.xxl;
  const scroll = useScrollReporter();
  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <CursorGlow />
      <ScrollView
        {...scroll}
        {...dataProps({ pagescroll: '' })}
        contentContainerStyle={[styles.scroll, narrow && { paddingBottom: layout.tabBar + layout.tabBarGap * 2 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.inner, { paddingHorizontal: pad, paddingTop: layout.nav + (narrow ? spacing.xl : spacing.xxxl) }]}>
          {title || subtitle || eyebrow || back ? (
            <Appear style={styles.head}>
              {back ? (
                <TextLink title={`‹ ${back.label}`} size="small" onPress={() => router.push(back.href)} style={styles.back} />
              ) : null}
              {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
              {title ? (
                <Text style={[styles.h1, narrow && styles.h1Narrow]} accessibilityRole="header">
                  {title}
                </Text>
              ) : null}
              {subtitle ? <Text style={[styles.subtitle, narrow && styles.subtitleNarrow]}>{subtitle}</Text> : null}
            </Appear>
          ) : null}
          {children}
        </View>
        <Footer />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Transparent on web, so the pointer glow behind the page shows (the app shell supplies the colour).
  safe: { flex: 1, backgroundColor: Platform.OS === 'web' ? 'transparent' : colors.bg },
  scroll: { flexGrow: 1 },
  inner: {
    flexGrow: 1,
    width: '100%',
    maxWidth: layout.text + 64,
    alignSelf: 'center',
    zIndex: 1,
    paddingBottom: spacing.section - 16,
    gap: spacing.xl,
  },
  head: { gap: spacing.sm, marginBottom: spacing.sm },
  back: { fontSize: 14, lineHeight: 20 },
  eyebrow: { ...type.eyebrow, color: colors.accent },
  h1: { ...type.largeTitle, color: colors.text },
  h1Narrow: { fontSize: 32, lineHeight: 36, letterSpacing: -0.3 },
  subtitle: { ...type.lead, fontSize: 21, lineHeight: 28, color: colors.textMuted, maxWidth: 680 },
  subtitleNarrow: { fontSize: 19, lineHeight: 25 },
});
