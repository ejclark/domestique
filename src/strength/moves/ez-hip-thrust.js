/**
 * EZ-bar hip thrust: upper back on the bench's long edge (the bench seen
 * end-on, its long side against a wall so it can't slide), the bar lifted
 * over the legs (small plates don't roll over the thighs) onto a thick pad
 * on the hip crease, the bar's straight middle on the hips, feet flat. The rep starts with the
 * hips down and drives up until the body is flat from knees to shoulders.
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues, not trial results (no source in sources.js covers form). The
 * poses are shared with the dumbbell hip thrust (db-hip-thrust.js).
 */
import { bench, leg, arm, add, front, mul, joints, rad } from '../figure.js';
import { tween } from '../tween.js';
import { ghostPose, wall, thickPad, ezEndSmall } from '../figure-legs.js';

export const BENCH = { x0: 8, x1: 46, y: 143 };
const FEET = { near: leg([122, 177], 0, -1), far: leg([118, 177], 0, -1) };
/** A thrust pose: hip, torso lean, hands on the load at the hips. */
export const thrust = (hip, lean, hands, more = {}) => ({ hip, lean, head: 35, legs: FEET, ...more, arms: { near: arm(hands, 1), far: arm(add(hands, [-3, 0]), 1) } });
/** Where the load sits: on the hip crease, out from the belly side. */
export const onHips = (j, r) => add(j.hip, mul(front(j), r));
/** The bench against the wall: the wall stops it sliding back under the thrust. */
export const benchKit = () => [...wall({ labelAt: [10, 100] }), ...bench(BENCH)];

/** Standing beside the bench (hip x hx), hands as given (null: hanging at the sides). */
export const standing = (hx, hands = null) => {
  const p = { hip: [hx, 99], lean: 1, head: 0, legs: { near: leg([hx + 4, 177], 0, -1), far: leg([hx - 2, 177], 0, -1) } };
  const sh = joints({ ...p, arms: { near: arm([hx, 120], -1), far: arm([hx, 120], -1) } }).shoulder;
  const w = hands ?? add(sh, [1, 54.4]);
  return { ...p, arms: { near: arm(w, -1), far: arm(add(w, [-3, -1]), -1) } };
};
/** The bench against the wall, seen from above (top-left x, y): its long side touches the wall. */
export const benchAbove = (x, y) => {
  const P = [{ k: 'rect', x, y, w: 74, h: 66, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'text', at: [x + 37, y + 11], s: 'from above', size: 8.5, c: 'text', anchor: 'middle', weight: 800 });
  P.push({ k: 'rect', x: x + 6, y: y + 16, w: 62, h: 4, rx: 1, c: 'panel', stroke: 'rule', sw: 1.2 });
  P.push({ k: 'text', at: [x + 37, y + 28], s: 'wall', size: 8, c: 'sub', anchor: 'middle', weight: 800 });
  P.push({ k: 'rect', x: x + 10, y: y + 32, w: 54, h: 13, rx: 2, c: 'panel', stroke: 'kit', sw: 1.8 });
  P.push({ k: 'text', at: [x + 37, y + 58], s: 'long side to wall', size: 8, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
};
/** A thrust pose with the hands on the load, r out from the hips. */
export const holding = (hip, lean, r) => thrust(hip, lean, onHips(joints(thrust(hip, lean, hip)), r));
/**
 * Where the pad's edge touches the back: 36 up from the hips, 12 below the shoulder joints, so just under the shoulder
 * blades as the words say, and a little into the pad. The same spot at both ends: the back turns on it and doesn't slide.
 */
const EDGE = [BENCH.x1, BENCH.y];
const turned = (lean, r) => { const [s, c] = [Math.sin(rad(lean)), Math.cos(rad(lean))]; return { ...holding([EDGE[0] - 36 * s + 7 * c, EDGE[1] + 36 * c + 7 * s], lean, r), edge: EDGE }; };
/** The two ends of the thrust for a load r out from the hips. */
export const ends = (r) => ({ top: turned(-90, r), low: turned(-50, r) });
/** How far the bar's middle sits out from the hips: on the pad's top. The hands go where the bar is. */
const BAR_OUT = 23.5;
const { top, low } = ends(BAR_OUT);
export const sit = thrust([62, 168], -10, [76, 165], { head: 5 });
// the way out: hips down on the floor, sitting up, the bar lifted off the hips onto the thighs
const down = thrust([62, 168], -10, [91, 134], { head: 5 });
/** Where the bar rests at the end: on the thighs just behind the knees. */
const onThighs = (j) => add(j.near.knee, [-3, -20]);
// set-up step 1: sitting, the bar on the thighs, about to slide up onto the pad on the hips
const ON_THIGHS = [90, 135];
const sitThighs = thrust(Object.assign([62, 168], { thighs: true }), -10, add(ON_THIGHS, [-9, 3]), { head: 5 });
/** The fault: the ribs and belly pushed up past the line from shoulders to knees, so the low back arches over; shoulders still on the pad. */
export const ARCHED = thrust([84, 133], -75, [86, 118], { upper: -108, head: 6 });
/** Shared rep cards (start low, top flat, down) for a load's two ends, with the load's own cue words. */
export const repCards = ({ top, low }) => ({
  start: {
    pose: low,
    say: 'Hips down, bench edge just under your shoulder blades. Feet hip-width, set so your shins are upright at the top.',
    cues: [{ word: 'Pad edge\nunder\nshoulder\nblades', part: 'shoulder', at: [6, 44] }, { word: 'Feet: shins\nupright on top', part: 'foot', at: [96, 60] }],
  },
  top: {
    pose: top,
    depthAt: { x0: 34, x1: 136, y: 116 },
    cues: [{ word: 'Chin tucked,\neyes forward', part: 'head', at: [6, 44] }, { word: 'Ribs down,\ntuck tailbone', part: 'chest', at: [6, 73] }, { word: 'Squeeze\nglutes', part: 'glutes', at: [106, 44] }],
    arrows: [{ a: [170, 104], b: [170, 56], label: 'up\n1 s', at: [194, 72], anchor: 'end' }],
  },
  down: {
    pose: tween(top, low, 0.45),
    ghost: 'top',
    cues: [{ word: 'Back pivots\non the edge', part: 'shoulder', at: [6, 62] }, { word: 'Heels\ndown', part: 'heel', at: [150, 140] }],
    arrows: [{ a: [150, 56], b: [150, 104], label: 'down\n2 s', at: [194, 70], anchor: 'end' }],
  },
});

export default {
  id: 'ez-hip-thrust',
  short: 'Hip thrust',
  starts: 'bottom',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'After dumbbell hip thrusts feel easy. Rest the bar\'s middle on a thick hip pad.',
  depth: 'knees, hips and shoulders in one line, no higher. Shins upright, chin tucked, eyes forward',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, tailbone tucked.',
  down: 'lower your hips until they are just above the floor, upper back still on the bench.',
  finish: 'Stop while you could still do 2-3 more good reps. Hips to the floor, bar onto your thighs, then to the floor beside you.',
  tooHeavy: 'your low back arches or you can\'t reach a straight line: take off the 10s and use the empty 20 lb bar.',
  mistake: { fault: 'Low back arches', fix: 'ribs down; stop at a straight line', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => benchKit(), // every Set up step is its own full-size card: each names the wall
  hold: (j, card) => ({ near: card === 'finish' ? ezEndSmall(onThighs(j), { clip: true }) : [...thickPad(j), ...ezEndSmall(j.hip.thighs ? ON_THIGHS : onHips(j, BAR_OUT), { clip: true })], far: [] }),
  cards: {
    // getting in is the hard part: the bar goes on (on a thick pad) while sitting, then the back goes onto the edge
    setup: {
      pose: low,
      frames: [
        // round 7: in order, one step a card: the bench to the wall first, then the bar on, then the back
        { pose: standing(92), still: true, say: 'Bench flat (0°), long side against a wall', hold: () => ({ near: [], far: [] }), extra: () => benchAbove(120, 36) },
        { pose: sitThighs, say: 'Clips on. Sit, bar on thighs, slide to hips', arrows: [{ a: [108, 128], b: [104, 158], bow: 0 }] },
        { pose: low, say: 'Shoulder blades on the pad edge' },
      ],
    },
    ...repCards({ top, low }),
    start: {
      ...repCards({ top, low }).start,
      say: 'Pad edge just under your shoulder blades, hands just outside your hips. Bar\'s straight middle over your hip bones.',
      cues: [...repCards({ top, low }).start.cues, { word: 'Hands just\noutside hips', part: 'hands', at: [96, 104] }],
    },
    finish: {
      pose: down,
      title: 'Set it down',
      cues: [{ word: 'Hips on the floor', part: 'hips', at: [70, 195] }, { word: 'Bar onto\nthighs', part: 'hands', at: [118, 92] }],
      arrows: [{ a: [108, 120], b: [166, 170], bow: -16, label: 'then\nfloor', at: [196, 136], anchor: 'end' }],
    },
    mistake: {
      behind: () => ghostPose(top), // the flat, shins-upright top behind the fault
      // the hips go past flat, the low back arches and the head tips back
      pose: ARCHED,
    },
  },
};
