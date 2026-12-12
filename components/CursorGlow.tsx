import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { dataProps, LOBES } from '../lib/glass';

const OFF = -4000;
/** Repaints every glow layer with the current light; set while tracking runs. */
let repaint: (() => void) | null = null;

/**
 * Drives the pointer light. Mount once, in the app shell. Web with a mouse or trackpad only:
 * touch screens have no pointer to follow.
 *
 * Each colour lobe chases the cursor at its own speed, so moving streams the colours apart
 * and they gather back round the cursor when it stops. The arrangement turns as the cursor
 * travels, the hue drifts with where it is on the page, and the light brightens while it
 * moves. With reduced motion the lobes sit still around the cursor.
 *
 * Values are written to the glow layers themselves, not the root, so each frame restyles
 * only those layers.
 */
export function useCursorTracking() {
  useEffect(() => {
    if (Platform.OS !== 'web' || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const pos = LOBES.map(() => ({ x: OFF, y: OFF }));
    let cx = OFF;
    let cy = OFF;
    let lastX = OFF;
    let lastY = OFF;
    let active = false; // pointer inside the window
    let spin = 0; // radians: the lobes' arrangement turns as the cursor travels
    let speed = 0; // smoothed px per frame
    let hue = 0;
    let frame = 0;

    const targetOf = (i: number) => {
      const { dx, dy } = LOBES[i];
      const c = Math.cos(spin);
      const s = Math.sin(spin);
      return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
    };

    const write = () => {
      const layers = document.querySelectorAll<HTMLElement>('[data-cursorglow]');
      const glow = (0.8 + 0.2 * Math.min(speed / 25, 1)).toFixed(3);
      layers.forEach((el) => {
        pos.forEach((p, i) => {
          el.style.setProperty(`--l${i}x`, `${p.x.toFixed(1)}px`);
          el.style.setProperty(`--l${i}y`, `${p.y.toFixed(1)}px`);
        });
        el.style.setProperty('--hue', `${hue.toFixed(1)}deg`);
        el.style.setProperty('--glow', glow);
      });
    };

    const tick = () => {
      frame = 0;
      const moved = active ? Math.hypot(cx - lastX, cy - lastY) : 0;
      lastX = cx;
      lastY = cy;
      speed = speed * 0.85 + moved * 0.15;
      let busy = speed > 0.05;
      if (!reduce) spin += moved * 0.004;
      // Across the page the hues drift by up to ±40°: left/top cooler, right/bottom warmer.
      const hueTarget = active ? ((cx / window.innerWidth - 0.5) * 60 + (cy / window.innerHeight - 0.5) * 20) : 0;
      hue += (hueTarget - hue) * (reduce ? 1 : 0.08);
      if (Math.abs(hueTarget - hue) > 0.2) busy = true;
      pos.forEach((p, i) => {
        const t = targetOf(i);
        const k = reduce ? 1 : LOBES[i].follow;
        p.x += (t.x - p.x) * k;
        p.y += (t.y - p.y) * k;
        if (Math.abs(t.x - p.x) > 0.5 || Math.abs(t.y - p.y) > 0.5) busy = true;
      });
      write();
      if (busy) frame = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      cx = e.clientX;
      cy = e.clientY;
      if (!active) {
        // Entering: start the colours round the cursor rather than flying in from off-screen.
        active = true;
        lastX = cx;
        lastY = cy;
        pos.forEach((p, i) => Object.assign(p, targetOf(i)));
      }
      kick();
    };
    const leave = () => {
      active = false;
      cx = cy = lastX = lastY = OFF;
      pos.forEach((p) => Object.assign(p, { x: OFF, y: OFF }));
      kick();
    };
    // A page opened later gets the current light straight away (see CursorGlow).
    repaint = write;

    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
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
