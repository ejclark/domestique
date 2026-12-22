/**
 * The moments each sketch shows, as glance models, so a test or the fidelity
 * gate (tools/fidelity/run.mjs) can draw the live view at exactly the sketch's
 * state. Sketch E2: 1:30 into a 3:00 VO2 interval, 204 W against 212-240 W on
 * a 150-270 W scale; its rest: 96 W under a 110 W ceiling on 0-160 W.
 */
export const MOMENTS = {
  'E2-active': {
    title: 'Interval 1 of 5 · VO2', leftMs: 90000, stepMs: 180000, frac: 0.5, value: 204, unit: 'W', zone: { key: 'Z4', name: 'Threshold' },
    state: 'under', rest: false, kind: 'work', band: [212, 240], scale: [150, 270], bandText: '212–240 W',
    say: 'Push above 212 W', gap: '8 W short', next: { text: 'Rest · 3 min under 110 W', name: 'Rest' },
  },
  'E2-rest': {
    title: 'Rest after interval 1 of 5', leftMs: 90000, stepMs: 180000, frac: 0.5, value: 96, unit: 'W', zone: { key: 'Z1', name: 'Recovery' },
    state: 'on', rest: true, kind: 'rest', band: [0, 110], scale: [0, 160], bandText: 'under 110 W',
    say: 'Easy, under 110 W', gap: '', next: { text: 'Interval 2 of 5 · 3 min at 212-240 W', name: 'Interval 2 of 5' },
  },
};

/** Which live drawing stands for which sketch: module and export under src/, and the view's lens ('' = Bars). */
export const VIEWS = {
  'E2-active': { module: 'glance-sketch.js', draw: 'barsSvg', lens: '' },
  'E2-rest': { module: 'glance-sketch.js', draw: 'barsSvg', lens: '' },
};
