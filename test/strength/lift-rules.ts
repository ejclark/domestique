/**
 * Does the rep read as this lift, done by a person? realism.ts asks whether a
 * body and its gear could move that way at all; these rules ask what four
 * blind readers of all 46 reps asked on top of that (Dec 24): is the weight
 * in the hand, does it hang from a long arm, does it pass through a leg.
 * Each rule is one kind of miss they found, checked on every rep, every 1%:
 *
 *   empty    a loaded lift shows its load in the hand (or on the hips) in every frame
 *   grip     the hand is on the gear and stays on the same spot of it
 *   twist    a handle turns with the forearm that grips it
 *   hang     a weight that only hangs, hangs from a long arm
 *   through  a bar across the body, or a weight by the head, doesn't pass through a leg, the trunk or the head;
 *            a back that rests on a bench edge stays out of the bench
 *   still    the joint the lift keeps still stays still (thighs on the seat, knees locked in a plank, a fly's elbows)
 *   lands    a foot that steps back lands before the body drops onto it
 *   toes     a foot that stays down turns on its toes; the toes don't creep
 *   taut     a stretched band is a straight line
 *   drift    a hinge's weight stays against the legs
 *   path     a weight pressed overhead goes up, not out in front
 *   target   the dashed "how far" line is where something gets to at the far end
 *
 * liftFaults(move, clips) -> [{ rule, clip, at, what }]. Controls: lift-rules.test.ts.
 */
import { EXERCISES } from '../../src/strength/library.ts';
import { GEAR } from '../../src/strength/rig.ts';
import { THICK, FLOOR } from '../../src/strength/figure.ts';
import { BENCH } from '../../src/strength/moves/ez-hip-thrust.ts';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const deg = (a) => (Math.atan2(a[1], a[0]) * 180) / Math.PI;
const short = (d) => ((((d % 360) + 540) % 360) - 180);
/** Distance from a point to a segment. */
const toSeg = (p, a, b) => { const d = sub(b, a); const t = Math.min(Math.max(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1), 0), 1); return len(sub(p, [a[0] + d[0] * t, a[1] + d[1] * t])); };
/** How far a joint is bent off straight (0: a straight limb). */
const bend = (root, mid, end) => Math.abs(short(deg(sub(end, mid)) - deg(sub(mid, root))));
const pts = (p) => (p.a ? [p.a, p.b] : p.pts ?? (p.k === 'rect' ? [[p.x, p.y], [p.x + p.w, p.y + p.h]] : [p.at]));

/** The marked gear in a load list: [{ kind, at, deg, yaw, ..., box: its middle as drawn, prims }]. */
export function gearOf(list) {
  const by = new Map();
  for (const p of list) if (p[GEAR]) by.set(p[GEAR], [...(by.get(p[GEAR]) ?? []), p]);
  return [...by].map(([g, prims]) => {
    const q = prims.flatMap(pts); const r = Math.max(...prims.map((p) => p.r ?? 0));
    const x = q.map((a) => a[0]); const y = q.map((a) => a[1]);
    return { ...g, prims, r, mid: [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2] };
  });
}

const LEGS = new Set(['quads', 'glutes', 'hamstrings', 'calves']);
const loaded = (id) => !['body', 'band', 'plates'].includes(EXERCISES[id].load);
const onHips = (id) => /hip-thrust/.test(id);
/** Lifts whose arms only carry: the legs or hips do the work. */
export const carries = (id) => loaded(id) && LEGS.has(EXERCISES[id].muscles[0]) && !onHips(id) && id !== 'goblet-squat';
/** The joint a lift keeps still, and how far it may give (degrees). */
const STILL = {
  'leg-extension': ['thigh', 4], 'leg-curl': ['thigh', 4], 'push-up': ['knee', 10],
  'lateral-raise': ['elbow', 15], 'band-lateral-raise': ['elbow', 15], 'lean-lateral-raise': ['elbow', 15], 'rear-delt-fly': ['elbow', 15], 'band-pull-apart': ['elbow', 15],
  kickback: ['upper arm', 6], 'preacher-curl': ['upper arm', 6],
};
const OVERHEAD = /ohp$/;
/** Hinges whose weight slides down the legs. */
const HINGE = /rdl$/;
const GAP = 5;

export function liftFaults(m, list) {
  const id = m.id;
  const rep = list.find((c) => c.clip === 'rep').frames;
  const out = [];
  const seen = new Set();
  const say = (rule, at, what) => { if (!seen.has(rule + what)) { seen.add(rule + what); out.push({ rule, clip: 'rep', at: Number(at.toFixed(2)), what }); } };
  const front = rep[0].j.view === 'front';
  const root = (j, s) => j[s].shoulder ?? j.shoulder;
  const hands = EXERCISES[id].load === 'one' && !/triceps/.test(id) ? 1 : 2;
  const first: Loose = {};
  const ends = [rep[0], rep.at(-1)];
  for (const f of rep) {
    const j = f.j;
    const gear = gearOf(f.load.flat()).filter((g) => g.kind === 'db' || g.kind === 'bar');
    if (loaded(id)) {
      if (!gear.length) { say('empty', f.at, 'a loaded lift with no load in the picture'); }
      for (const [n, g] of gear.entries()) {
        if (onHips(id)) { if (len(sub(g.at, j.near.wrist)) > 4) say('grip', f.at, `the hands are off the ${g.kind} on the hips`); continue; }
        first[n] ??= { s: ['near', 'far'].map((q) => [len(sub(g.at, j[q].wrist)), q] as const).sort((a, b) => a[0] - b[0])[0][1] };
        const { s } = first[n];
        const w = len(sub(g.at, j[s].wrist));
        const hand = j[s].wrist;
        // cup: held by one end on purpose, both palms under its top plate
        if (w > (g.cup ? 14 : 5) || (!g.cup && len(sub(g.mid, hand)) > 4.5)) say('grip', f.at, `the ${g.kind} is beside the hand, not in it`);
        const off = sub(g.at, hand);
        first[n].off ??= off;
        if (!g.cup && len(sub(off, first[n].off)) > 3) say('grip', f.at, `the ${g.kind} slides in the hand`);
        if (g.kind === 'db' && !g.cup && g.make && !front && g.scale > 0.95 && (g.yaw ?? 0) < 45) {
          const a = Math.abs(short(2 * (g.deg - deg(sub(hand, j[s].elbow))))) / 2; // 90: square to the forearm; a handle has no head or tail
          if (a < 50) say('twist', f.at, 'the handle lies along the forearm that grips it');
        }
      }
    }
    if (carries(id)) for (const s of hands === 1 ? [gearOf(f.load.flat()).some((g) => len(sub(g.at, j.far.wrist)) < len(sub(g.at, j.near.wrist))) ? 'far' : 'near'] : ['near', 'far']) {
      if (bend(root(j, s), j[s].elbow, j[s].wrist) > 32) say('hang', f.at, `the ${s} elbow bends though the weight only hangs`);
    }
    if (onHips(id)) {
      const edge = [BENCH.x1, BENCH.y]; // the pad's corner, under the shoulder blades: a pad gives a little, half a chest it doesn't
      const deep = THICK.torso / 2 - Math.min(toSeg(edge, j.hip, j.mid), toSeg(edge, j.mid, j.shoulder));
      if (deep > 6) say('through', f.at, 'the back sinks into the bench edge it rests on');
    }
    if (!front) for (const g of gear) {
      if (g.kind === 'bar' && !onHips(id)) {
        for (const [a, b, w, name] of [[j.hip, j.near.knee, THICK.thigh, 'thigh'], [j.near.knee, j.near.ankle, THICK.shin, 'shin'], [j.hip, j.mid, THICK.torso, 'trunk'], [j.mid, j.shoulder, THICK.torso, 'trunk']]) {
          if (toSeg(g.at, a, b) < w / 2 + 1) say('through', f.at, `the bar passes through the ${name}`);
        }
        if (len(sub(g.at, j.head)) < THICK.head + 2) say('through', f.at, 'the bar passes through the head');
      }
      if (g.cup) for (const p of g.prims.flatMap(pts)) if (len(sub(p, j.head)) < THICK.head) say('through', f.at, 'the weight passes through the head');
    }
    if (STILL[id]) {
      const [what, give] = STILL[id];
      for (const s of ['near', 'far']) {
        if (what === 'knee' && bend(j.hip, j[s].knee, j[s].ankle) > give) say('still', f.at, `the ${s} knee is bent in a straight-body lift`);
        const now = what === 'thigh' ? deg(sub(j[s].knee, j.hip)) : what === 'upper arm' ? deg(sub(j[s].elbow, root(j, s))) : bend(root(j, s), j[s].elbow, j[s].wrist);
        first[s + what] ??= now;
        // (arms that come straight at you look shorter, elbow on the line: nothing to measure)
        if (what !== 'knee' && Math.abs(short(now - first[s + what])) > give) say('still', f.at, `the ${s} ${what} moves in a lift that keeps it still`);
      }
    }
    if (HINGE.test(id)) for (const g of gear) {
      const gap = Math.min(...['near', 'far'].flatMap((s) => [toSeg(g.at, j.hip, j[s].knee) - THICK.thigh / 2, toSeg(g.at, j[s].knee, j[s].ankle) - THICK.shin / 2]));
      if (gap > GAP) say('drift', f.at, 'the weight drifts away from the legs');
    }
    if (OVERHEAD.test(id)) {
      const [a, b] = ends.map((e) => e.j.near.wrist[0]);
      const ahead = (j.near.wrist[0] - Math.max(a * j.face, b * j.face) * j.face) * j.face;
      if (ahead > 8) say('path', f.at, 'the weight swings out in front of the face on its way up');
    }
    for (const p of f.load.flat()) if (p.k === 'line' && p.band && len(sub(p.pts.at(-1), p.pts[0])) > 60) {
      const [a, b] = [p.pts[0], p.pts.at(-1)];
      if (Math.max(...p.pts.map((q) => toSeg(q, a, b))) > 1.5) say('taut', f.at, 'a stretched band is drawn bowed');
    }
  }
  if (!front) for (const s of ['near', 'far']) {
    const low = (f) => Math.max(f.j[s].toe[1], f.j[s].heel[1]);
    const drop = (f) => (f.j.hip[1] - rep[0].j.hip[1]) / ((rep.at(-1).j.hip[1] - rep[0].j.hip[1]) || 1);
    const down = (f) => low(f) > FLOOR - 6 || (m.supports ?? []).some((b) => !b.hang && f.j[s].toe[0] >= b.x0 && f.j[s].toe[0] <= b.x1 && low(f) > b.y - 6); // on the floor, or on what the lift stands on
    const total = rep.at(-1).j.hip[1] - rep[0].j.hip[1];
    if (total > 15 && rep.some((f) => !down(f)) && down(rep[0]) && down(rep.at(-1))) {
      const land = rep.findLastIndex((f) => !down(f)) + 1;
      if (drop(rep[land]) > 0.55) say('lands', rep[land].at, `the ${s} foot lands after the body has dropped ${Math.round(drop(rep[land]) * 100)}%`);
    }
    if (rep.every(down)) for (const f of rep) if (Math.abs(f.j[s].toe[0] - rep[0].j[s].toe[0]) > 1.5) say('toes', f.at, `the ${s} toes creep along the floor`);
  }
  const line = m.cards.top?.depthAt ?? m.cards.bottom?.depthAt;
  if (line) {
    const j = rep.at(-1).j;
    const spots = (q) => [q.near.wrist, q.far.wrist, q.near.elbow, q.hip, q.near.knee, q.far.knee, q.near.ankle, q.near.heel, q.head, root(q, 'near')];
    const from = spots(rep[0].j);
    const near = Math.min(...spots(j).filter((p, i) => len(sub(p, from[i])) > 8).map((p) => Math.abs(p[1] - line.y)));
    if (near > 13) say('target', 1, `nothing gets to the dashed line (${near.toFixed(0)} away)`);
  }
  return out;
}
