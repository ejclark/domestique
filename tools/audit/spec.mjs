/**
 * What the persona audit measures: the Focus screen's readings, their sizes
 * on a Pixel 7a (412 CSS px wide), the colors they're drawn in, and the
 * controls a rider presses. Keep this in step with the CSS: each entry
 * names where its size comes from.
 *
 * Dial SVG text scales with the dial: about 1.57 CSS px per SVG unit at
 * 412 px (measured: the 100 W and 300 W figures sit 347 px apart in a
 * 500 px window, 180 units apart; scaled to the 412 px tile).
 */

export const PX_PER_UNIT = 1.57;

/** Theme tokens (theme.css) the readings are drawn in. */
export const THEMES = {
  night: { panel: '#0a1428', text: '#c8d3e6', strong: '#dbe4f2', muted: '#6f81a3', ok: '#a8d936', warn: '#e09a1c', accent: '#1aa8be', onPill: '#0b0f1a', pillOk: '#a8d936', pillWarn: '#e09a1c', pillBad: '#e0574f' },
  day: { panel: '#ffffff', text: '#050b18', strong: '#000000', muted: '#3e4a63', ok: '#3a6e00', warn: '#a35f00', accent: '#006f84', onPill: '#ffffff', pillOk: '#2f5c00', pillWarn: '#7a4400', pillBad: '#9e1f18' },
};

/** Zone colors (ring.js), used as text for the inner ring's reading. */
export const ZONES = {
  power: ['#7c8db5', '#3b82f6', '#3ddc84', '#ffb020', '#ff6a3d', '#ff4d6d', '#c084fc'],
  hr: ['#7c8db5', '#3b82f6', '#3ddc84', '#ffb020', '#ff4d6d'],
};

/**
 * The readings on the Focus screen.
 * role: primary = acted on mid-effort; reference = checked now and then;
 * label = names a reading. px: CSS font size at 412 px wide.
 * fg/bg: theme token names (bg 'panel' unless on a pill).
 */
export const READINGS = [
  { name: 'Big number', role: 'primary', px: 80, fg: 'strong', src: 'distill.css .num: --d x 0.22' },
  { name: 'On-target pill (in range)', role: 'primary', px: 33, fg: 'onPill', bg: 'pillOk', src: 'legible.css .dgap' },
  { name: 'Gap pill (push harder)', role: 'primary', px: 33, fg: 'onPill', bg: 'pillWarn', src: 'legible.css .dgap' },
  { name: 'Gap pill (ease off)', role: 'primary', px: 33, fg: 'onPill', bg: 'pillBad', src: 'legible.css .dgap' },
  { name: 'Side reading (bpm or W)', role: 'primary', px: 20.5 * PX_PER_UNIT, fg: 'strong', src: 'legible.css .zi-v: 20.5 units' },
  { name: 'Cadence (rpm)', role: 'primary', px: 20.5 * PX_PER_UNIT, fg: 'strong', src: 'legible.css .zi-cad-v: 20.5 units' },
  { name: 'Target range', role: 'reference', px: 21, fg: 'text', src: 'legible.css .dband' },
  { name: 'Step name', role: 'reference', px: 21, fg: 'accent', src: 'legible.css .dtag' },
  { name: 'Countdown on the strip', role: 'reference', px: 21, fg: 'text', src: 'legible.css .plan-next' },
  { name: 'Ring scale figures', role: 'reference', px: 13 * PX_PER_UNIT, fg: 'muted', src: 'legible.css .zr-num: 13 units' },
  { name: 'Units (watts, bpm, rpm)', role: 'label', px: 15, fg: 'muted', src: 'legible.css .unit' },
];

/** Controls pressed during a ride, in CSS px (smallest side). */
export const TARGETS = [
  { name: 'Easier / harder (−, +)', px: 62, src: 'measured in screenshot' },
  { name: 'Hold to stop', px: 62, src: 'measured in screenshot' },
  { name: 'View pills', px: 48, src: 'legible.css .views button' },
  { name: 'Dial key (?)', px: 48, src: 'legible.css .key-btn' },
];
