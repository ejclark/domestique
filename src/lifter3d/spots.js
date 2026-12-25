/**
 * What the camera swings round to show, a lift: where in the rep he stops, the spot on his body, the angle, and one line.
 * One or two a lift, only where the main view hides something he must get right (technique-sheets, `views`).
 *   when: 'top' or 'bottom' of the rep. seat: see swing.js; `at` is worked out from the solved body, so it follows any build.
 */
const mid = (...p) => [0, 1, 2].map((i) => p.reduce((a, v) => a + v[i], 0) / p.length);
const both = (s, name) => mid(s.joints.L[name], s.joints.R[name]);

export const SPOTS = {
  'goblet-squat': {
    main: { round: 12, up: 5 },
    spots: [
      { when: 'top', line: 'Both palms under the top end', seat: { at: (s) => both(s, 'wrist'), round: 58, up: 12, tall: 0.62 } },
      { when: 'bottom', line: 'Feet shoulder width, weight between your knees', seat: { at: (s) => { const k = both(s, 'knee'), a = both(s, 'ankle'); return [k[0], (k[1] * 1.5 + a[1]) / 2.2, 0]; }, round: 90, up: 7, tall: 1.12 } },
    ],
  },
  'seated-ohp': {
    main: { round: 24, up: 6 },
    spots: [
      { when: 'bottom', line: 'Elbows a little in front, wrists over elbows', seat: { at: (s) => both(s, 'elbow'), round: 90, up: 6, tall: 1.05 } },
    ],
  },
};
