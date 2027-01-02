/**
 * One lift, the same few questions for every lift: where he is at a second, how long a rep is, how hard the muscle works. The scenes on
 * the TV and the running workout (live.ts) both ask here, so they can't show two different lifts.
 */
import { lying, settle, undersides, PRESS } from './poses.ts';
import { repClock, workAt } from './rep.ts';
import { BENCH } from './bench.ts';
import { drifting, ELBOWS } from './drift.ts';
import { onLegPiece } from './leg-lifts.ts';
import { dialCup } from './dial-cup.ts';
import { mix, smooth } from './maths.ts';
import { solve } from './rig.ts';
import { steady } from './hinge.ts';
import { flatShoes } from './shoe-bend.ts';
import { isMove, loadMove } from './moves/index.ts';

const SIDES = ['L', 'R'];
/** Everything that must stay in the picture for a solved pose: the head, hands, knees, shoes, and both ends of a dumbbell. */
export function edges(s, held = true, [half, r] = [0.17, 0.07]) {
  const back = [[s.joints.neck, 0.13], [s.joints.hips, 0.13], [s.joints.hips, -0.13]].map(([[x, y, z], up]) => [x, y + up, z]); // his back when he is bent over: higher than his head; and his seat when he sits on the floor: lower than his feet
  return back.concat(SIDES.flatMap((d) => { const j = s.joints[d], g = s.grip[d], a = j.ankle, u = g.axis; return [s.joints.crown, j.elbow, j.wrist, j.knee, [a[0] - 0.2, 0, a[2]], [a[0] + 0.08, 0, a[2]], ...(held ? [-half, half].flatMap((e) => [-r, r].map((h) => [g.at[0] + u[0] * e, g.at[1] + u[1] * e + h, g.at[2] + u[2] * e])) : [])]; }));
}
/** Full on the way down and round the turn, let go on the way up, taken again while he waits: as kit.ts liftClock has it for the other lifts. */
const breathOf = (b, sec) => { const whole = b.down + b.turn + b.up + b.top, x = (((sec - b.down - b.turn) % whole) + whole) % whole; return 1 - smooth(b.up * 0.35, b.up + b.top * 0.3, x) + smooth(b.up + b.top * 0.3, b.up + b.top + 0.4, x); };
/**
 * kind: which dumbbells he holds, so the whole of them stays in the picture. Answers { rep, beat, starts, clock(sec): how far the rep is, 0..1, when, solved(sec), load(sec), .. };
 * even: a rep the running workout can count: one way out, one way back, so without the half rise of a rep and a half, as the flat figure has it.
 * solved(sec, out, blades): out 0..1 is how far he has drifted into the lift's one mistake; blades: how a press has his shoulder blades just then, { back, up } degrees (rounds.ts).
 * use(on): puts this lift's own gear, bench and working muscles out, or away again, when several lifts share one stage. It is out to begin with.
 */
export async function liftFor(id, body, stage, kind = 'round', { even = false }: { even?: boolean } = {}) {
  const bell: [number, number] = kind === 'dial' ? [0.21, 0.1] : [0.17, 0.07];
  if (id === 'db-bench') {
    const low = undersides(body), clock = repClock(), posed = (k, drift, blades?) => lying(k, { ...PRESS, open: mix(ELBOWS[id].good, ELBOWS[id].wide, drift) }, { blades }), kept = steady(body.rig, (k, drift) => solve(body.rig, posed(k, drift)));
    const solved = (sec, drift = 0, blades = undefined) => { const k = clock.at(sec); return settle(body.rig, kept(posed(k, drift, blades), k, { off: drift }), (s) => low(s) - BENCH.top).solved; }, reach = (s) => { const a = s.joints.L; return Math.hypot(a.wrist[0] - a.shoulder[0], a.wrist[2] - a.shoulder[2]); }, bottom = clock.beat.down, most = reach(solved(bottom));
    const use = (on = true) => { if (!on) return; flatShoes(stage); stage.set({ bench: {} }); stage.lifter.work('chest'); stage.lifter.tense({}); }; use();
    return { use, clock: clock.at, breath: (t) => breathOf(clock.beat, t), beat: clock.beat, starts: 'top', weight: stage.words([{ kind: 'bell' }, { kind: 'bell' }]), rep: clock.total, when: { start: 0, far: bottom }, solved, held: true, gear: () => ({}), outline: (s) => edges(s, true, bell), load: (t) => workAt(reach(solved(t)), most, clock.pushing(t)), keep: () => [...[0, bottom / 2, bottom].flatMap((t) => edges(solved(t), true, bell)), [0.87, 0, 0.33], [0.87, 0, -0.33], [0.95, 0.42, 0]] };
  }
  const [{ loadLifts }, { perform }, { makeGear }, { edges: ends, whereIs }, { pressing }] = await Promise.all(['index', 'move', 'gear', 'where', 'family-presses'].map((f) => import(`./lifts/${f}.ts`)));
  const own = isMove(id) ? await loadMove(id) : onLegPiece((await loadLifts([id]))[id]), as = even && own.beat?.half ? { ...own, beat: { ...own.beat, half: null } } : own, plain = kind === 'dial' ? dialCup(as) : as, drift = drifting(id, plain, pressing), lift = drift?.lift ?? plain, show = perform(lift, body), gear = makeGear(stage, lift); stage.set({ bench: lift.bench ?? false });
  const use = (on = true) => { for (const { m } of gear.list) m.g.visible = on; if (!on) return; flatShoes(stage); stage.set({ bench: lift.bench ?? false }); gear.works(); };
  const at = (sec, out?) => show.at(sec % show.total, out), solved = (sec, out = 0, blades = null) => { drift?.set(out, blades); const m = drift ? at(sec) : at(sec, out); drift?.set(0); gear.put(m.solved, m.k, m); return m.solved; };
  const steps = Array.from({ length: 400 }, (_, i) => (i / 400) * show.total), far = steps.reduce((a, t) => (show.clock.at(t).k > show.clock.at(a).k + 1e-6 ? t : a), 0);
  const bells = (lift.gear ?? []).filter((g) => g.kind === 'bell'), one = bells.length === 1 && bells[0].hand ? bells[0].hand : null; // the only arm that holds a weight
  /** What he holds goes with his hands in a pose that isn't the lift's own: on his way down after a press (way-in/lie-back.ts down). */
  const carry = (s) => gear.put(s, 0);
  return { use, one, carry, clock: (t) => show.clock.at(t).k, breath: (t) => show.clock.at(t).breath, beat: show.clock.beat, starts: lift.starts ?? 'top', weight: stage.words(lift.gear), rep: show.total, when: { start: 0, far }, solved, held: false, outline: (s, sec) => [...edges(s, false), ...(lift.gear ?? []).filter((g) => g.kind === 'bell').flatMap((g) => ends(g, whereIs(g, s, at(sec).k)))], gear: (s, sec) => Object.fromEntries((lift.gear ?? []).map((g) => [g.kind, whereIs(g, s, at(sec).k)])), load: (t) => at(t).load, keep: () => [0, 0.5, 1].flatMap((k) => { const s = show.by(k); return [...edges(s, false), ...(lift.gear ?? []).filter((g) => g.kind !== 'wall').flatMap((g) => ends(g, whereIs(g, s, k)))]; }) };
}
