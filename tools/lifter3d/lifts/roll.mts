#!/usr/bin/env node
/**
 * How each arm and leg bone rolls about its own length through a rep, for every lift as it is shown, right and wrong. The joint limits look at one moment;
 * a limb that rolls quickly is wrong inside every limit, and nobody sees it in a still.
 *   node tools/lifter3d/lifts/roll.mts [leg-extension ...]      the worst first
 */
import { unit, sub, dot, deg, qmul, qinv, swing, turn } from '../../../src/lifter3d/maths.ts';
import { SIDES, solve } from '../../../src/lifter3d/rig.ts';
import { readJoints } from '../limits.ts';
import { perform } from '../../../src/lifter3d/lifts/move.ts';
import { onLegPiece } from '../../../src/lifter3d/leg-lifts.ts';

const LIMBS = [['thigh', 'upperleg02', 'hip', 'knee', 'root'], ['shin', 'lowerleg01', 'knee', 'ankle'], ['upper arm', 'upperarm02', 'shoulder', 'elbow', 'spine01'], ['forearm', 'lowerarm01', 'elbow', 'wrist']];
export const STEPS = 40;
/**
 * The most each may do, degrees. Ours, set over what every lift asks once its joints are steady: step, the roll in a fortieth of the rep (a face pull turns the
 * upper arm out by design); aside, how far a joint opens off its own hinge (an elbow has a carrying angle of 5 to 15); toes, how far toes and kneecap differ (caving knees are a mistake he shows).
 */
export const MOST = { legStep: 1.5, armStep: 4, kneeAside: 3, elbowAside: 12, toes: 17 };

/** One rep as solved poses, evenly spaced, the lift as it is shown (the leg lifts on their attachment). off: 1 its mistake. */
export const repOf = (lift, body, off = 0) => { const show = perform(onLegPiece(lift), body); return Array.from({ length: STEPS + 1 }, (_, i) => show.by(i / STEPS, 0, 1, null, 0, off)); };
/** The same rep with nothing steadied: each hinge read off the plane of its three joints alone, as it was until Dec 30. change(pose, solved): a fault to put in. */
export function looseRep(lift, body, change: (pose: Parameters<typeof solve>[1], solved?: ReturnType<typeof solve>) => Parameters<typeof solve>[1] = (p) => p) {
  const own = onLegPiece(lift); return Array.from({ length: STEPS + 1 }, (_, i) => { const p = own.pose(i / STEPS, { push: 0, breath: 1, body, wrong: 0 }); return solve(body.rig, change(p, solve(body.rig, p))); });
}
/** What a rep's limbs do: [{ side, what, reads, at, most }], one row a limb and reading, the furthest it goes. */
export function rolls(rep, body) {
  const rows = [], Q = (x, n) => x.bones[body.rig.at[n]].q, put = (side, what, reads, at, most) => rows.push({ side, what, reads, at, most });
  for (const s of SIDES) {
    for (const [what, bone, from, to, on] of LIMBS) {
      const own = (x) => (on ? qinv(Q(x, on)) : [0, 0, 0, 1]), way = (x) => turn(own(x), unit(sub(x.joints[s][to], x.joints[s][from]))), all = (x) => qmul(own(x), Q(x, `${bone}.${s}`)); let most = 0, at = 0;
      for (let i = 1; i < rep.length; i++) { const u = way(rep[i - 1]), v = way(rep[i]), q = qmul(qmul(all(rep[i]), qinv(all(rep[i - 1]))), qinv(swing(u, v))), t = Math.abs(((2 * deg(Math.atan2(dot(q, v), q[3])) + 540) % 360) - 180); if (t > most) [most, at] = [t, i / STEPS]; }
      put(s, `${what} rolls in one step`, most, at, /arm/.test(what) ? MOST.armStep : MOST.legStep);
    }
    const read = rep.map((x) => readJoints(body.rig, x)[s]), worst = (what, f, most) => { const v = read.map(f), top = Math.max(...v); put(s, what, top, v.indexOf(top) / STEPS, most); };
    worst('knee opens sideways', (r) => r.knee.aside, MOST.kneeAside); worst('elbow opens sideways', (r) => r.elbow.aside, MOST.elbowAside); worst('toes and kneecap differ', (r) => Math.abs(r.knee.toesOut ?? 0), MOST.toes);
  }
  return rows;
}
/** Those past what they may do, the worst first. */
export const tooFar = (rows) => rows.filter((r) => r.reads > r.most).sort((a, b) => b.reads / b.most - a.reads / a.most);

if (process.argv[1]?.endsWith('lifts/roll.mts')) {
  const [{ readBody }, { loadLifts, FILES }] = await Promise.all([import('../body.mts'), import('../../../src/lifter3d/lifts/index.ts')]), body = await readBody(), ids = process.argv.slice(2), LIFTS = await loadLifts(ids.length ? ids : undefined);
  const all = (ids.length ? ids : FILES).flatMap((id) => (onLegPiece(LIFTS[id]).wrong ? [0, 1] : [0]).flatMap((off) => rolls(repOf(LIFTS[id], body, off), body).map((r) => ({ id: off ? `${id}, the mistake` : id, ...r })))).sort((a, b) => b.reads / b.most - a.reads / a.most);
  for (const r of all.slice(0, 24)) console.log(`${r.reads > r.most ? 'TOO FAR' : 'fine   '} ${r.id}: ${r.side} ${r.what} ${r.reads.toFixed(1)} at ${r.at.toFixed(2)} of the way, up to ${r.most}`);
}
