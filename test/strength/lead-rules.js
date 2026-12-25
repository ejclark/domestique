/**
 * Could someone copy the way in from where they really stand? realism.js
 * asks whether a body and its gear could move that way; these rules ask what
 * getting set adds. Each runs on every frame of fromStart(move)'s loop:
 *
 *   start     it opens standing tall, both hands empty and clear of the gear, the gear at rest
 *   take      a weight moves only once a hand is on its handle, and both hands when both hold it at the rep's start
 *   carry     from then on the hand (or both) stays on it
 *   ends      body and gear end exactly where the rep starts
 *   balance   the body's weight is over its feet until the seat, the floor, a knee or a hand carries it
 *   pad       the hips and trunk go onto the bench, never through its edge
 *   back      a weight comes off the floor with a flat back
 *   through   a bar goes round the legs, trunk and head, not through them
 *   head      the head stays off the floor, the bench and the weights
 *
 * leadFaults(move, way frames, rep frames) -> [{ rule, clip, at, what }].
 * Controls: lead-rules.test.js plants each fault in a good clip.
 */
import { FLOOR, THICK } from '../../src/strength/figure.js';
import { gearOf } from './lift-rules.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const toSeg = (p, a, b) => { const d = sub(b, a); const t = Math.min(Math.max(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1), 0), 1); return len(sub(p, [a[0] + d[0] * t, a[1] + d[1] * t])); };
/** Degrees off upright of a line from a up to b (+ = toward +x). */
const tilt = (a, b) => (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI;
/** How near a wrist is to a weight's middle to hold it (a cupped dumbbell hangs under the hand). */
export const ON = (g) => (g.cup ? 15 : 7);

/** The middle of the body's weight, by rough segment shares (trunk and head over half). */
export function centre(j) {
  const parts = [[0.5, mid(j.hip, j.shoulder)], [0.08, j.head]];
  for (const s of ['near', 'far']) parts.push([0.05, j[s].elbow], [0.1, mid(j.hip, j[s].knee)], [0.06, mid(j[s].knee, j[s].ankle)]);
  const w = parts.reduce((n, [k]) => n + k, 0);
  return [0, 1].map((i) => parts.reduce((n, [k, p]) => n + k * p[i], 0) / w);
}

/** The things in one frame, one per piece of gear, in a steady order. Scenery and pads aren't weights. */
const weights = (f) => gearOf(f.load.flat()).filter((g) => g.kind === 'db' || g.kind === 'bar')
  .map((g) => (g.make ? g : { ...g, at: g.prims.find((p) => p.k === 'circle')?.at ?? g.mid })); // a thing moved as lines keeps its old mark: go by where its end is drawn (its clips stick up)

export function leadFaults(m, way, rep) {
  const out = [];
  const seen = new Set();
  const say = (rule, at, what) => { if (!seen.has(rule + what)) { seen.add(rule + what); out.push({ rule, clip: 'way in', at: Number(at.toFixed(2)), what }); } };
  let lean = null; // the worst moment off balance
  const first = way[0];
  const last = way.at(-1);
  const hands = (j) => [j.near.wrist, j.far.wrist];
  const things = weights(first);
  // ---- start
  const { j } = first;
  if (j.hip[1] > 104 || Math.abs(tilt(j.hip, j.shoulder)) > 8) say('start', 0, 'it does not open standing tall');
  for (const s of ['near', 'far']) if (Math.min(j[s].toe[1], j[s].heel[1]) < FLOOR - 8) say('start', 0, `the ${s} foot is not on the floor`);
  things.forEach((g) => { if (Math.min(...hands(j).map((h) => len(sub(h, g.at)))) < 14) say('start', 0, `a hand is already on the ${g.kind}`); });
  // ---- take, carry, back
  const end = weights(last);
  if (things.length !== end.length) say('take', 0, `${things.length} weights in the picture at first, ${end.length} at the end`);
  const taken = things.map((g, n) => {
    const e = end[n]; if (!e) return null;
    // who holds it when the rep starts: one hand, both, or the hips with the hands on it
    const by = ['near', 'far'].filter((s) => len(sub(last.j[s].wrist, e.at)) <= ON(e));
    if (!by.length) say('ends', way.length - 1, `nobody holds the ${g.kind} at the end`);
    const from = way.findIndex((f) => { const w = weights(f)[n]; return !w || len(sub(w.at, g.at)) > 0.3; });
    if (from < 0) { say('take', 0, `the ${g.kind} is never picked up`); return null; }
    const pair = things.length > 1;
    const need = pair ? by.filter((h) => by.length < 2 || (h === 'far') === Boolean(e.faint)) : by; // of a pair, each hand has its own
    const f = way[Math.max(from - 1, 0)];
    const grips = need.filter((s) => len(sub(f.j[s].wrist, g.at)) <= ON(g) + 1);
    if (grips.length < need.length) say('take', f.at, `the ${g.kind} leaves the floor with ${grips.length ? 'one hand' : 'no hand'} on it`);
    const low = Math.max(...g.prims.flatMap((p) => (p.pts ?? (p.a ? [p.a, p.b] : [p.at])).map((q) => q[1] + (p.r ?? 0))));
    if (low > FLOOR - 60) for (const q of way.slice(Math.max(from - 1, 0), from + 80)) { // off the floor or a bench end, and most of the way up
      if (Math.abs(tilt(q.j.hip, q.j.mid) - tilt(q.j.mid, q.j.shoulder)) > 16) say('back', q.at, `the back is bent as the ${g.kind} comes up`);
    }
    return { n, from, need, pair };
  }).filter(Boolean);
  for (const t of taken) for (const f of way.slice(t.from)) {
    const g = weights(f)[t.n]; if (!g) continue;
    const on = t.need.filter((s) => len(sub(f.j[s].wrist, g.at)) <= ON(g) + 2);
    if (on.length < t.need.length) say('carry', f.at, on.length ? `one hand lets go of the ${g.kind}` : `no hand on the ${g.kind}`);
  }
  // ---- ends
  if (rep && (m.wayKeys?.at(-1) ?? 'start') === 'start') { // (a rep drawn from the front can't be compared point by point)
    const start = rep[0];
    for (const k of ['hip', 'shoulder', 'head']) if (len(sub(last.j[k], start.j[k])) > 0.5) say('ends', last.at, `the ${k} ends somewhere else than the rep starts`);
    for (const s of ['near', 'far']) for (const k of ['wrist', 'ankle', 'toe']) if (len(sub(last.j[s][k], start.j[s][k])) > 0.5) say('ends', last.at, `the ${s} ${k} ends somewhere else than the rep starts`);
    const a = weights(last); const b = weights(start);
    if (a.length !== b.length) say('ends', last.at, `${a.length} weights at the end, ${b.length} when the rep starts`);
    for (const g of b) if (!a.some((x) => x.kind === g.kind && len(sub(x.at, g.at)) < 0.6 && Math.abs(((x.deg - g.deg) % 180 + 270) % 180 - 90) < 1)) say('ends', last.at, `a ${g.kind} is not where the rep starts with it`);
  }
  // ---- every frame
  const pads = (m.supports ?? []).filter((s) => s.x1 - s.x0 > 10 && !s.hang);
  // where each foot stands, or lands next: a step carries the body toward the landing
  const flat = (q, s) => { const low = Math.max(q[s].toe[1], q[s].heel[1]); return low > FLOOR - 7 || pads.some((b) => q[s].toe[0] > b.x0 - 3 && q[s].toe[0] < b.x1 + 3 && Math.abs(low + THICK.foot / 2 - b.y) < 6); };
  const stands = (i) => ['near', 'far'].flatMap((s) => { const f = way.slice(i).find((x) => flat(x.j, s)); return f ? [f.j[s].toe[0], f.j[s].heel[0]] : []; });
  const limbs = (q) => [...['near', 'far'].flatMap((s) => [[q.hip, q[s].knee, THICK.thigh, `${s} thigh`], [q[s].knee, q[s].ankle, THICK.shin, `${s} shin`]]), [q.hip, q.mid, THICK.torso, 'trunk'], [q.mid, q.shoulder, THICK.torso, 'trunk']];
  // a bar in the crease of the hips lies as deep as the lift itself has it when the rep starts, and no deeper
  const start = rep?.[0]; const bar = start && weights(start).find((g) => g.kind === 'bar');
  const least = limbs(last.j).map(([, , w], n) => Math.min(w / 2 - 1, bar && start.j.near ? toSeg(bar.at, limbs(start.j)[n][0], limbs(start.j)[n][1]) - 0.3 : 99));
  for (const [i, f] of way.entries()) {
    const q = f.j;
    const under = (p, r) => pads.find((s) => p[0] >= s.x0 - 3 && p[0] <= s.x1 + 3 && Math.abs(p[1] + r - s.y) < 6);
    const down = (p, r) => p[1] + r > FLOOR - 4;
    const body = THICK.torso / 2;
    const carried = under(q.hip, body) || down(q.hip, body) || under(q.mid, body) || under(q.shoulder, body)
      || pads.some((s) => [s.x0, s.x1].some((x) => Math.min(toSeg([x, s.y], q.hip, q.mid), toSeg([x, s.y], q.mid, q.shoulder)) < body + 1)) // leaning on the pad's edge
      || ['near', 'far'].some((s) => down(q[s].knee, THICK.shin / 2) || under(q[s].knee, THICK.shin / 2) || down(q[s].wrist, THICK.fist) || under(q[s].wrist, THICK.fist));
    if (!carried) {
      const feet = stands(i);
      // what it holds counts too: about a sixth of the body's weight between the hands
      const load = taken.filter((t) => i >= t.from).map((t) => weights(f)[t.n]).filter(Boolean);
      const x = (centre(q)[0] + load.reduce((n, g) => n + (0.16 / load.length) * g.at[0], 0)) / (load.length ? 1.16 : 1);
      const off = feet.length ? Math.max(Math.min(...feet) - x, x - Math.max(...feet)) : 99;
      if (off > 7 && off > (lean?.off ?? 0)) lean = { off, at: f.at };
    }
    for (const s of pads) {
      const deep = [[q.hip, q.mid], [q.mid, q.shoulder]].flatMap(([a, b]) => [0, 0.25, 0.5, 0.75, 1].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])).filter((p) => p[0] > s.x0 + 2 && p[0] < s.x1).map((p) => p[1] + body - s.y);
      if (Math.max(...deep, 0) > 5) say('pad', f.at, 'the trunk goes into the bench');
    }
    if (q.head[1] + THICK.head > FLOOR + 3) say('head', f.at, 'the head goes into the floor');
    if (pads.some((s) => q.head[0] > s.x0 && q.head[0] < s.x1 && q.head[1] + THICK.head > s.y + 5 && q.head[1] < s.y + 8)) say('head', f.at, 'the head goes into the bench');
    for (const g of weights(f)) {
      if (g.kind === 'db' && !g.cup && len(sub(g.at, q.head)) < THICK.head - 1) say('head', f.at, 'a dumbbell passes over the head');
      if (g.kind !== 'bar') continue;
      if (len(sub(g.at, q.head)) < THICK.head + 2) say('through', f.at, 'the bar passes through the head');
      for (const [n, [a, b, , what]] of limbs(q).entries()) if (toSeg(g.at, a, b) < least[n]) say('through', f.at, `the bar passes through the ${what}`);
    }
  }
  if (lean) say('balance', lean.at, lean.off === 99 ? 'nothing holds the body up' : `the body is ${lean.off.toFixed(0)} past its feet with nothing under it`);
  return out;
}
