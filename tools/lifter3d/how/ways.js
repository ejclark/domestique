/**
 * The way into and out of each lift, step by step, out of the shared parts (parts.ts): { lift: { card: how } }. how: a function (body, lift) -> a moment, or the name of
 * the card whose picture it shows again. The last step of a way in shows the start of the rep by itself (scenes.ts), so only what differs is written down.
 */
import { kneelIn } from '../../../src/lifter3d/way-in/split-squat.js';
import { slideIn } from '../../../src/lifter3d/way-in/hip-thrust.js';
import { unit, cross, mix } from '../../../src/lifter3d/maths.js';
import { barCurl, ezBar } from '../../../src/lifter3d/lifts/family-arms.js';
import { swung } from '../../../src/lifter3d/lifts/kit.js';
import goblet from '../../../src/lifter3d/lifts/goblet-squat.js';
import { takeBoth, takeOne, takeGoblet, takeBar, takeBeside, onAllFours, onThighs, lyingBack, leaning, lyingOn, limb, way, SIDES, LIES } from './parts.js';

const START = 'start', both = (o ) => (body) => takeBoth(body, o), floor = both({ on: 'floor' }), light = both({ on: 'floor', small: 10 });
/** Standing lifts with a dumbbell in each hand. */
const PAIR = { 'setup-1': START, 'setup-2': both(), finish: floor };
const SIDE = { round: 38, up: 14 }, RIGHT = { round: 138, up: 14 }, FLAT = { incline: 0, seat: 0 };
/** Presses on the bench: the dumbbells on the thighs, one kicked up, both up; and out again: both at the chest, knees up, rocked up to sitting. */
const press = (set, rest) => ({
  'setup-1': (body) => ({ ...onThighs(body, set), view: SIDE }),
  'setup-2': (body, lift) => ({ ...lyingBack(body, lift, { ...set, rest }), view: RIGHT }),
  finish: (body, lift) => ({ ...lyingBack(body, lift, { ...set, rest, up: 'both' }), view: SIDE }),
});
const SLANT = { incline: 30, seat: 10 }, TALL = { incline: 85, seat: 10 }, UP = { incline: 75, seat: 10 };
const barLift = (body) => takeBar(body, (pose) => barCurl(body.rig, pose, { ahead: 6, bend: 3, wide: 4 }), ezBar());
/** The dumbbell of the overhead extension at his chest, both hands under its top head: the hold of the goblet squat, sitting. */
const atChest = (body, lift) => { const sat = lift.pose(0, { push: 0, breath: 1, body }), g = goblet.pose(0, { push: 0, breath: 1 }); return { pose: { ...sat, blades: g.blades, arms: g.arms }, rest: leaning(UP, 0.002), bench: UP, gear: [{ ...goblet.gear[0], size: 0.65 }], hands: goblet.hands }; };
const bare = { empty: true };
const beside = (o ) => (body) => takeBeside(body, o);
/** The band let hang between long arms in front of him. */
const armsDown = (body, lift) => {
  const stood = lift.pose(0, { push: 0, breath: 1 }), arms = Object.fromEntries(SIDES.map((s) => [s, limb(swung(s, 10, 3), swung(s, 16, -8), { handle: way(s, 0.1, 0, 1) })]));
  return { pose: { ...stood, arms }, gear: [{ kind: 'band', at: ({ grip: { L, R } }) => ({ points: [L.at, ...[0.86, 0.6, 0.3, 0, -0.3, -0.6, -0.86].map((u) => [mix(R.at[0], L.at[0], (u + 1) / 2), mix(R.at[1], L.at[1], (u + 1) / 2) - 0.2 * (1 - u ** 4), mix(R.at[2], L.at[2], (u + 1) / 2)]), R.at] }) }] };
};
/** One moment of a lesson that is already made (way-in/). */
const kneel = (step, u) => (body, lift) => { const m = kneelIn(body, lift).moment(step, u), g = ['L', 'R'].map((s) => ({ kind: 'bell', at: () => m.bells[s] })); return { solved: m.solved, gear: [...g, { kind: 'toes' }] }; };
const slid = (body, lift) => {
  const { solved } = slideIn(body, lift).moment('low', 1), { hips, L, R } = solved.joints, side = unit([R.ankle[0] - L.ankle[0], 0, R.ankle[2] - L.ankle[2]]); // side: to his right, where the camera is
  return { solved, bench: FLAT, gear: [{ kind: 'bell', at: () => ({ at: [hips[0] + side[0] * 0.42, LIES.floor, hips[2] + side[2] * 0.42], axis: cross(side, [0, 1, 0]) }) }] };
};

export const WAYS = {
  'split-squat': { 'setup-1': START, 'setup-2': kneel('take', 1), finish: 'setup-2' },
  'reverse-lunge': PAIR, rdl: PAIR,
  'db-squat': { 'setup-1': both(), setup: START, finish: 'setup-1' },
  'goblet-squat': { 'setup-1': (body) => takeGoblet(body), finish: 'setup-1' },
  'sl-rdl': { 'setup-1': START, 'setup-2': (body) => takeOne(body), finish: (body) => takeOne(body, { on: 'floor' }) },
  curl: { 'setup-1': both(), finish: floor }, 'hammer-curl': { 'setup-1': both(), finish: floor }, ohp: { 'setup-1': both(), finish: floor },
  'lateral-raise': { 'setup-1': light, finish: 'setup-1' },
  'ez-curl': { 'setup-1': barLift, finish: 'setup-1' },
  'db-bench': press(FLAT, lyingOn()), 'incline-press': press(SLANT, leaning(SLANT, 0.0)),
  'close-press': { ...press(FLAT, lyingOn()), 'setup-1': press(FLAT, lyingOn())['setup-2'] },
  'seated-ohp': {
    'setup-1': (body) => onThighs(body, TALL),
    'setup-2': (body, lift) => ({ ...onThighs(body, { ...TALL, up: 'R', high: lift.pose(0, { push: 0, breath: 1 }).arms.R }), view: { round: 128, up: 10 } }),
    finish: 'setup-1',
  },
  triceps: { 'setup-1': () => ({ ...bare, gear: [], bench: UP }), 'setup-2': atChest, finish: 'setup-2' },
  row: { setup: beside(), finish: 'setup' }, kickback: { setup: beside({ small: 5 }), finish: 'setup' },
  'cs-row': {},
  'leg-extension': { 'setup-1': (_, lift) => ({ ...bare, bench: lift.bench }), finish: START },
  'leg-curl': { 'setup-1': (_, lift) => ({ ...bare, bench: lift.bench }), 'setup-2': (_, lift) => ({ ...onAllFours(), bench: lift.bench, gear: lift.gear }), finish: START },
  'band-pull-apart': { finish: armsDown },
  'db-hip-thrust': { 'setup-1': START, 'setup-2': 'setup-3', 'setup-3': slid, 'setup-4': START, finish: 'setup-3' },
};
