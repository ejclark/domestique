/** One lift, the same few questions for every lift: where he is at a second, how long a rep is, how hard the muscle works. */
import { lying, settle, undersides } from '/src/lifter3d/poses.js';
import { repClock, workAt } from '/src/lifter3d/rep.js';
import { BENCH } from '/src/lifter3d/bench.js';

const SIDES = ['L', 'R'];
/** Everything that must stay in the picture for a solved pose: the head, hands, knees, shoes, and both ends of a dumbbell. */
export function edges(s, held = true) {
  return SIDES.flatMap((d) => { const j = s.joints[d], g = s.grip[d], a = j.ankle, u = g.axis; return [s.joints.crown, j.elbow, j.wrist, j.knee, [a[0] - 0.2, 0, a[2]], [a[0] + 0.08, 0, a[2]], ...(held ? [-0.17, 0.17].flatMap((e) => [-0.07, 0.07].map((h) => [g.at[0] + u[0] * e, g.at[1] + u[1] * e + h, g.at[2] + u[2] * e])) : [])]; });
}
export async function liftFor(id, body, stage) {
  if (id === 'db-bench') {
    const low = undersides(body), clock = repClock(), solved = (sec) => settle(body.rig, lying(clock.at(sec)), (s) => low(s) - BENCH.top).solved, reach = (s) => { const a = s.joints.L; return Math.hypot(a.wrist[0] - a.shoulder[0], a.wrist[2] - a.shoulder[2]); }, bottom = clock.beat.down, most = reach(solved(bottom));
    stage.lifter.work('chest');
    return { rep: clock.total, bottom, solved, held: true, gear: () => ({}), load: (t) => workAt(reach(solved(t)), most, clock.pushing(t)), keep: () => [...[0, bottom / 2, bottom].flatMap((t) => edges(solved(t))), [0.87, 0, 0.33], [0.87, 0, -0.33], [0.95, 0.42, 0]] };
  }
  const [{ loadLifts }, { perform }, { makeGear, whereIs }, { edges: ends }] = await Promise.all(['index', 'move', 'gear', 'where'].map((f) => import(`/src/lifter3d/lifts/${f}.js`)));
  const lift = (await loadLifts([id]))[id], show = perform(lift, body), gear = makeGear(stage, lift), b = lift.beat ?? {}; stage.set({ bench: lift.bench ?? false }); stage.lifter.work((lift.muscles ?? [])[0]);
  const at = (sec) => show.at(sec % show.total), solved = (sec) => { const m = at(sec); gear.put(m.solved, m.k); return m.solved; };
  return { rep: show.total, bottom: b.down ?? 2.1, solved, held: false, gear: (s, sec) => Object.fromEntries((lift.gear ?? []).map((g) => [g.kind, whereIs(g, s, at(sec).k)])), load: (t) => at(t).load, keep: () => [0, 0.5, 1].flatMap((k) => { const s = show.by(k); return [...edges(s, false), ...(lift.gear ?? []).filter((g) => g.kind !== 'wall').flatMap((g) => ends(g, whereIs(g, s, k)))]; }) };
}
