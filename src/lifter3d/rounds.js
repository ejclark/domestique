/**
 * The rest before a lift, its last part: he does the lift's three short steps slowly, one after the other, the way the list beside him has them (Eric,
 * Dec 26). A step on the list is a step he does; it is lit only while his body is where that step can be seen, and there he waits. A line of light runs
 * from the clock's bar under the lit words to the very joint they name (../strength/rest-wire.js), so the camera brings that joint to the line's side.
 * Two slow rounds, then one plain rep at the lift's own speed in the set's own view, without a word. Then he stands ready until they go.
 *
 * Data only here, and a clock: nothing draws, nothing loads three.js. live.js poses him and says where the joints are in the picture.
 *
 * A step: { say: the words, as the list has them (a test holds them to it), view: { round, up } (swing.js), at: where in the rep he waits, move: seconds to
 *   get there, hold: seconds he waits, home: seconds to go back to the start after it, still lit (0: he stays), near(good, all): the points that fill the picture, when it isn't all of him,
 *   blades: he draws his shoulder blades back in it, spot(s): the joint or place it names, mark(o): what the light draws there: { guide, line, fan, label }, each a list of lines of points
 *   in the room; guide is there as soon as the light lands, line comes with grow. o: { s: him now, good: him where he waits, loose: him before his blades are set, path: him all the way through the rep },
 *   grow: 'move' the line comes as he moves, 'hold' once he is there }
 */
import { SIDES, sign } from './rig.js';
import { add, sub, mul, dot, mix, unit, rad, clamp } from './maths.js';
import { levelAt } from './hold.js';
import { facingOf } from './spots.js';

/** Seconds: the camera from one step's place to the next. */
export const PACE = { swing: 1.45 };
/** How his shoulder blades stand before the first step of a press, and after it, degrees. */
export const LOOSE = { back: -6, up: 16 }, SET = { back: 16, up: -8 };

const mid = (a, b) => mul(add(a, b), 0.5);
const j = (s, d, name) => s.joints[d][name];
/** Him from his knees up, with room for his arms straight up. */
const fromKnees = (good, all) => all.filter((p) => p[0] > j(good, 'L', 'knee')[0] - 0.02).concat(SIDES.flatMap((d) => { const [x, y, z] = j(good, d, 'shoulder'), o = sign(d); return [[x - 0.02, y + 0.72, z + o * 0.16], [x - 0.02, y + 0.72, z - o * 0.1]]; }));

/** From where each shoulder was to where it goes, a little past it. */
const blades = ({ good, loose }) => ({ guide: [], line: SIDES.map((d) => { const a = j(loose, d, 'shoulder'), b = j(good, d, 'shoulder'); return [a, add(b, mul(unit(sub(b, a)), 0.05))]; }) });
/** The angle between his ribs and each upper arm, opening as the elbows come down: 45 degrees and no more. */
const elbows = ({ s, good, share }) => {
  const S = j(s, 'R', 'shoulder'), ribs = unit(sub(s.joints.hips, s.joints.neck)), arm = unit(sub(j(good, 'R', 'elbow'), j(good, 'R', 'shoulder'))), out = unit(sub(arm, mul(ribs, dot(arm, ribs))));
  const at = (a, r) => add(S, add(mul(ribs, Math.cos(rad(a)) * r), mul(out, Math.sin(rad(a)) * r))), open = 45 * share;
  return { guide: [], line: [[S, at(0, 0.36)], [S, at(open, 0.42)]], fan: [S, ...Array.from({ length: 19 }, (_, i) => at((open * i) / 18, 0.3))], label: { at: at(21, 0.47), text: '45°' } };
};
/** Straight up from the shoulder: where the weight ends. */
const over = ({ good }) => { const [x, y, z] = j(good, 'R', 'shoulder'), up = [[x, y, z], [x, y + 0.74, z]]; return { guide: [up], line: [up] }; };
/** Level through hip and knee. */
const thighs = ({ good }) => { const { hip, knee } = good.joints.R; return { guide: levelAt(mid(hip, knee), 0, 0.42).holds, line: [[hip, knee]] }; };
/** From each knee down to the toes under it. */
const knees = ({ s, good }) => ({ guide: [], line: SIDES.map((d) => { const a = j(good, d, 'ankle'), toes = add(a, mul(facingOf(good).ahead, 0.16)); return [j(s, d, 'knee'), [toes[0], 0.02, toes[2]]]; }) });
/** On the floor under the shoe, from the heel to the toes. */
const heel = (s) => { const a = j(s, 'R', 'ankle'); return add(add(a, mul(facingOf(s).ahead, -0.055)), [0, -0.045, sign('R') * 0.035]); };
const shoe = ({ good }) => { const a = j(good, 'R', 'ankle'), { ahead } = facingOf(good), on = (u) => { const p = add(a, mul(ahead, u)); return [p[0], 0.006, p[2] + sign('R') * 0.05]; }; return { guide: [], line: [[on(-0.1), on(0.22)]] }; };
/** The line his back keeps, on it, from his seat to his neck. */
const back = ({ good }) => { const { hips, neck } = good.joints, up = [0, 0.13, 0]; return { guide: [], line: [[add(hips, up), add(neck, up)]] }; };
/** Level across both shoulders. */
const square = ({ good }) => ({ guide: [], line: [[j(good, 'R', 'shoulder'), j(good, 'L', 'shoulder')]] });
/** The way a joint goes from the start of the rep to where it is now. */
const way = (d, name) => ({ s, path, share }) => ({ guide: [path.map((p) => j(p, d, name))], line: [[...path.slice(0, Math.max(1, Math.ceil(share * (path.length - 1)))).map((p) => j(p, d, name)), j(s, d, name)]] });
/** Straight down from the shoulder: where the arm hangs. */
const hangs = ({ good }) => { const [s, w] = ['shoulder', 'wrist'].map((n) => j(good, 'R', n)); return { guide: [], line: [[s, w]] }; };
/** The room that is left between the hand and the shoulder. */
const gap = ({ s }) => ({ guide: [], line: [[j(s, 'R', 'shoulder'), j(s, 'R', 'wrist')]] });

const HEAD_UP = (up) => ({ round: 90, up });
/** A press on his back: from high over his feet for the shoulders and elbows, then round to his other side, his head on the left, so the light comes to his near shoulder and crosses nothing. */
const press = (up) => [
  { say: 'Shoulder blades back and down', view: HEAD_UP(up), near: fromKnees, at: 0, move: 1.7, hold: 2.6, blades: true, spot: (s) => j(s, 'R', 'shoulder'), mark: blades, grow: 'move' },
  { say: 'Elbows halfway out', view: HEAD_UP(up), near: fromKnees, at: 1, move: 2.5, hold: 3.4, spot: (s) => j(s, 'R', 'elbow'), mark: elbows, grow: 'move' },
  { say: 'Finish over your shoulders', view: { round: 180, up: 4 }, at: 0, move: 2, hold: 3, spot: (s) => j(s, 'R', 'shoulder'), mark: over, grow: 'hold' },
];
/** From behind his right arm: he looks to the right, so the light comes to his elbow from the back and crosses nothing. */
const CURL = { round: 140, up: 5 }, ROW = { round: -66, up: 9 }, RIGHT = { round: 176, up: 2 };
export const ROUNDS = {
  'db-bench': press(68),
  'incline-press': press(50),
  'bodyweight-squat': [
    { say: 'Thighs level with the floor', view: RIGHT, at: 1, move: 2.6, hold: 2.8, spot: (s) => j(s, 'R', 'hip'), mark: thighs, grow: 'hold' },
    { say: 'Knees over your toes', view: { round: 98, up: 6 }, at: 1, move: 0, hold: 3.6, spot: (s) => j(s, 'R', 'knee'), mark: knees, grow: 'hold' },
    { say: 'Heels stay on the floor', view: RIGHT, at: 0, move: 2.6, hold: 1.8, spot: heel, mark: shoe, grow: 'move' },
  ],
  row: [
    { say: 'Back flat as the bench', view: { round: 4, up: 6 }, at: 0, move: 0, hold: 4, spot: (s) => add(s.joints.hips, [0, 0.13, 0]), mark: back, grow: 'hold' },
    { say: 'Chest faces the floor', view: ROW, at: 0, move: 0, hold: 3.8, spot: (s) => j(s, 'R', 'shoulder'), mark: square, grow: 'hold' },
    { say: 'Elbow to your back pocket', view: ROW, at: 1, move: 2.1, hold: 2.4, home: 1.7, spot: (s) => j(s, 'R', 'elbow'), mark: way('R', 'elbow'), grow: 'move' },
  ],
  curl: [
    { say: 'Arms hang straight down', view: CURL, at: 0, move: 0, hold: 4, spot: (s) => j(s, 'R', 'elbow'), mark: hangs, grow: 'hold' },
    { say: 'Only your forearms move', view: CURL, at: 1, move: 3, hold: 1, spot: (s) => j(s, 'R', 'elbow'), mark: way('R', 'wrist'), grow: 'move' },
    { say: 'Stop near your shoulders', view: CURL, at: 1, move: 0, hold: 3.4, home: 1.8, spot: (s) => j(s, 'R', 'shoulder'), mark: gap, grow: 'hold' },
  ],
};
/** The step that matters most, for a rest between two sets of the same lift: the one the camera's lesson shows wrong and right (tour.js). */
const MOST = { 'db-bench': 1, 'incline-press': 1, 'bodyweight-squat': 1, row: 1, curl: 1 };

const ease = (u) => { const x = clamp(u); return x * x * (3 - 2 * x); };
const sameView = (a, b) => a.view.round === b.view.round && a.view.up === b.view.up;
/** Which steps share a place to look from: the first of them is its name. */
export const seatOfStep = (ex, n) => ROUNDS[ex].findIndex((s) => sameView(s, ROUNDS[ex][n]));

function beatsOf(ex, rounds, only) {
  const all = ROUNDS[ex], list = Array.from({ length: rounds }, () => (only ? [MOST[ex]] : all.map((_, n) => n))).flat(), beats = [];
  let t = 0, k = 0;
  const push = (sec, b) => { if (sec > 0) beats.push({ from: t, to: t + sec, k0: k, k1: k, step: -1, go: 1, ...b }); t += sec; };
  list.forEach((n, i) => {
    const s = all[n], here = seatOfStep(ex, n), next = list[i + 1], sec = s.move + s.hold + (s.home ?? 0);
    const alone = only && s.at === 1 && !s.home ? (s.move || 2.4) : 0; // on its own it has to get there and back by itself
    if (alone && !s.move) { push(alone, { k1: s.at, cam: [here, here], step: n, u0: 0, whole: alone + sec }); k = s.at; push(sec, { cam: [here, here], step: n, u0: alone, whole: alone + sec, moved: alone }); } else {
      push(sec, { k1: s.at, cam: [here, here], step: n, u0: 0, whole: sec, moved: s.move, home: s.home ?? 0 }); k = s.home ? 0 : s.at;
    }
    if (alone && k) { push(alone, { k1: 0, cam: [here, here] }); k = 0; }
    const to = next === undefined ? 'set' : seatOfStep(ex, next);
    if (to !== here) push(PACE.swing, { cam: [here, to] });
  });
  return { beats, sec: t, first: seatOfStep(ex, list[0]) };
}

/** Rounds that fit in the room there is: two, one, the one step that matters most, or none. @param {string} ex @param {{room?: number, one?: boolean}} o one: only that step */
export function roundsOf(ex, { room = Infinity, one = false } = {}) {
  if (!ROUNDS[ex]) return null;
  for (const [rounds, only] of one ? [[1, true]] : [[2, false], [1, false], [1, true]]) { const b = beatsOf(ex, rounds, only); if (b.sec <= room) return clockOf(ex, b, { rounds, only }); }
  return null;
}

/**
 * at(t): t seconds since the first step was lit; before 0 he waits in the set's own view, and just before it the camera goes to the first step's place; after sec he is in the set's own view and does a plain rep.
 * @returns {{k: number, back: boolean, sec?: number, blades: number, cam: [number|'set', number|'set'], go: number, step: number, u: number, whole: number, share: number, there: number}}
 *   sec: seconds into a plain rep; blades: 0 loose .. 1 set; go: the camera's way; step: the one that is lit, -1 none; u: seconds it has been, whole: of how many; done: how many steps of this round are behind him;
 *   share: how far he has moved in it, there: seconds he has been where he waits
 */
function clockOf(ex, { beats, sec, first }, { rounds, only }) {
  const all = ROUNDS[ex], starts = beats.filter((b) => b.step >= 0 && all[b.step].blades && !b.u0).map((b) => b.from);
  const bladesAt = (t) => { if (!starts.length) return 1; const s = starts.filter((x) => x - PACE.swing <= t).at(-1); if (s === undefined) return 1; const u = t - s; return u < 0.5 ? 1 - ease((u + (s ? PACE.swing : 0)) / (s ? PACE.swing : 0.5)) : ease((u - 0.8) / 1.1); };
  const still = { k: 0, back: false, go: 1, step: -1, u: 0, whole: 0, share: 0, there: 0, done: 0 };
  const behind = (t) => { const last = beats.filter((x) => x.step >= 0 && x.to <= t).at(-1); return only || !last ? 0 : last.step + 1; };
  return {
    ex, sec, rounds, only, steps: all.map((s) => s.say),
    at(t) {
      if (t < 0) return { ...still, blades: 1, cam: ['set', first], go: clamp((t + PACE.swing) / PACE.swing) };
      if (t >= sec) return { ...still, blades: 1, cam: ['set', 'set'], sec: t - sec };
      const b = beats.find((x) => t < x.to), s = t - b.from;
      if (b.step < 0) { const u = s / (b.to - b.from); return { ...still, k: mix(b.k0, b.k1, ease(u)), back: b.k1 < b.k0, blades: bladesAt(t), cam: b.cam, go: b.cam[0] === b.cam[1] ? 1 : u, done: behind(t) }; }
      const u = b.u0 + s, len = b.to - b.from, moves = b.k1 !== b.k0, move = b.moved ?? len, home = b.home ?? 0, gone = home ? ease((s - (len - home)) / home) : 0;
      const out = moves ? ease(s / (all[b.step].move || len)) : 1, own = all[b.step].blades ? ease((u - 0.8) / 1.1) : out;
      return { k: moves ? mix(mix(b.k0, b.k1, out), 0, gone) : mix(b.k0, 0, gone), back: (moves && b.k1 < b.k0) || gone > 0, blades: bladesAt(t), cam: b.cam, go: 1, step: b.step, done: only ? 0 : b.step, u, whole: b.whole, share: moves || all[b.step].blades ? own * (1 - gone) : 1 - gone, there: b.u0 ? s : Math.max(0, s - move) };
    },
  };
}
