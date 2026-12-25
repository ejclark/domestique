/**
 * EZ-bar curl, standing, palms up on the angled grips, seen side-on: the
 * light plate shows as a small ring at the hands. Set up is two steps on
 * the floor (fix list r7: load it on the floor, not on the pad): 1 the bar
 * loaded where it lies, a plate each side and the spring clips drawn in a
 * front view (r4: beginners didn't know what "clips" were); 2 squat down,
 * back flat, bar close, and lift it. The rep starts at the bottom (arms
 * straight, bar at the thighs), and the Finish card sets it back on the
 * floor the same way. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { add, arrow, leg, arm } from '../figure.js';
import { biceps, standSide, curlHand, ezLight, ezGripPanel } from '../figure-arms.js';

const bottom = standSide([113.6, 103], { farOff: [-2, 0] }); // the bar rests on the front of the thighs, not in them
// forearms near vertical, the elbow straight under the shoulder at the ribs (r4: it drifted ahead)
const top = standSide(curlHand(-60, { upperDeg: 0 }), { farOff: [1, 0] }); // r9: inside the elbow's 150°
// r7: the bar is loaded and picked up on the floor (not on the pad): squat down, hips back and low,
// back flat, arms straight down to the bar by the shins
const ON_FLOOR = [127, 169.5]; // the hands on the bar, its 5 lb plate resting on the floor
const pick = {
  hip: [74, 141], lean: 58, head: -14,
  legs: { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) },
  arms: { near: arm(ON_FLOOR, 1), far: arm(add(ON_FLOOR, [-2, 0]), 1) },
};
// set-up step 1: standing to the right of the bar, out of its way
const beside = {
  hip: [163, 98], lean: 0, head: 0,
  legs: { near: leg([165, 177], 0, -1), far: leg([161, 177], 0, -1) },
  arms: { near: arm([166, 104], 1), far: arm([163, 103], 1) },
};
/** The bar lying on the floor, seen from the front: a plate on each end, a spring clip hard against each plate. */
function floorBar(cx = 78, cy = 168, h = 56) {
  const z = 8;
  const bar = [[cx - h, cy], [cx - h * 0.42, cy], [cx - h * 0.3, cy - z], [cx - h * 0.18, cy + z], [cx - h * 0.06, cy],
    [cx + h * 0.06, cy], [cx + h * 0.18, cy + z], [cx + h * 0.3, cy - z], [cx + h * 0.42, cy], [cx + h, cy]];
  const P = [{ k: 'line', pts: bar, w: 3, c: 'kit' }];
  const word = (at, s) => ({ k: 'text', at, s, size: 11, c: 'cyan', anchor: 'middle', weight: 800 });
  for (const sd of [-1, 1]) {
    const px = cx + sd * h * 0.72;
    P.push({ k: 'rect', x: px - 3.5, y: cy - 13, w: 7, h: 26, rx: 2, c: 'panel', stroke: 'kit', sw: 2 }); // the plate, on the floor
    const kx = cx + sd * h * 0.88; // the clip, hard against the plate's outside
    P.push({ k: 'line', pts: [[kx - sd, cy - 4], [kx - sd * 4, cy - 12]], w: 2, c: 'kit' }, { k: 'line', pts: [[kx + sd, cy - 4], [kx + sd * 4, cy - 12]], w: 2, c: 'kit' });
    P.push({ k: 'rect', x: kx - 3, y: cy - 5, w: 6, h: 10, rx: 1.5, c: 'kit' });
    P.push({ k: 'circle', at: [kx, cy - 3], r: 10, c: 'none', stroke: 'cyan', sw: 1.8 });
  }
  // one end named: the plate goes on first, then the clip hard against it
  P.push(word([cx - h * 0.72, cy - 40], '1 plate'), { k: 'line', pts: [[cx - h * 0.72, cy - 36], [cx - h * 0.72, cy - 16]], w: 1.4, c: 'cyan' });
  P.push(word([cx + h * 0.88, cy - 40], '2 clip'), { k: 'line', pts: [[cx + h * 0.88, cy - 36], [cx + h * 0.88, cy - 14]], w: 1.4, c: 'cyan' });
  P.push({ k: 'text', at: [cx, 74], s: 'the bar on the floor,', size: 10, c: 'sub', anchor: 'middle', weight: 800 });
  P.push({ k: 'text', at: [cx, 87], s: 'from the front', size: 10, c: 'sub', anchor: 'middle', weight: 800 });
  return P;
}
const lime = (j) => biceps(j);
const gripPanel = () => ezGripPanel(118, 34, 'palms up', { bends: 'outer bends' });
const gripPanelLeft = () => ezGripPanel(6, 34, 'palms up', { bends: 'outer bends' });

export default {
  id: 'ez-curl',
  short: 'EZ curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  // r7: load and lift it on the floor; "outer bends" in words a beginner can find
  setup: 'Bend your knees, back flat, hands on the outer bends (farthest from the middle).',
  depth: 'curl until your forearms are nearly upright, the bar near your upper chest',
  up: 'curl until your forearms are nearly upright. Elbows by your sides, wrists straight, body still.',
  down: 'lower slowly until your arms are straight. Stop while you could still do 2-3 more good reps.',
  finish: 'Bar to your thighs. Bend your knees and squat down, back flat, bar close, and set it on the floor.',
  // r5: the fix is the body cue; the exact lighter load (from the 30 lb first-session start) is the Too heavy line under it
  mistake: { fault: 'Leaning back to lift', fix: 'elbows pinned, body still', parts: ['back'] },
  // r7: the bar's weight is an estimate, so the lighter steps say "about"
  tooHeavy: 'you lean back or your elbows swing forward. Swap the 5s for 2.5s (about 25 lb), then the empty bar.',
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: ezLight(add(j.near.wrist, [1, 1])), far: [] }),
  cards: {
    setup: {
      // r7: two steps on the floor: 1 load it (a plate each side, clips on), 2 squat down and lift it
      frames: [
        {
          pose: beside,
          still: true, // about the gear, not a move: the loop starts at the bar
          say: 'Load the bar on the floor: a plate each side, clips on',
          hold: () => ({ near: [], far: [] }),
          kit: () => floorBar(),
        },
        {
          pose: pick,
          say: 'Squat down, back flat',
          cues: [
            { word: 'Bar close', part: 'hands', at: [136, 130] },
            { word: 'Back flat', part: 'back', at: [112, 50] },
            { word: 'Bend the\nknees', part: 'knee', at: [6, 124] },
          ],
          behind: gripPanelLeft, // a panel, not the load: the get-in loop carries only the load
        },
      ],
    },
    start: {
      pose: bottom,
      say: 'Arms straight, bar resting at your thighs, palms up, elbows close to your ribs.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [138, 126] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 84] },
      ],
      extra: (j) => [...lime(j), ...gripPanel()],
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 132, x1: 164, y: 54 },
      cues: [
        { word: 'Elbows by\nyour sides', part: 'elbow', at: [6, 92] },
        { word: 'Body\nstill', part: 'hips', at: [6, 140] },
        { word: 'Wrists\nstraight', part: 'hands', at: [130, 140] },
      ],
      arrows: [{ a: [152, 124], b: [164, 78], bow: 16, label: 'up\n1 s', at: [170, 104] }],
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22), { farOff: [-2, 0] }),
      ghost: 'top',
      cues: [
        { word: 'Slow, all\nthe way', part: 'hands', at: [130, 142] },
        { word: 'No lean\nback', part: 'back', at: [6, 110] },
      ],
      arrows: [{ a: [146, 60], b: [140, 106], bow: -14, label: 'down\n2 s', at: [160, 82] }],
      extra: lime,
    },
    finish: {
      title: 'Set it down',
      pose: pick,
      cues: [
        { word: 'Back\nflat', part: 'back', at: [6, 60] },
        { word: 'Bend the\nknees', part: 'knee', at: [6, 110] },
        { word: 'Bar on\nthe floor', part: 'hands', at: [136, 134] },
      ],
    },
    mistake: {
      // torso thrown back, hips forward, to heave the bar up
      pose: standSide([118, 72], { hip: [104, 98], lean: -16, head: 8, farOff: [-2, 0] }),
      extra: () => arrow([80, 64], [58, 74], { c: 'amber', w: 3, dash: [4, 3], bow: 6 }),
    },
  },
};
