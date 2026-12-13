import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { dataProps, LOBES } from '../lib/glass';

const OFF = -4000;
/** Repaints every glow layer with the current light; set while tracking runs. */
let repaint: (() => void) | null = null;

/**
 * Drives the pointer light. Mount once, in the app shell. Web only.
 *
 * Each colour lobe chases the cursor at its own speed, so moving streams the colours apart
 * and they gather back round the cursor when it stops. The arrangement itself stays fixed
 * (it never rotates), the hue drifts with where the cursor is on the page, and the light
 * brightens while it moves. With reduced motion the lobes sit still around the cursor.
 *
 * With a mouse the light fades out when the pointer leaves the window and back in when it
 * returns. On touch screens a finger is the light source: it fades in where the finger lands, follows
 * it (scrolling included) and fades out over about a second after the finger lifts. On narrow
 * screens the light is scaled down so it stays a light rather than a wash over the whole page.
 *
 * Values are written to the glow layers themselves, not the root, so each frame restyles
 * only those layers.
 */
export function useCursorTracking() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const pos = LOBES.map(() => ({ x: OFF, y: OFF }));
    let cx = OFF;
    let cy = OFF;
    let lastX = OFF;
    let lastY = OFF;
    let speed = 0; // smoothed px per frame
    let hue = 0;
    let frame = 0;
    let touching = false;
    // How much light shows, 0-1, easing toward `levelTarget` with time constant `levelTau` (ms).
    let level = 0;
    let levelTarget = 0;
    let levelTau = 0;
    let lastTime = 0;
    /** Fraction of the way to close this frame, so 60Hz, 120Hz and slow phones all look the same. */
    const ease = (perFrameAt60: number, dt: number) => 1 - Math.pow(1 - perFrameAt60, dt / (1000 / 60));

    /** Light size on this screen: full on desktops, about half on phones. */
    const scale = () => Math.min(1, Math.max(0.55, window.innerWidth / 1000));
    const targetOf = (i: number) => {
      const { dx, dy } = LOBES[i];
      const k = scale();
      return { x: cx + dx * k, y: cy + dy * k };
    };

    const write = () => {
      const layers = document.querySelectorAll<HTMLElement>('[data-cursorglow]');
      const glow = (level * (0.8 + 0.2 * Math.min(speed / 25, 1))).toFixed(3);
      const k = scale().toFixed(3);
      layers.forEach((el) => {
        pos.forEach((p, i) => {
          el.style.setProperty(`--l${i}x`, `${p.x.toFixed(1)}px`);
          el.style.setProperty(`--l${i}y`, `${p.y.toFixed(1)}px`);
        });
        el.style.setProperty('--hue', `${hue.toFixed(1)}deg`);
        el.style.setProperty('--glow', glow);
        el.style.setProperty('--ls', k);
      });
    };

    const park = () => {
      cx = cy = lastX = lastY = OFF;
      pos.forEach((p) => Object.assign(p, { x: OFF, y: OFF }));
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = lastTime ? Math.min(now - lastTime, 250) : 1000 / 60;
      lastTime = now;
      const tracking = cx !== OFF;
      // px per 60Hz frame, whatever the screen's refresh rate
      const moved = tracking ? (Math.hypot(cx - lastX, cy - lastY) * (1000 / 60)) / dt : 0;
      lastX = cx;
      lastY = cy;
      speed = speed * 0.85 + moved * 0.15;
      let busy = speed > 0.05;
      // Across the page the hues drift by up to ±40°: left/top cooler, right/bottom warmer.
      const hueTarget = tracking ? ((cx / window.innerWidth - 0.5) * 60 + (cy / window.innerHeight - 0.5) * 20) : 0;
      hue += (hueTarget - hue) * (reduce ? 1 : ease(0.08, dt));
      if (Math.abs(hueTarget - hue) > 0.2) busy = true;
      level += (levelTarget - level) * (levelTau ? 1 - Math.exp(-dt / levelTau) : 1);
      if (Math.abs(levelTarget - level) < 0.004) level = levelTarget;
      else busy = true;
      // Faded out after a touch: put the light away.
      if (level === 0 && levelTarget === 0 && tracking && !touching) park();
      if (cx !== OFF) {
        pos.forEach((p, i) => {
          const t = targetOf(i);
          const k = reduce ? 1 : ease(LOBES[i].follow, dt);
          p.x += (t.x - p.x) * k;
          p.y += (t.y - p.y) * k;
          if (Math.abs(t.x - p.x) > 0.5 || Math.abs(t.y - p.y) > 0.5) busy = true;
        });
      }
      write();
      if (busy) frame = requestAnimationFrame(tick);
      else lastTime = 0;
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    /** Moves the light source; starts the colours round it if the light was (nearly) out. */
    const aim = (x: number, y: number) => {
      const fresh = cx === OFF || level < 0.3;
      cx = x;
      cy = y;
      if (fresh) {
        lastX = cx;
        lastY = cy;
        pos.forEach((p, i) => Object.assign(p, targetOf(i)));
      }
    };

    // Mouse, trackpad, pen: fades in as the pointer comes into the window, out as it leaves.
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      aim(e.clientX, e.clientY);
      levelTarget = 1;
      levelTau = reduce ? 0 : 120; // back in softly as the pointer returns
      kick();
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      // Out of the window: fade away where it was (parked once it's out, see tick).
      levelTarget = 0;
      levelTau = reduce ? 0 : 300;
      kick();
    };

    // Touch: touch events keep coming while the page scrolls (pointer events stop there).
    const touchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      touching = true;
      aim(t.clientX, t.clientY);
      levelTarget = 1;
      levelTau = reduce ? 0 : 50; // in quickly, about 150ms
      kick();
    };
    const touchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      cx = t.clientX;
      cy = t.clientY;
      kick();
    };
    const touchEnd = (e: TouchEvent) => {
      if (e.touches.length > 0) return; // another finger is still down
      touching = false;
      levelTarget = 0;
      levelTau = 300; // out gently, mostly gone in about a second
      kick();
    };

    // A page opened later gets the current light straight away (see CursorGlow).
    repaint = write;

    const opts = { passive: true } as const;
    window.addEventListener('pointermove', move, opts);
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('touchstart', touchStart, opts);
    window.addEventListener('touchmove', touchMove, opts);
    window.addEventListener('touchend', touchEnd, opts);
    window.addEventListener('touchcancel', touchEnd, opts);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('touchstart', touchStart);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', touchEnd);
      window.removeEventListener('touchcancel', touchEnd);
      repaint = null;
      cancelAnimationFrame(frame);
    };
  }, []);
}

/**
 * The light itself: a layer behind a page's scrolling content (CSS `[data-cursorglow]` in
 * lib/glass.ts). Each page draws its own, so nothing sits between it and the page's glass:
 * the glass can blur it.
 */
export function CursorGlow() {
  useEffect(() => {
    repaint?.();
  }, []);
  if (Platform.OS !== 'web') return null;
  return <View {...dataProps({ cursorglow: '' })} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}
