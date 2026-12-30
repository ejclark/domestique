/**
 * The mistake each lift's how-to page warns of, where the lift's own (lifts/*.js `wrong`) is none, or another than the page says: the thing plainly wrong and
 * nothing else changed. { lift: (body, lift) -> a moment (parts.js) }. No color marks it: the page's words and its cross say so.
 */
import { perform, settleOn } from '../../../src/lifter3d/lifts/move.js';
import { barCurl, standing } from '../../../src/lifter3d/lifts/family-arms.js';
import { bendsNew } from '../../../src/lifter3d/who.js';
import { facing, add, limb, swung, onBall, legTo, SIDES, sign, about, qmul } from './parts.js';

/** The lift at k as targets for the rig, settled on what holds him, before anything goes wrong. */
const at = (body, lift, k) => { const p = lift.pose(k, { push: 0, breath: 1, body }), rests = typeof lift.rest === 'function' ? lift.rest(body) : lift.rest; if (!rests) return p; const first = lift.once ? settleOn(body, rests)(lift.pose(0, { push: 0, breath: 1, body })).pose.hips : null; return first ? { ...p, hips: first } : settleOn(body, rests)(p).pose; };
const moved = (p, d) => ({ ...p, hips: add(p.hips, d) });

export const WRONGS = {
  /** He leans back to get the bar up. */
  'ez-curl': (body) => { const p = standing({ knee: 14 }), back = 15; return { k: 0.6, view: { round: 14, up: 5 }, pose: barCurl(body.rig, { ...p, hips: add(p.hips, [-0.075, -0.004, 0]), pelvis: facing(4), chest: facing(back), head: facing(back - 6) }, { ahead: 14, bend: 82, wide: 4 }) }; },
  /** His hips come up off the pad. */
  'leg-extension': (body, lift) => { const p = at(body, lift, 1), back = about([0, 0, 1], 20); return { pose: { ...moved(p, [0.035, 0.075, 0]), pelvis: qmul(back, p.pelvis), chest: qmul(back, p.chest) } }; },
  'leg-curl': (body, lift) => { const p = at(body, lift, 1); { const over = about([0, 0, 1], 18); return { hands: lift.hands, pose: { ...moved(p, [0, 0.15, 0]), pelvis: qmul(about([0, 0, 1], 30), p.pelvis), chest: qmul(over, p.chest), head: qmul(over, p.head) } }; } },
  /** He arches off the pad to get them up. */
  'seated-ohp': (body, lift) => { const p = at(body, lift, 0.8); return { k: 0.8, view: { round: 12, up: 6 }, pose: { ...moved(p, [-0.085, 0, 0]), pelvis: facing(-14), chest: facing(27), head: facing(4) } }; },
  /** The body does the work: seen square enough from the side to show it. */
  curl: (body, lift) => ({ solved: perform(lift, body, { brace: false }).by(0.62, 0, 1, null, 0, 1), k: 0.62, view: { round: 18, up: 5 } }),
  'hammer-curl': (body, lift) => ({ solved: perform(lift, body, { brace: false }).by(0.62, 0, 1, null, 0, 1), k: 0.62, view: { round: 18, up: 5 } }),
  kickback: (body, lift) => { const p = at(body, lift, 1), arm = limb(swung('R', -38, 14), swung('R', -60, 8), { handle: swung('R', -150, 4) }); return { pose: { ...p, arms: { ...p.arms, R: { ...turnedArm(arm), blade: { back: 9, up: -3 } } } } }; },
  /** The hinge of a good rep, hips and knees as they are, and the back itself bent: the pelvis stops tipping and the chest hangs over. */
  ...(bendsNew() && { rdl: (body, lift) => { const p = at(body, lift, 1), tip = (q, by) => qmul(about([0, 0, 1], by), q); return { view: { round: 12, up: 6 }, pose: { ...p, pelvis: tip(p.pelvis, -34), chest: tip(p.chest, 26), head: tip(p.head, 30) } }; } }),
  /** The heels come up and the knees run ahead. */
  'bodyweight-squat': (body, lift) => { const p = at(body, lift, 0.85); return { k: 0.85, hands: lift.hands, gear: [{ kind: 'toes' }], pose: { ...moved(p, [-0.11, 0.045, 0]), legs: Object.fromEntries(SIDES.map((s) => { const a = p.legs[s].ankle; return [s, legTo(s, onBall(s, a[0] - 0.135, Math.abs(a[2]), 24, { toes: 12 }), { apart: 0.3 })]; })) } }; },
  /** The dumbbells end over his face, not his shoulders. */
  'db-bench': (body, lift) => { const p = at(body, lift, 0), arms = Object.fromEntries(SIDES.map((s) => [s, { ...p.arms[s], wrist: (S, a) => { const w = p.arms[s].wrist(S, a); return add(w, [0.24, -0.07, 0]); }, pole: [0.2, -0.3, sign(s)] }])); return { k: 0, view: { round: 38, up: 14 }, pose: { ...p, arms } }; },
  /** The low back comes up off the floor. */
  'dead-bug': (body, lift) => { const p = at(body, lift, 1); return { hands: lift.hands, view: { round: 4, up: 7 }, pose: { ...moved(p, [0, 0.055, 0]), pelvis: facing(62), chest: facing(101) } }; },
};
/** kickback is written facing the head end already turned round (lifts/kit.js spin): his arm goes the other way about. */
function turnedArm(arm) { const t = (v) => [-v[0], v[1], -v[2]]; const back = (f) => (S, a) => { const d = f([0, 0, 0], a); return add(S, t(d)); }; return { ...arm, wrist: back(arm.wrist), pole: (S, a) => t(arm.pole([0, 0, 0], a)), handle: t(arm.handle) }; }
