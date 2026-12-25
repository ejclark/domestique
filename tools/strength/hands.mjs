#!/usr/bin/env node
/**
 * Do the hands look like hands, all the way through? Every lift, every frame of its rep and its way in, both hands:
 *
 *   node tools/strength/hands.mjs [lift ...]     what bends or changes shape, and where; silent when nothing does
 *
 * bend: how far the hand leans off the line of the forearm, in degrees (a hand laid flat on something may).
 * jump: how much of its size a hand gains or loses in one frame, and how far any point of its outline moves against the
 * forearm. The owner saw both on the goblet squat (Dec 25): wrists bent down, and a hand that changed as it took the weight.
 */
import { fileURLToPath } from 'node:url';
import { MOVES } from '../../src/strength/technique.js';
import { jointsOf, repPhase } from '../../src/strength/card.js';
import { worn, sub, len } from '../../src/strength/figure.js';
import { along } from '../../src/strength/anatomy.js';
import { gripOf } from '../../src/strength/grips.js';
import { handParts } from '../../src/strength/ink-hands.js';
import { wayIn, wayFrame, wayPhase, STEP_S, END_HOLD } from '../../src/strength/getin.js';
import { fromStart } from '../../src/strength/leadin.js';
import { setLook } from '../../src/strength/look.js';

export const LIMITS = { bend: 25, size: 0.1, move: 2.2, turning: 5 }; // turning: a flat hand swinging round on the floor
const FPS = 30;

const area = (P) => Math.abs(P.reduce((s, [x, y], i) => { const [u, v] = P[(i + 1) % P.length]; return s + x * v - u * y; }, 0) / 2);
/** A hand's outline read from its forearm. */
export function read(ring, elbow, wrist, face = 1) {
  const { d, n } = along(elbow, wrist, face);
  const own = ring.map((p) => { const v = sub(p, wrist); return [v[0] * d[0] + v[1] * d[1], v[0] * n[0] + v[1] * n[1]]; });
  const far = own.filter(([a]) => a > -2);
  const mid = [0, 1].map((k) => far.reduce((s, p) => s + p[k], 0) / Math.max(far.length, 1));
  return { bend: Math.abs((Math.atan2(mid[1], mid[0] + 8.5) * 180) / Math.PI), size: area(ring), own }; // bend: how far it leans; own: its points as the forearm sees them
}
const measure = (j, side, told) => read(handParts(j, side, { ...told, tone: side === 'near' ? 'body' : 'far' }).ring, j[side].elbow, j[side].wrist, j.face);

/** Every frame of a lift: { where, sec, hands: { near, far } }, the rep once and the way in once. */
export function* frames(move) {
  const grip = gripOf(move.id);
  const total = move.tempo.down + move.tempo.up + 1;
  if (jointsOf(move, 0.5).view !== 'front' && !grip.facing) for (let i = 0; i <= total * FPS; i++) {
    const t = repPhase(move.tempo, i / FPS, move.starts);
    const j = jointsOf(move, t);
    const load = worn().gear(move.hold(j, t < 0.5 ? 'start' : 'bottom', { loop: true }), j, grip);
    yield { where: 'rep', sec: i / FPS, hands: Object.fromEntries(['near', 'far'].map((s) => [s, measure(j, s, { ...grip, load: load[s] ?? [] })])) };
  }
  for (const [where, m] of [['way in', move], ['from standing', fromStart(move)]]) {
    const keys = m && wayIn(m);
    if (keys) for (let i = 0; i < ((keys.length - 1) * STEP_S + END_HOLD * 2) * FPS - 1; i++) {
      const { j, items } = wayFrame(m, wayPhase(keys.length - 1, i / FPS));
const near = (s) => ({ ...grip, load: items.filter((t) => t.hand === s).flatMap((t) => t.prims) });
      yield { where, sec: i / FPS, hands: Object.fromEntries(['near', 'far'].map((s) => [s, measure(j, s, near(s))])) };
    }
  }
}

/** One hand against the frame before it: [[what, by]]. flat: a hand that lies on something, which bends there and may swing round on it. */
export function judge(now, was = null, flat = false) {
  const out = [];
  if (!flat && now.bend > LIMITS.bend) out.push(['bend', Math.round(now.bend)]);
  if (!was) return out;
  const size = Math.abs(now.size / was.size - 1);
  if (size > LIMITS.size * (flat ? 1.5 : 1)) out.push(['size', Number(size.toFixed(2))]);
  const shift = Math.max(...now.own.map((p, i) => len(sub(p, was.own[i]))));
  if (shift > (flat ? LIMITS.turning : LIMITS.move)) out.push(['move', Number(shift.toFixed(1))]);
  return out;
}

/** What is wrong with a lift's hands: [{ lift, where, side, sec, what, by }], the worst of each kind. */
export function faults(move) {
  const worst = new Map();
  const flat = gripOf(move.id).grip === 'flat';
  let before = null;
  for (const f of frames(move)) {
    for (const side of ['near', 'far']) for (const [what, by] of judge(f.hands[side], before?.where === f.where ? before.hands[side] : null, flat)) {
      const k = [f.where, side, what].join();
      if (!(worst.get(k)?.by >= by)) worst.set(k, { lift: move.id, where: f.where, side, sec: Number(f.sec.toFixed(2)), what, by });
    }
    before = f;
  }
  return [...worst.values()];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  setLook('ink');
  const ids = process.argv.slice(2);
  const all = (ids.length ? ids : Object.keys(MOVES)).flatMap((id) => faults(MOVES[id]));
  for (const f of all) console.log(`${f.lift} ${f.where}, ${f.side} hand, ${f.sec} s: ${f.what} ${f.by}`);
  console.log(`${all.length} faults on ${new Set(all.map((f) => f.lift)).size} of ${ids.length || Object.keys(MOVES).length} lifts`);
}
