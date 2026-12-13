import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSession } from '../lib/session';
import { usePageScrolled } from '../lib/scroll';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassView } from './GlassView';
import { colors, layout, MIN_TOUCH, radius, spacing, type } from '../lib/theme';
import { originOf, useTheme } from '../lib/themeMode';
import { Icon, type IconName } from './Icon';


export const NAV_LINKS: { href: Href; label: string; match: (p: string) => boolean; adminOnly?: boolean }[] = [
  { href: '/', label: 'Overview', match: (p) => p === '/' },
  { href: '/jobs/new', label: 'New job', match: (p) => p === '/jobs/new', adminOnly: true },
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
    spin.set(withSequence(withTiming(0, { duration: 0 }), withSpring(1, { duration: 1100, dampingRatio: 0.7 })));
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

/** Who is signed in: a green dot for admins, the first name otherwise; "Sign in" when nobody is. */
function AccountChip({ compact }: { compact: boolean }) {
  const { user, isAdmin, ready } = useSession();
  if (!ready) return null;
  if (!user) {
    return (
      <Pressable onPress={() => router.push('/signin')} accessibilityRole="link" accessibilityLabel="Sign in" style={styles.signIn}>
        <Text style={styles.signInText}>Sign in</Text>
      </Pressable>
    );
  }
  const first = user.displayName.split(' ')[0];
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      accessibilityRole="link"
      accessibilityLabel={`Signed in as ${user.displayName}${isAdmin ? ', admin' : ''}. Open settings`}
      style={isAdmin ? styles.admin : styles.signIn}
    >
      {isAdmin ? <View style={styles.adminDot} /> : null}
      {compact && isAdmin ? null : (
        <Text style={isAdmin ? styles.adminText : styles.signInText} numberOfLines={1}>
          {isAdmin ? `${first} · Admin` : first}
        </Text>
      )}
    </Pressable>
  );
}

const useNavLinks = () => {
  const { isAdmin } = useSession();
  return NAV_LINKS.filter((l) => isAdmin || !l.adminOnly);
};

/**
 * apple.com-style global navigation: 44px, links centred. It floats over the
 * page: clear at the top, chrome glass once content scrolls underneath.
 */
export function GlobalNav() {
  const { width } = useWindowDimensions();
  const mobile = width < layout.mobile;
  const pathname = usePathname();
  const links = useNavLinks();
  const scrolled = usePageScrolled();

  return (
    <GlassView
      variant="chrome"
      data={{ scrolled: String(scrolled) }}
      style={styles.nav}
      accessibilityRole="navigation"
    >
      <View style={styles.inner}>
        <Pressable onPress={() => router.push('/')} accessibilityRole="link" accessibilityLabel="InterviewBlind home" style={styles.brand}>
          <BrandMark />
          <Text style={styles.brandText}>InterviewBlind</Text>
        </Pressable>

        {mobile ? null : (
          <View style={styles.links}>
            {links.map((l) => (
              <NavLink key={l.label} label={l.label} active={l.match(pathname)} onPress={() => router.push(l.href)} />
            ))}
          </View>
        )}

        <View style={styles.right}>
          <AccountChip compact={mobile} />
          <ThemeToggle />
        </View>
      </View>
    </GlassView>
  );
}

const TAB_ICONS: Record<string, IconName> = {
  Overview: 'home',
  'New job': 'plusCircle',
  'How it works': 'info',
  Settings: 'sliders',
};

function Tab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  // iOS tab bar: filled glyph and label, blue when selected, grey otherwise. No bubble, no bounce.
  const tint = active ? colors.accent : colors.textMuted;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.55 : 1 }]}
    >
      <Icon name={TAB_ICONS[label] ?? 'home'} size={26} color={tint} filled />
      <Text style={[styles.tabText, { color: tint }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Phones: the iOS tab bar, docked to the bottom edge on frosted glass with a hairline on top. */
export function TabBar() {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const links = useNavLinks();
  if (width >= layout.mobile) return null;
  return (
    <GlassView
      variant="chrome"
      data={{ docked: '', floating: '' }}
      style={[styles.tabBar, { paddingBottom: insets.bottom }]}
      accessibilityRole="tablist"
    >
      <View style={styles.tabRow}>
        {links.map((l) => (
          <Tab key={l.label} label={l.label} active={l.match(pathname)} onPress={() => router.push(l.href)} />
        ))}
      </View>
    </GlassView>
  );
}

const styles = StyleSheet.create({
  nav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: layout.nav,
    zIndex: 20,
    borderWidth: 0,
    borderRadius: 0,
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
  signIn: { minHeight: 30, justifyContent: 'center', paddingHorizontal: spacing.sm + 2, borderRadius: radius.pill, maxWidth: 160 },
  signInText: { ...type.nav, fontWeight: '600', color: colors.accent },
  adminText: { ...type.nav, fontWeight: '600', color: colors.successText },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
  tabBar: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 20, borderRadius: 0 },
  tabRow: { flexDirection: 'row', height: layout.tabBar, paddingTop: 5 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', gap: 2, zIndex: 1 },
  tabText: { ...type.nav, fontSize: 10, lineHeight: 12, fontWeight: '500', letterSpacing: 0.1 },
});
