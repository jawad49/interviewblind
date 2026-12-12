import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { dataProps } from '../lib/glass';

/**
 * A small, soft patch of colour that follows the mouse pointer, drawn behind
 * the page content (the page backgrounds above it are transparent on web).
 * Web with a mouse or trackpad only: touch screens have no pointer to follow.
 * The CSS (`[data-cursorglow]` in lib/glass.ts) reads the position from
 * `--mx` / `--my` on the root element.
 */
export function CursorGlow() {
  useEffect(() => {
    if (Platform.OS !== 'web' || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    const root = document.documentElement;
    let frame = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      root.style.setProperty('--mx', `${x}px`);
      root.style.setProperty('--my', `${y}px`);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    // Park it off-screen when the pointer leaves the window.
    const leave = () => {
      x = -1000;
      y = -1000;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(frame);
      root.style.removeProperty('--mx');
      root.style.removeProperty('--my');
    };
  }, []);

  if (Platform.OS !== 'web') return null;
  return <View {...dataProps({ cursorglow: '' })} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}
