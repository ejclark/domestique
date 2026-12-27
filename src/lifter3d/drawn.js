/**
 * What is drawn in the room beside him, in chalk (chalk.js), as a commentator draws on a replay (Eric, Dec 27): one shared part, told by a few words per lift (MARKS).
 * One mark at a time, drawn while he watches, each the answer to a question the picture alone leaves open. Never on his skin and never a color on a muscle: a mark stands
 * behind the arm, on the floor, or in the air on the camera's side of him. Every line is where the thing really goes: none is straightened, and words that say two things
 * are in line show only while they are.
 *
 * WHAT A MARK REFERS TO: the lifter's own body first, the bench second, because benches differ (Eric, Dec 27).
 *
 * A LIFT GETS A LINE by one entry in MARKS: MARKS[id] = { side: [mark, ..], front: [mark, ..] }, one mark a rep, round and round; front: only when he is seen from the front, else side.
 *   { trail: { of, off, head, back, ticks, drop } }   the way something goes, drawn as it goes
 *       of     what holds the chalk: 'weight', or a joint: 'hips', 'R.hip', 'L.knee'
 *       off    metres from there to the plane the line is on: behind the arm, or out beside him
 *       flat   out beside him it only lines up with him from square at his side: true: it is wiped once the camera leaves there
 *       head   an arrow's head at the far end; back: the way back too, thin, beside it
 *       pace   as broad as it goes slowly there: drawn as he moves, so slow and thick are seen together and nobody has to be told (Eric, Dec 27)
 *       ticks  where it starts and stops, each only while it is there: { of: 'front' } the front end of the weight, { of: 'path' } the line's own ends; way: how the tick lies.
 *              hand: { of, long }: the start tick runs on up to that hand on the bench, if it stands under it: from the wrist no further than `long`, a hand
 *       drop   { to, within, say }: at the bottom a plumb line on down to that joint, and the words, if the joint is no further than `within` metres from it, else neither
 *   { gap: { under, say } }      the room between a joint and the floor, at the end of the rep
 *   { prints: { say } }          the soles of both feet, on the floor
 *
 *   const hand = makeHand(ex, { at(name, k), good(k), speed(k) })   at: where that is at k of the rep; good: him solved there. All of it is asked once, here: later pictures move nothing
 *   hand.keep(front)         points that have to be in the picture for the mark and its words to be read
 *   hand.at({ k, back, by, on, front, square }) -> { strokes: [..] for chalk.js, say: { at, text, show } or null }   by: ms since the last picture; on: may anything be drawn now;
 *                            front: is he seen from the front; square: from square at his side
 */
import { turn as rotate, add, sub, mul, unit, clamp, mix, smooth, cross } from './maths.js';

/** All chalk looks alike, and is set here (how rough it is: ROUGH in chalk.js). tone: the light blue of the one cue in a set and the step in a rest, --cue. The rest is metres. */
export const CHALK = { tone: 0x9be9f6, pull: 0.03, back: 0.011, floor: 0.022, tick: 0.02, drop: 0.016, print: 0.014 };
export const TONE = CHALK.tone;
/** Seconds: a mark on the floor from its first end to its last, how long a mark that is over takes to be wiped. */
const DRAW = 0.9, WIPE = 0.5;
/** What is left of a stroke once the next one is being drawn. */
const LEFT = 0.6;

const some = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** A stroke begins and ends light, as a hand has it. */
const pressed = (w, a = 0.1, b = 0.1) => (u) => w * (0.45 + 0.55 * smooth(0, a, u)) * (0.5 + 0.5 * smooth(0, b, 1 - u));
const line = (pts, wide, ink = 1, tone = CHALK.tone) => ({ pts, wide: typeof wide === 'function' ? wide : () => wide, ink: typeof ink === 'function' ? ink : () => ink, tone });
/** Two short strokes back from the end of a line: which way it went. */
function head(pts, size, wide, ink, face) {
  const end = pts.at(-1), way = unit(sub(end, pts[Math.max(0, pts.length - 6)])), out = unit(cross(way, face)); return [1, -1].map((s) => line(some(8, (u) => add(end, add(mul(way, -size * u), mul(out, s * size * 0.62 * u)))), pressed(wide, 0.02, 0.5), ink));
}

/**
 * How broad the pull is where the weight goes at that speed, for a try (Eric, Dec 27: "more headroom"): a pen that goes slowly leaves more. As much chalk in all as the even line has, and one
 * swell at each end, never a wobble. speed(k): metres a second. @returns {number[]} 41 widths, metres
 */
export function widths(speed, wide = CHALK.pull) {
  const v = some(40, (k) => Math.max(speed(k), 0.01)), mid = [...v].sort((a, b) => a - b)[20], raw = v.map((x) => clamp((mid / x) ** 1.1, 0.4, 2.4)), soft = raw.map((_, i) => { const near = raw.slice(Math.max(0, i - 3), i + 4); return near.reduce((a, b) => a + b, 0) / near.length; }), mean = soft.reduce((a, b) => a + b, 0) / 41;
  return soft.map((x) => (wide * x) / mean);
}
/** A short straight stroke through a point: way: which way it lies, half: half as long as it is. */
const tick = (p, way, half, wide, o) => line(some(10, (u) => add(p, mul(way, mix(-half, half, u)))), pressed(wide, 0.15, 0.15), o);
/** Comes and goes in under a quarter of a second. */
const fade = (x, on, by) => clamp(x + (on ? by : -by) / 220);

/** The way something goes. The way back runs a finger's width beside the way out, so both can be seen: broad where he works, thin where he lets it down slowly. */
function trail({ of, off, head: arrow, back: returns, pace, ticks, drop }, { at: place, speed }) {
  const wide = pace && widths(speed), broad = (k) => { const n = clamp(k) * 40, i = Math.min(39, Math.floor(n)); return mix(wide[i], wide[i + 1], n - i); };
  const pts = some(40, (k) => add(place(of, k), off)), flat = unit(off), beside = pts.map((p, i) => add(p, mul(unit(cross(sub(pts[Math.min(i + 1, 40)], pts[Math.max(i - 1, 0)]), flat)), -0.03)));
  const cut = (list, k) => { const n = k * 40, i = Math.floor(n); return [...list.slice(0, i + 1), ...(i < 40 ? [add(list[i], mul(sub(list[i + 1], list[i]), n - i))] : [])]; };
  const stops = ticks && [0, 1].map((k) => add(ticks.of === 'path' ? pts[k * 40] : place(ticks.of, k), ticks.off ?? [0, 0, 0]));
  const palm = ticks?.hand && place(ticks.hand.of, 0), ahead = palm && (stops[0][0] - palm[0]) * Math.sign(ticks.off[0]), under = palm && ahead >= 0 && ahead <= ticks.hand.long;
  const mark = (i, o) => (i === 0 && under ? line(some(16, (u) => [stops[0][0], mix(stops[0][1] - 0.085, palm[1] - 0.03, u), stops[0][2]]), pressed(CHALK.tick, 0.08, 0.08), o) : tick(stops[i], ticks.way, ticks.half ?? 0.085, CHALK.tick, o));
  const foot = drop && place(drop.to, 1), end = pts[40], true_ = drop && Math.abs(foot[0] - end[0]) <= drop.within, low = drop && [end[0], foot[1], end[2]], word = drop && [end[0], 0.004, end[2]];
  let out = 0, home = 1, reps = 0, was = null, tip = 0, near = [0, 0], down = 0;
  return {
    keep: () => (true_ ? [low, [word[0], -0.1, word[2]]] : []),
    clear() { out = 0; home = 1; reps = 0; was = null; tip = 0; near = [0, 0]; down = 0; },
    draw({ k, back, by }, o) {
      if (was && was.back && !back) reps += 1; was = { back };
      if (back) home = Math.min(home, k); else out = Math.max(out, k);
      tip = out > 0.96 ? clamp(tip + by / 260) : 0;
      const fresh = (u, now, own) => (own && u <= now ? 1 : LEFT), list = [], a = cut(pts, out);
      list.push(line(a, (u) => (wide ? pressed(1, 0.09, 0.02)(u * out) * broad(u * out) : pressed(CHALK.pull, 0.12, 0.06)(u * out)), (u) => o * (reps ? fresh(u * out, k, !back) : back ? LEFT + 0.25 : 1)));
      if (tip && arrow) list.push(...head(pts, 0.085 * tip, CHALK.pull * 0.8, o * (back ? LEFT + 0.25 : 1), flat));
      if (returns && home < 0.98) { const b = cut([...beside].reverse(), 1 - home); list.push(line(b, CHALK.back, (u) => o * (reps ? fresh(u * (1 - home), 1 - k, back) : back ? 1 : LEFT))); }
      if (stops) { near = near.map((x, i) => fade(x, Math.abs(k - i) < 0.14, by)); near.forEach((x, i) => x > 0.02 && list.push(mark(i, o * x))); }
      if (true_) { down = fade(down, k > 0.9, by * 0.6); if (down > 0.02) list.push(line(some(12, (u) => [end[0], mix(end[1], low[1], u * down), end[2]]), pressed(CHALK.drop, 0.05, 0.05), o)); }
      return { strokes: list, say: true_ && down > 0.02 ? { at: word, text: drop.say, show: o * smooth(0.5, 1, down), under: true } : null };
    },
  };
}

/** The room under a joint at the end of the rep: a line on the floor and one under the joint. */
function gap({ under, say }, { at }) {
  const low = at(under, 1), near = low[2] + 0.07, floor = [low[0], 0.004, near], joint = [low[0], low[1] - 0.058, near]; let deep = 0;
  return {
    keep: () => [[floor[0], -0.1, near + 0.03]],
    clear() { deep = 0; },
    draw({ k, by }, o) {
      deep = fade(deep, k > 0.82, by); if (deep < 0.02) return { strokes: [], say: null };
      return { strokes: [tick(floor, [1, 0, 0], 0.17, CHALK.tick, o * deep), tick(joint, [1, 0, 0], 0.13, CHALK.drop, o * deep)], say: { at: [floor[0], 0, near + 0.03], text: say, show: o * deep, under: true } };
    },
  };
}

/** Both soles, drawn round the shoes on the floor as steps are on a dance chart, first the front one. A foot that stands on its toes gets its whole sole, where it would be. */
function prints({ say }, { good }) {
  const { joints, feet } = good(0), sole = (side) => {
    const turn = (v) => rotate(feet[side], v), way = unit([turn([0, 0, 1])[0], 0, turn([0, 0, 1])[2]]), across = [way[2], 0, -way[0]], ball = add(joints[side].ankle, turn([0, -0.07, 0.125]));
    const half = (t) => 0.018 + (0.036 + 0.016 * smooth(0.3, 0.75, t)) * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 4)), spot = (t, e) => { const p = add(add(ball, mul(way, mix(-0.215, 0.125, t))), mul(across, e * half(t))); return [p[0], 0.004, p[2]]; };
    return [...some(30, (u) => spot(0.5 - 0.5 * Math.cos(Math.PI * u), 1)), ...some(30, (u) => spot(0.5 + 0.5 * Math.cos(Math.PI * u), -1))];
  };
  const both = ['L', 'R'].map(sole).sort((a, b) => (a[0][0] - b[0][0]) * Math.sign(joints.crown[0] - joints.hips[0] || 1) * -1), toe = both[0][30], word = [toe[0], 0.004, 0]; let t = 0;
  return {
    keep: () => [...both.flatMap((p) => [p[0], p[15], p[30], p[46]]), [word[0], -0.12, 0]],
    clear() { t = 0; },
    draw({ by }, o) {
      t += by / 1000; const list = both.map((p, i) => { const u = smooth(0, DRAW, t - 0.15 - i * DRAW * 0.8); return u > 0.02 && line(p.slice(0, 2 + Math.round(u * (p.length - 2))), CHALK.print, o); }).filter(Boolean);
      return { strokes: list, say: { at: word, text: say, show: o * smooth(DRAW * 1.8, DRAW * 2.1, t), under: true } };
    },
  };
}
const KINDS = { trail, gap, prints };

/** What there is to draw on each lift, in the words told at the top. */
export const MARKS = {
  row: { side: [{ trail: { of: 'weight', off: [0, 0, -0.14], head: true, back: true, pace: true, ticks: { of: 'front', way: [0, 1, 0], off: [0.012, 0, 0], hand: { of: 'L.wrist', long: 0.21 } } } }] },
  'split-squat': {
    side: [{ trail: { of: 'R.hip', off: [0, 0, 0.56], flat: true, ticks: { of: 'path', way: [1, 0, 0], half: 0.07 }, drop: { to: 'R.knee', within: 0.05, say: 'knee under hip' } } }, { gap: { under: 'R.knee', say: 'knee just off the floor' } }],
    front: [{ prints: { say: 'hip width apart' } }],
  },
};

export function makeHand(ex, o, marks = MARKS[ex]) {
  if (!marks) return null; const make = (list) => (list ?? []).map((m) => { const [kind] = Object.keys(m); return { ...KINDS[kind](m[kind], o), flat: m[kind].flat, show: 0 }; });
  const side = make(marks.side), front = make(marks.front), all = [...side, ...front]; let reps = 0, was = null;
  const wipe = (m) => { m.show = 0; m.clear(); };
  return {
    at({ k, back, by = 0, on = true, front: seen = false, square = true }) {
      if (was && was.back && !back) reps += 1; was = { back }; const list = seen && front.length ? front : side, next = on ? list[reps % list.length] : null, now = next?.flat && !square ? null : next, strokes = []; let say = null;
      for (const m of all) {
        m.show = clamp(m.show + (m === now ? by / 200 : -by / (m.flat && !square ? 120 : 1000 * WIPE))); if (m !== now && !m.show) { m.clear(); continue; }
        const d = m.draw({ k, back, by }, Math.max(m.show, 0.001)); strokes.push(...d.strokes); if (d.say && (m === now || !say)) say = d.say;
      }
      if (!on && !strokes.length) { reps = 0; was = null; }
      return { strokes, say };
    },
    keep: (seen = false) => (seen && front.length ? front : side).flatMap((m) => m.keep?.() ?? []),
    clear() { reps = 0; was = null; all.forEach(wipe); },
  };
}
