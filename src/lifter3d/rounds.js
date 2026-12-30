/**
 * The rest before a lift, its last part: he does the lift's three short steps slowly, one after the other, the way the list beside him has them (Eric,
 * Dec 26). A step on the list is a step he does; it is lit only while his body is where that step can be seen, and there he waits. A line of light runs
 * from the clock's bar under the lit words to the very joint they name (../strength/rest-wire.js), so the camera brings that joint to the line's side.
 * Two slow rounds, then one plain rep at the lift's own speed in the set's own view, without a word. Then he stands ready until they go.
 *
 * A step tapped or asked for (Eric, Dec 26: "see and target the individual steps ... or what to avoid"): the camera goes to it, it plays, and the walk goes on
 * from there. After the steps stands AVOID, the lift's one mistake: he does it right, then lets it go wrong, then right again. It is never part of the walk by itself.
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
/** A press on his back, from his other side, his head on the left, so the light comes to his near shoulder and crosses nothing. Only the elbows are looked at from high over his feet: how far out they go can't be seen from anywhere else. */
const press = (up) => [
  { say: 'Shoulders back and down', view: { round: 180, up: 6 }, near: fromKnees, at: 0, move: 1.7, hold: 2, blades: true, spot: (s) => j(s, 'R', 'shoulder'), mark: blades, grow: 'move' },
  { say: 'Elbows halfway out', view: HEAD_UP(up), near: fromKnees, at: 1, move: 2.5, hold: 3, spot: (s) => j(s, 'R', 'elbow'), mark: elbows, grow: 'move' },
  { say: 'Finish over your shoulders', view: { round: 180, up: 4 }, at: 0, move: 2, hold: 2.6, spot: (s) => j(s, 'R', 'shoulder'), mark: over, grow: 'hold' },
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
/** How far out his upper arm is, on the side it is drawn on: past the 45 degrees it should keep, which stay there as a guide. */
const tooWide = ({ s, good }) => {
  const S = j(good, 'R', 'shoulder'), ribs = unit(sub(good.joints.hips, good.joints.neck)), arm = unit(sub(j(good, 'R', 'elbow'), S)), way = unit(sub(j(s, 'R', 'elbow'), j(s, 'R', 'shoulder')));
  return { guide: [[S, add(S, mul(arm, 0.42))]], line: [[S, add(S, mul(ribs, 0.36))], [j(s, 'R', 'shoulder'), add(j(s, 'R', 'shoulder'), mul(way, 0.42))]] };
};
/** Where the knees should be, over the toes, and where they are. */
const caving = ({ s, good }) => ({ guide: knees({ s: good, good }).line, line: knees({ s, good }).line });
/** Level across his shoulders as they should be, and as they are. */
const twisted = ({ s, good }) => ({ guide: square({ good }).line, line: [[j(s, 'R', 'shoulder'), j(s, 'L', 'shoulder')]] });
/** Where the upper arm hangs, and where it has gone. */
const swinging = ({ s, good }) => { const [a, b] = ['shoulder', 'elbow'].map((n) => j(good, 'R', n)); return { guide: [[a, add(b, mul(sub(b, a), 0.4))]], line: [[j(s, 'R', 'shoulder'), j(s, 'R', 'elbow')]] }; };
const wide = (up) => ({ say: 'Elbows too wide', view: HEAD_UP(up), near: fromKnees, at: 1, move: 2.2, hold: 5.2, spot: (s) => j(s, 'R', 'elbow'), mark: tooWide, grow: 'hold' });
/** Straight through the wrists, elbow to knuckles. */
const stacked = (sides) => ({ good }) => ({ guide: [], line: sides.map((d) => [j(good, d, 'elbow'), good.grip[d].at]) });
/** His trunk, from the hips to the neck: the guide stays, whatever the arms do. */
const upright = ({ s, good }) => ({ guide: [[good.joints.hips, good.joints.neck]], line: [[s.joints.hips, s.joints.neck]] });
/** Under both shoes, heel to toes, on the floor. */
const soles = ({ good }) => { const { ahead } = facingOf(good); return { guide: [], line: SIDES.map((d) => [-0.09, 0.2].map((u) => { const p = add(j(good, d, 'ankle'), mul(ahead, u)); return [p[0], 0.004, p[2]]; })) }; };
/**
 * Steps that are not on the list of three: each is the one cue of a later set (../strength/set-cues.js), and the rest right before that set shows it, alone. So no set ever
 * reminds him of a thing nobody has shown him. They stand after the mistake, so the places of the three and of AVOID stay what they are.
 */
export const LATER = {
  'db-bench': [{ say: 'Feet flat', view: { round: 180, up: 6 }, at: 0, move: 0, hold: 4.4, spot: (s) => j(s, 'L', 'ankle'), mark: soles, grow: 'hold' }],
  'incline-press': [{ say: 'Wrist over elbow', view: HEAD_UP(16), near: fromKnees, at: 1, move: 2.4, hold: 3, spot: (s) => j(s, 'R', 'elbow'), mark: stacked(SIDES), grow: 'hold' }],
  curl: [
    { say: 'Wrists straight', view: CURL, at: 1, move: 2.6, hold: 2.8, spot: (s) => j(s, 'R', 'wrist'), mark: stacked(['R']), grow: 'hold' },
    { say: 'Body still', view: CURL, at: 1, move: 2.6, hold: 2.8, spot: (s) => mid(s.joints.hips, s.joints.neck), mark: upright, grow: 'hold' },
  ],
};
/** The lift's one mistake, as he can show it: a step like the others, and he drifts into it (live.js). Its words are the ones the camera's lesson has (tour.js wrong), whole. */
export const AVOID = {
  'db-bench': wide(68),
  'incline-press': wide(50),
  'bodyweight-squat': { say: 'Knees caving in', view: { round: 98, up: 6 }, at: 1, move: 2.4, hold: 5.2, spot: (s) => j(s, 'R', 'knee'), mark: caving, grow: 'hold' },
  row: { say: 'Chest twisting open', view: ROW, at: 1, move: 2.1, hold: 5.2, spot: (s) => j(s, 'R', 'shoulder'), mark: twisted, grow: 'hold' },
  curl: { say: 'Elbows swinging', view: CURL, at: 1, move: 2.4, hold: 5.2, spot: (s) => j(s, 'R', 'elbow'), mark: swinging, grow: 'hold' },
};
/** Every part of the walk by its number: the steps, then the mistake, then what only a later set's rest shows. */
export const partsOf = (ex) => [...ROUNDS[ex], AVOID[ex], ...(LATER[ex] ?? [])];
/** Seconds: him right, on his way to wrong or back, and wrong, once he is where the mistake shows. */
export const DRIFT = { right: 0.9, way: 0.8, wrong: 2.4 };
const driftAt = (s) => Math.min(ease((s - DRIFT.right) / DRIFT.way), 1 - ease((s - DRIFT.right - DRIFT.way - DRIFT.wrong) / DRIFT.way));

/** The step that matters most, for a rest between two sets of the same lift: the one the camera's lesson shows wrong and right (tour.js). */
const MOST = { 'db-bench': 1, 'incline-press': 1, 'bodyweight-squat': 1, row: 1, curl: 1 };

const ease = (u) => { const x = clamp(u); return x * x * (3 - 2 * x); };
const sameView = (a, b) => a.view.round === b.view.round && a.view.up === b.view.up;
/** Which steps share a place to look from: the first of them is its name. */
export const seatOfStep = (ex, n) => { const all = partsOf(ex); return all.findIndex((s) => sameView(s, all[n])); };

/** Where in the rep a step begins: where the one before it left him. */
const beginsAt = (ex, n) => { const { move, at, blades: b } = partsOf(ex)[n]; return move && !b ? 1 - at : at; };

/** list: the parts to play, one after the other; only: one alone, there and back; at: where in the rep he is when it begins */
function beatsOf(ex, list, only, at = 0) {
  const all = partsOf(ex), beats = [];
  let t = 0, k = at;
  const push = (sec, b) => { if (sec > 0) beats.push({ from: t, to: t + sec, k0: k, k1: k, step: -1, go: 1, ...b }); t += sec; };
  list.forEach((n, i) => {
    const s = all[n], here = seatOfStep(ex, n), next = list[i + 1], sec = s.move + s.hold + (s.home ?? 0);
    const alone = only && s.at === 1 && !s.home ? (s.move || 2.4) : 0; // on its own it has to get there and back by itself
    if (alone && !s.move) { push(alone, { k1: s.at, cam: [here, here], step: n, u0: 0, whole: alone + sec }); k = s.at; push(sec, { cam: [here, here], step: n, u0: alone, whole: alone + sec, moved: alone }); } else {
      push(sec, { k1: s.at, cam: [here, here], step: n, u0: 0, whole: sec, moved: s.move, home: s.home ?? 0 }); k = s.home ? 0 : s.at;
    }
    if (alone && k) { push(alone, { k1: 0, cam: [here, here] }); k = 0; }
    const to = next === undefined ? 'set' : seatOfStep(ex, next), needs = next === undefined ? 0 : beginsAt(ex, next);
    if (to !== here || k !== needs) { push(PACE.swing, { cam: [here, to], k1: needs }); k = needs; }
  });
  return { beats, sec: t, first: seatOfStep(ex, list[0]) };
}

/** Seconds he stands by the bench, already in the picture, before he sits down. */
export const WAITS = 0.6;
/**
 * The same rounds with his way onto the bench before them (way-in/lie-back.js): the camera stands still for all of it, and then goes to the first step's place.
 * at(t).on: seconds into the way, or left out once he lies there; landed: he is as good as there. Before the clock begins he stands by the bench, so he never lies there first and then gets up. @param {object} rounds roundsOf @param {number} way seconds it takes
 */
export function withWay(rounds, way) {
  const gets = WAITS + way, begins = gets + PACE.swing;
  return { ...rounds, gets, sec: rounds.sec + begins, at(t) { const m = rounds.at(t - begins); return t < gets ? { ...m, on: clamp(t - WAITS, 0, way), cam: ['on', 'on'], go: 1, landed: t > gets - 0.3 } : t < begins ? { ...m, cam: ['on', m.cam[1]] } : m; } };
}

/**
 * Rounds that fit in the room there is: two, one, the one step that matters most, or none. @param {string} ex @param {{room?: number, one?: boolean, say?: string, way?: number}} o one: only that step; say: the step it is, when not the one that matters most;
 *   way: seconds he takes to get into the lift, to be shown first: one round after it comes before two without it, and it is left out where the rest is too short
 */
export function roundsOf(ex, { room = Infinity, one = false, say = '', way = 0 } = {}) {
  if (!ROUNDS[ex]) return null;
  if (way && !one) { const after = roundsOf(ex, { room: room - WAITS - way - PACE.swing, say }); if (after) return withWay(after, way); }
  const named = partsOf(ex).findIndex((s) => s.say === say), which = named < 0 ? MOST[ex] : named;
  for (const [rounds, only] of one ? [[1, true]] : [[2, false], [1, false], [1, true]]) { const steps = ROUNDS[ex].map((_, n) => n), b = beatsOf(ex, only ? [which] : Array.from({ length: rounds }, () => steps).flat(), only); if (b.sec <= room) return { ...clockOf(ex, b, { rounds, only }), ...(only && named >= 0 && { says: partsOf(ex).map((s) => s.say), which }) }; }
  return null;
}

/**
 * From wherever he is to part n, and on from there: the steps that follow it, round and round, for as long as the room lasts, and n itself whatever there is.
 * @param {string} ex @param {number} n which of partsOf @param {{room?: number, from?: object}} o room: seconds, the way there not counted; from: the moment he is in now (at(t)), or none: the set's own view
 */
export function jumpTo(ex, n, { room = Infinity, from = null } = {}) {
  if (!ROUNDS[ex]?.[n] && n !== ROUNDS[ex]?.length) return null;
  const count = ROUNDS[ex].length, list = [n], begin = beginsAt(ex, n);
  let b = beatsOf(ex, list, false, begin);
  for (let next = n >= count - 1 ? 0 : n + 1; Number.isFinite(room) && list.length < 3 * count; next = (next + 1) % count) { const more = beatsOf(ex, [...list, next], false, begin); if (more.sec > room) break; list.push(next); b = more; }
  return clockOf(ex, b, { rounds: 1, only: false, from: from ?? { k: 0, blades: 1, cam: ['set', 'set'], go: 1 }, begin });
}

/**
 * at(t): t seconds since the first step was lit; before 0 he waits in the set's own view, and just before it the camera goes to the first step's place; after sec he is in the set's own view and does a plain rep.
 * @returns {{k: number, back: boolean, sec?: number, blades: number, cam: [number|'set', number|'set'], go: number, step: number, u: number, whole: number, share: number, there: number}}
 *   sec: seconds into a plain rep; blades: 0 loose .. 1 set; go: the camera's way; step: the one that is lit, -1 none; u: seconds it has been, whole: of how many; done: how many steps of this round are behind him;
 *   share: how far he has moved in it, there: seconds he has been where he waits
 */
function clockOf(ex, { beats, sec, first }, { rounds, only, from = null, begin = 0 }) {
  const all = partsOf(ex), starts = beats.filter((b) => b.step >= 0 && all[b.step].blades && !b.u0).map((b) => b.from);
  const bladesAt = (t) => { if (!starts.length) return 1; const s = starts.filter((x) => x - PACE.swing <= t).at(-1); if (s === undefined) return 1; const u = t - s; return u < 0.5 ? 1 - ease((u + (s ? PACE.swing : 0)) / (s ? PACE.swing : 0.5)) : ease((u - 0.8) / 1.1); };
  const still = { k: 0, back: false, go: 1, step: -1, u: 0, whole: 0, share: 0, there: 0, done: 0, drift: 0 };
  /** How many steps of the list have been shown one after the other, from its first: what was jumped over was not. */
  const behind = (t) => { if (only) return 0; let n = 0; for (const x of beats) { if (x.step < 0 || x.to > t) continue; n = x.step === 0 ? 1 : x.step === n && n ? n + 1 : 0; } return n; };
  const before = (b) => { const n = behind(b.from + 1e-6); return n === b.step ? n : 0; };
  return {
    ex, sec, rounds, only, steps: ROUNDS[ex].map((s) => s.say), avoid: AVOID[ex].say, jump: (n, o) => jumpTo(ex, n, o),
    at(t) {
      if (from && t < 0) { const u = clamp((t + PACE.swing) / PACE.swing); return { ...still, k: mix(from.k, begin, ease(u)), back: begin < from.k, blades: mix(from.blades ?? 1, all[beats[0].step].blades ? 0 : 1, ease(u)), cam: [from.go < 1 ? [...from.cam, from.go] : from.cam[1], first], go: u, drift: (from.drift ?? 0) * (1 - ease(u * 2)), to: beats[0].step }; }
      if (t < 0) return { ...still, blades: 1, cam: ['set', first], go: clamp((t + PACE.swing) / PACE.swing) };
      if (t >= sec) return { ...still, blades: 1, cam: ['set', 'set'], sec: t - sec };
      const b = beats.find((x) => t < x.to), s = t - b.from;
      if (b.step < 0) { const u = s / (b.to - b.from); return { ...still, k: mix(b.k0, b.k1, ease(u)), back: b.k1 < b.k0, blades: bladesAt(t), cam: b.cam, go: b.cam[0] === b.cam[1] ? 1 : u, done: behind(t) }; }
      const u = b.u0 + s, len = b.to - b.from, moves = b.k1 !== b.k0, move = b.moved ?? len, home = b.home ?? 0, gone = home ? ease((s - (len - home)) / home) : 0;
      const out = moves ? ease(s / (all[b.step].move || len)) : 1, own = all[b.step].blades ? ease((u - 0.8) / 1.1) : out;
      return { k: moves ? mix(mix(b.k0, b.k1, out), 0, gone) : mix(b.k0, 0, gone), back: (moves && b.k1 < b.k0) || gone > 0, blades: bladesAt(t), cam: b.cam, go: 1, step: b.step, done: before(b), u, drift: b.step === ROUNDS[ex].length ? driftAt(Math.max(0, s - move)) : 0, whole: b.whole, share: moves || all[b.step].blades ? own * (1 - gone) : 1 - gone, there: b.u0 ? s : Math.max(0, s - move) };
    },
  };
}
