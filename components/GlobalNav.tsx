import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSession } from '../lib/session';
import { Appear } from '../lib/motion';
import { colors, layout, MIN_TOUCH, spacing, type } from '../lib/theme';
import { originOf, useTheme } from '../lib/themeMode';
import { Icon } from './Icon';

export const NAV_LINKS: { href: Href; label: string; match: (p: string) => boolean }[] = [
  { href: '/', label: 'Overview', match: (p) => p === '/' },
  { href: '/jobs/new', label: 'New job', match: (p) => p === '/jobs/new' },
  { href: '/about', label: 'How it works', match: (p) => p === '/about' },
  { href: '/settings', label: 'Settings', match: (p) => p === '/settings' },
];

export function BrandMark({ size = 18 }: { size?: number }) {
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.28 }]}>
      <View style={[styles.markBar, { width: size * 0.55, height: Math.max(2, size * 0.16) }]} />
    </View>
  );
}

function NavLink({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      style={styles.link}
    >
      <Text style={[styles.linkText, (hover || active) && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function IconButton({ label, onPress, children, id }: { label: string; onPress: () => void; children: React.ReactNode; id?: string }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      nativeID={id}
      style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.5 : hover ? 1 : 0.8 }]}
    >
      {children}
    </Pressable>
  );
}

export function ThemeToggle() {
  const { resolved, toggle } = useTheme();
  const dark = resolved === 'dark';
  const reduce = useReducedMotion();
  const spin = useSharedValue(1);
  const first = useRef(true);

  // Like the iPhone's appearance switch: the new icon turns and springs into place.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce) return;
    spin.set(withSequence(withTiming(0, { duration: 0 }), withSpring(1, { duration: 650, dampingRatio: 0.62 })));
  }, [resolved, reduce, spin]);

  const iconStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, spin.get() * 1.6),
    transform: [{ rotate: `${(1 - spin.get()) * -120}deg` }, { scale: 0.4 + 0.6 * spin.get() }],
  }));

  return (
    <IconButton
      id="ib-theme-toggle"
      label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onPress={() => toggle(originOf('ib-theme-toggle'))}
    >
      <Animated.View style={iconStyle}>
        <Icon name={dark ? 'sun' : 'moon'} size={17} />
      </Animated.View>
    </IconButton>
  );
}

function AdminBadge({ compact }: { compact: boolean }) {
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      accessibilityRole="link"
      accessibilityLabel="Admin mode is on. Open settings"
      style={styles.admin}
    >
      <View style={styles.adminDot} />
      {compact ? null : <Text style={styles.adminText}>Admin</Text>}
    </Pressable>
  );
}

/** apple.com-style global navigation: 44px, translucent, links centred; a full-screen menu on phones. */
export function GlobalNav() {
  const { width } = useWindowDimensions();
  const mobile = width < layout.mobile;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuOpen = open && mobile;
  const { adminKey } = useSession();

  const go = (href: Href) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <View nativeID="ib-nav" style={styles.nav} accessibilityRole="navigation">
        <View style={styles.inner}>
          <Pressable onPress={() => go('/')} accessibilityRole="link" accessibilityLabel="InterviewBlind home" style={styles.brand}>
            <BrandMark />
            <Text style={styles.brandText}>InterviewBlind</Text>
          </Pressable>

          {mobile ? null : (
            <View style={styles.links}>
              {NAV_LINKS.map((l) => (
                <NavLink key={l.label} label={l.label} active={l.match(pathname)} onPress={() => go(l.href)} />
              ))}
            </View>
          )}

          <View style={styles.right}>
            {adminKey ? <AdminBadge compact={mobile} /> : null}
            <ThemeToggle />
            {mobile ? (
              <IconButton label={menuOpen ? 'Close menu' : 'Open menu'} onPress={() => setOpen((v) => !v)}>
                <Icon name={menuOpen ? 'close' : 'menu'} size={20} />
              </IconButton>
            ) : null}
          </View>
        </View>
      </View>

      {menuOpen ? (
        <Animated.View nativeID="ib-menu" entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={styles.overlay}>
          <View style={styles.menu}>
            {NAV_LINKS.map((l, i) => (
              <Appear key={l.label} index={i}>
                <Pressable onPress={() => go(l.href)} accessibilityRole="link" style={styles.menuItem}>
                  <Text style={[styles.menuText, l.match(pathname) && { color: colors.accent }]}>{l.label}</Text>
                </Pressable>
              </Appear>
            ))}
          </View>
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  nav: {
    height: layout.nav,
    backgroundColor: colors.navBg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    zIndex: 20,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: layout.text + 2 * spacing.lg,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: MIN_TOUCH, flexShrink: 0 },
  brandText: { ...type.nav, fontSize: 14, fontWeight: '600', color: colors.text },
  mark: { backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  markBar: { backgroundColor: colors.surface, borderRadius: 2 },
  links: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.sm + 2 },
  linkText: { ...type.nav, color: colors.textMuted },
  right: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' },
  admin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 24,
    minWidth: 24,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm + 2,
    borderRadius: 980,
    backgroundColor: colors.successSoft,
    marginRight: spacing.xs,
  },
  adminDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  adminText: { ...type.nav, fontWeight: '600', color: colors.successText },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  overlay: {
    position: 'absolute',
    top: layout.nav,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
    zIndex: 19,
  },
  menu: { paddingHorizontal: spacing.xxl + 8, paddingTop: spacing.xl, gap: spacing.xs },
  menuItem: { minHeight: MIN_TOUCH + 4, justifyContent: 'center' },
  menuText: { ...type.title1, color: colors.text },
});
