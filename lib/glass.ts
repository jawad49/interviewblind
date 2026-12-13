import { Platform } from 'react-native';
import { GLASS_BLUR, type GlassVariant } from './theme';

/**
 * Apple-style glass, done in CSS on web: a tint over a blurred, saturated
 * backdrop, a hairline border, an inner top highlight, a soft shadow, a
 * specular sheen (::before) and a gradient edge (::after).
 *
 * Elements opt in with a `data-glass="<variant>"` attribute (see `glassProps`).
 * Selectors start with `:root` so they outrank React Native Web's atomic classes.
 */
const TINT: Record<GlassVariant, string> = {
  thin: 'var(--c-glassThin)',
  regular: 'var(--c-glassRegular)',
  thick: 'var(--c-glassThick)',
  chrome: 'var(--c-glassChrome)',
  card: 'var(--c-glassCard)',
  button: 'var(--c-glassRegular)',
};

// Blur radii are written out per material: Safari ignores var() inside backdrop-filter.
const filter = (px: number) => `-webkit-backdrop-filter: blur(${px}px) saturate(180%); backdrop-filter: blur(${px}px) saturate(180%);`;
const variants = (Object.keys(GLASS_BLUR) as GlassVariant[])
  .map(
    (v) =>
      `:root [data-glass="${v}"] { --g-bg: ${TINT[v]}; ${filter(GLASS_BLUR[v])} }\n` +
      `:root [data-glass="${v}"][data-liquid] { -webkit-backdrop-filter: blur(${GLASS_BLUR[v]}px) saturate(180%); backdrop-filter: url(#ib-liquid-glass) blur(${GLASS_BLUR[v]}px) saturate(180%); }`,
  )
  .join('\n');

/*
 * Light around the pointer (components/CursorGlow.tsx): four coloured lobes. Each sits at
 * its own spot near the cursor (`--l<i>x` / `--l<i>y`, set from JS on the glow layer) and
 * fades out slowly, so neighbouring colours overlap and blend. `dx`/`dy`: resting offset from the cursor in px; `r`: radius;
 * `follow`: how quickly it catches up with the cursor each frame (lower trails further).
 */
export const LOBES: { color: string; dx: number; dy: number; r: number; follow: number }[] = [
  { color: 'lightBlue', dx: 0, dy: 0, r: 425, follow: 0.3 },
  { color: 'lightPurple', dx: 280, dy: -195, r: 520, follow: 0.11 },
  { color: 'lightPink', dx: 240, dy: 240, r: 475, follow: 0.07 },
  { color: 'lightTeal', dx: -280, dy: 210, r: 495, follow: 0.045 },
];
const lobe = ({ color: c, r }: (typeof LOBES)[number], i: number) =>
  `radial-gradient(circle calc(${r}px * var(--ls, 1)) at var(--l${i}x, -4000px) var(--l${i}y, -4000px), var(--c-${c}) 0%, ` +
  `color-mix(in srgb, var(--c-${c}) 75%, transparent) 35%, ` +
  `color-mix(in srgb, var(--c-${c}) 35%, transparent) 70%, transparent 100%)`;
const CURSOR_LIGHT_CSS = `:root [data-cursorglow] {
  background: ${LOBES.map(lobe).join(', ')};
  /* Hue drifts with where the pointer is on the page; brighter while it moves. */
  filter: hue-rotate(var(--hue, 0deg));
  opacity: var(--glow, 0.85);
}`;

export const GLASS_CSS = `
${variants}

:root [data-glass] {
  isolation: isolate;
  background-color: var(--g-bg);
  border: 0.5px solid var(--c-glassBorder);
  box-shadow: inset 0 1px 0 var(--c-glassHighlight), 0 0 0 0.5px var(--c-glassEdge), var(--shadow-glass);
  transition: background-color 0.3s ease, -webkit-backdrop-filter 0.3s ease, backdrop-filter 0.3s ease,
    box-shadow 0.3s ease, border-color 0.3s ease;
}

/* Liquid Glass: specular sheen that shifts on hover, and a light-catching edge. */
:root [data-glass]:not([data-glass="chrome"])::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0) 40%) no-repeat;
  background-size: 200% 200%;
  background-position: 0% 0%;
  mix-blend-mode: soft-light;
  transition: background-position 0.5s ease;
  z-index: 0;
}
:root [data-glass]:not([data-glass="chrome"]):hover::before { background-position: 25% 25%; }
:root [data-glass]:not([data-glass="chrome"])::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  pointer-events: none;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0) 55%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  opacity: 0.8;
}
:root [data-theme="dark"] [data-glass]:not([data-glass="chrome"])::after { opacity: 0.35; }

/* Header: clear at the top of the page, glass once content scrolls under it. */
:root [data-glass="chrome"] { will-change: transform; }
:root [data-glass="chrome"][data-scrolled="false"] {
  background-color: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  border-color: transparent;
  box-shadow: none;
}
:root [data-glass="chrome"][data-scrolled="true"] { --g-bg: var(--c-glassChromeScrolled); box-shadow: 0 0.5px 0 var(--c-divider); border-color: transparent; }
:root [data-glass][data-floating] { will-change: transform; }

/* Full-width bands (footer): plain frosted glass with one hairline on top. The sheen and
   bright edge suit small cards; stretched across the page they read as glare. */
:root [data-glass][data-flat] {
  border-width: 0.5px 0 0 0;
  border-color: var(--c-divider);
  box-shadow: none;
}
:root [data-glass][data-flat]::before,
:root [data-glass][data-flat]::after { display: none; }

/* iOS tab bar: docked to the bottom edge, a single hairline on top, no rounded glass edge. */
:root [data-glass][data-docked] {
  /* Pinned to the screen itself, not the app container, so it stays at the bottom edge
     when a phone browser shows or hides its toolbar. */
  position: fixed;
  bottom: 0;
  border-width: 0.5px 0 0 0;
  border-color: var(--c-divider);
  box-shadow: none;
}

/* Content panes (cards on Home): the header bar's frosted material (blur, saturation,
   hairline) with a thinner tint, so the pointer light shows through. No sheen. */
:root [data-glass][data-pane] {
  --g-bg: var(--c-glassPane);
  border: 0.5px solid var(--c-divider);
  box-shadow: var(--shadow-card);
}
:root [data-glass][data-pane]::before,
:root [data-glass][data-pane]::after { display: none; }

/* Buttons: plain frosted fill and a hairline, no sheen, glare edge or inner highlight. */
:root [data-glass="button"] {
  border-color: var(--c-divider);
  box-shadow: none;
}
:root [data-glass="button"]::before,
:root [data-glass="button"]::after { display: none; }

${CURSOR_LIGHT_CSS}

/* Page scroll views: React Native Web gives them translateZ(0), which (in Safari
   especially) keeps the glass inside from seeing the pointer light behind them. */
:root [data-pagescroll] { transform: none; }

/* Tinted panes keep their meaning: a danger or success border, an accent or revealed wash. */
:root [data-glass][data-pane][data-tone="danger"] { border: 1px solid var(--c-danger); }
:root [data-glass][data-pane][data-tone="success"] { border: 1px solid var(--c-success); }
:root [data-glass][data-pane][data-tone="accent"] {
  background-image: linear-gradient(var(--c-primarySoft), var(--c-primarySoft));
  border-color: var(--c-mist);
}
:root [data-glass][data-pane][data-tone="revealed"] {
  background-image: linear-gradient(var(--c-revealedSoft), var(--c-revealedSoft));
  border-color: var(--c-revealed);
}

/* Dimmed, slightly blurred backdrop behind dialogs. */
:root [data-dim] {
  background-color: var(--c-dim);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
}

@media (prefers-reduced-motion: reduce) {
  :root [data-glass]::before { transition: none; }
}

/* Readable everywhere: solid surfaces when blur is unsupported or transparency is reduced. */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  :root [data-glass] { background-color: var(--c-glassSolid); }
  :root [data-dim] { background-color: rgba(0, 0, 0, 0.5); }
}
@media (prefers-reduced-transparency: reduce) {
  :root [data-glass], :root [data-glass][data-liquid] {
    background-color: var(--c-glassSolid);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  :root [data-glass]::before { display: none; }
  :root [data-dim] { background-color: rgba(0, 0, 0, 0.5); -webkit-backdrop-filter: none; backdrop-filter: none; }
  :root [data-cursorglow] { display: none; }
}
`;

/** SVG filter behind the Liquid Glass edge refraction (subtle; Chromium only). */
export const LIQUID_FILTER_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="ib-liquid-glass" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise" />
    <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
    <feDisplacementMap in="SourceGraphic" in2="soft" scale="14" xChannelSelector="R" yChannelSelector="G" />
  </filter>
</svg>`;

type DataProps = { dataSet?: Record<string, string> };

/**
 * Props that turn a View into glass on web. `dataSet` becomes `data-*`
 * attributes in React Native Web; native builds ignore it.
 */
export function glassProps(variant: GlassVariant, extra: Record<string, string> = {}): object {
  if (Platform.OS !== 'web') return {};
  const props: DataProps = { dataSet: { glass: variant, ...extra } };
  return props;
}

/** Props for a content pane: the frosted card material, optionally tinted (see `data-tone`). */
export function paneProps(tone?: string): object {
  return glassProps('card', tone ? { pane: '', tone } : { pane: '' });
}

export function dataProps(data: Record<string, string>): object {
  if (Platform.OS !== 'web') return {};
  const props: DataProps = { dataSet: data };
  return props;
}
