/** Puts a lift's data on the rig: its pose at any moment, let down onto whatever holds him, with its clock. No page here. */
import { solve } from '../rig.js';
import { add, sub, mul, qmul, about, between, smooth, unit } from '../maths.js';
import { SIDES, sign } from '../rig.js';
import { liftClock, glow, spin } from './kit.js';
import { skinOf, gap } from './skin.js';

/**
 * The shoulder muscle grows from the collarbone and the blade, so it can't roll with the arm: as the arm goes past level its cap stays
 * facing front instead of sliding into the armpit. Turns the top of the upper arm back round its own length, up to CAP degrees.
 */
const CAP = 62;
export function capped(rig, solved) {
  const trunk = sub(solved.joints.hips, solved.joints.neck), bones = solved.bones.slice();
  for (const s of SIDES) {
    const j = solved.joints[s], u = unit(sub(j.elbow, j.shoulder)), by = CAP * smooth(55, 140, between(u, trunk)); if (by < 0.5) continue;
    const i = rig.at[`upperarm01.${s}`]; bones[i] = { ...bones[i], q: qmul(about(u, sign(s) * by), bones[i].q) };
  }
  return { ...solved, bones };
}
/** Move a pose until his skin just touches a pad. Each rest slides the whole body along its own `slide` (default: the pad's up). */
export function settleOn(body, rests) {
  const parts = rests.map((r) => ({ ...r, skin: skinOf(body, r.bones, { keep: r.keep }) }));
  return (pose) => {
    let p = pose, s = solve(body.rig, p);
    for (let n = 0; n < 4; n++) {
      let most = 0;
      for (const r of parts) {
        const d = gap(r.skin.at(s), r.from, r.up, r.inside) + (r.sunk ?? 0.01); if (!Number.isFinite(d)) continue;
        const along = r.slide ?? r.up, run = along[0] * r.up[0] + along[1] * r.up[1] + along[2] * r.up[2];
        p = { ...p, hips: add(p.hips, mul(along, -d / run)) }; s = solve(body.rig, p); most = Math.max(most, Math.abs(d));
      }
      if (most < 0.0004) break;
    }
    return { pose: p, solved: s };
  };
}
/**
 * A lift ready to run on a body: at(sec) -> { k, push, solved, load }, or by(k).
 * The rest is found once a moment and kept, so hips that must stay put do.
 * A lift done across the bench is written facing -x like any other and says `turned: { by, at }`: the whole of him is turned last.
 */
export function perform(lift, body) {
  const clock = liftClock(lift.beat, lift.starts), rests = typeof lift.rest === 'function' ? lift.rest(body) : lift.rest, down = rests ? settleOn(body, rests) : (pose) => ({ pose, solved: solve(body.rig, pose) });
  const first = lift.once ? down(lift.pose(0, { push: 0, body })).pose.hips : null; // once: he settles before the rep and holds that place
  const by = (k, push = 0, breath = 1) => {
    const pose = lift.pose(k, { push, breath, body }), rested = first ? { ...pose, hips: first } : rests ? down(pose).pose : pose, p = lift.turned ? spin(rested, lift.turned.by, lift.turned.at) : rested;
    const solved = capped(body.rig, solve(body.rig, p)), held = lift.hands ? lift.hands(body.rig, solved, k) : solved; // hands: fingers round something that is no handle (hands.js)
    return { ...held, feet: { L: p.legs.L.foot, R: p.legs.R.foot } }; // feet: how each is turned, for a shoe that bends
  };
  const at = (sec) => { const c = clock.at(sec), solved = by(c.k, c.push, c.breath); return { ...c, solved, load: glow(lift.work ? lift.work(solved, c.k) : c.k, c.push) }; };
  return { clock, by, at, total: clock.total };
}
