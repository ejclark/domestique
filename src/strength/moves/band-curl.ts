/**
 * Band curl: stand on the middle of the band, an end (or handle) in each
 * hand, palms forward, seen side-on. The rep starts at the bottom, arms
 * straight. The band pulls hardest at the top, so the lowering is where
 * control matters. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.ts. Cues are standard
 * coaching cues, not trial results (no source in sources.ts covers form).
 */
import { add } from '../figure.ts';
import { biceps, standSide, curlHand, bandLine, bandUnderfoot, bandInset } from '../figure-arms.ts';

const UNDER = [115, 179]; // the band's middle, under the middle of the feet
const bottom = standSide(curlHand(84));
const top = standSide(curlHand(-55, { upperDeg: 10 }));
const lime = (j) => biceps(j);
const grip = (w, faint?) => [{ k: 'cap', a: add(w, [-1, -6]), b: add(w, [1, 6]), w: 4, c: faint ? 'far' : 'kit' }];

export default {
  id: 'band-curl',
  short: 'Band curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.ts biceps()
  tempo: { down: 2, up: 1 },
  depth: 'curl until your hands reach your shoulders',
  up: 'curl both arms together to your shoulders. Elbows stay close to your ribs.',
  mistake: { fault: 'Elbows drift forward', fix: 'elbows by your sides; drifting? Lighter band', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => bandUnderfoot(90, 124),
  hold: (j) => ({
    near: [...bandLine(UNDER, j.near.wrist, { bow: 0 }), ...grip(j.near.wrist)],
    far: [...bandLine(add(UNDER, [-4, 0]), j.far.wrist, { bow: 0, faint: true }), ...grip(j.far.wrist, true)],
  }),
  cards: {
    setup: {
      pose: bottom,
      extra: () => bandInset(118, 34, 'both feet on it'),
    },
    start: {
      pose: bottom,
      extra: lime,
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 128, x1: 160, y: 56 },
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22)),
      ghost: 'top',
      extra: lime,
    },
    mistake: {
      // the upper arm swings forward, so the shoulder takes the load
      pose: standSide([136, 52], { farOff: [-6, 4] }),
      extra: () => [
        { k: 'circle', at: [103, 80], r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[96, 80], [70, 96]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [14, 104], s: 'elbow here', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
  },
};
