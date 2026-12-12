import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { colors, layout, MIN_TOUCH, spacing, type } from '../lib/theme';
import { useTheme, type ThemeChoice } from '../lib/themeMode';
import { GlassView } from './GlassView';
import { Icon } from './Icon';

const COLUMNS: { title: string; links: { label: string; href: Href }[] }[] = [
  { title: 'Explore', links: [{ label: 'Overview', href: '/' }, { label: 'Create a job', href: '/jobs/new' }] },
  { title: 'Learn', links: [{ label: 'How it works', href: '/about' }, { label: 'Why blind scoring', href: '/about' }] },
  { title: 'Manage', links: [{ label: 'Settings', href: '/settings' }, { label: 'Admin key', href: '/settings' }] },
];

function FooterLink({ label, onPress, active }: { label: string; onPress: (e: GestureResponderEvent) => void; active?: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="link"
      accessibilityState={active === undefined ? undefined : { selected: active }}
      hitSlop={6}
    >
      <Text style={[styles.link, (hover || active) && { color: colors.text }, hover && { textDecorationLine: 'underline' }]}>{label}</Text>
    </Pressable>
  );
}

function Column({ title, links, collapsible }: (typeof COLUMNS)[number] & { collapsible: boolean }) {
  const [open, setOpen] = useState(false);
  const show = !collapsible || open;
  return (
    <View style={collapsible ? styles.accordion : styles.column}>
      {collapsible ? (
        <Pressable
          onPress={() => setOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          style={styles.accordionHead}
        >
          <Text style={styles.colTitle}>{title}</Text>
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
            <Icon name="chevronDown" size={14} color={colors.textMuted} />
          </View>
        </Pressable>
      ) : (
        <Text style={styles.colTitle}>{title}</Text>
      )}
      {show ? (
        <Animated.View entering={collapsible ? FadeIn.duration(200) : undefined} style={styles.colLinks}>
          {links.map((l) => (
            <FooterLink key={l.label} label={l.label} onPress={() => router.push(l.href)} />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Where a tap landed, so the new appearance can grow from it. */
function pointOf(e: GestureResponderEvent) {
  const { pageX, pageY } = e.nativeEvent ?? {};
  return Number.isFinite(pageX) && Number.isFinite(pageY) ? { x: pageX, y: pageY } : undefined;
}

const CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** apple.com-style footer: note, link columns (accordions on phones), divider, copyright and appearance. */
export function Footer() {
  const { width } = useWindowDimensions();
  const mobile = width < layout.mobile;
  const { choice, setChoice } = useTheme();
  return (
    <GlassView variant="thin" data={{ flat: '' }} style={styles.footer} accessibilityRole="contentinfo">
      <View style={[styles.inner, { paddingHorizontal: mobile ? spacing.lg + 4 : spacing.lg }]}>
        <Text style={styles.note}>
          InterviewBlind is a class project for Human Resource Management. Candidates in the demo are fictional. Scores and
          reports are for learning about interview bias, not for making real hiring decisions.
        </Text>
        <View style={styles.divider} />
        <View style={mobile ? null : styles.columns}>
          {COLUMNS.map((c) => (
            <Column key={c.title} {...c} collapsible={mobile} />
          ))}
        </View>
        <View style={[styles.divider, mobile && { marginTop: 0 }]} />
        <View style={[styles.bottom, mobile && styles.bottomMobile]}>
          <Text style={styles.small}>Copyright © 2026 InterviewBlind. Built for an HRM course.</Text>
          <View style={styles.appearance} accessibilityLabel="Appearance">
            <Text style={styles.small}>Appearance:</Text>
            {CHOICES.map((c, i) => (
              <View key={c.value} style={styles.appearanceItem}>
                {i > 0 ? <Text style={styles.sep}>|</Text> : null}
                <FooterLink label={c.label} active={choice === c.value} onPress={(e) => setChoice(c.value, pointOf(e))} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </GlassView>
  );
}

const styles = StyleSheet.create({
  footer: { borderRadius: 0, borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0, zIndex: 1 },
  inner: { width: '100%', maxWidth: layout.text + 2 * spacing.lg, alignSelf: 'center', paddingVertical: spacing.lg + 2 },
  note: { ...type.footnote, color: colors.textMuted },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginVertical: spacing.md + 2 },
  columns: { flexDirection: 'row', gap: spacing.xxxl },
  column: { minWidth: 140, gap: spacing.sm },
  colTitle: { ...type.footnote, fontWeight: '600', color: colors.text },
  colLinks: { gap: spacing.sm, paddingBottom: spacing.xs },
  link: { ...type.footnote, color: colors.textMuted },
  accordion: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  accordionHead: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  bottomMobile: { flexDirection: 'column', alignItems: 'flex-start' },
  small: { ...type.footnote, color: colors.textMuted },
  appearance: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  appearanceItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sep: { ...type.footnote, color: colors.divider },
});
