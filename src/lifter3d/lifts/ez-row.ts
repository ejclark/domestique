/** Bent-over row with an EZ bar: hips back, flat still back, the bar goes from the laces to the belly with the elbows close. */
import { swung, way, flat, legTo, hipsAt, hipOver } from './kit.ts';
import { facing, SIDES, sign } from '../rig.ts';
import { mix, clamp, unit, len, sub, add, mul } from '../maths.ts';
import { glide, braced } from './family-pulls.ts';

const LEAN = -57, GRIP = 0.245, WIDE = 0.13; // GRIP: each hand on the bar, metres from its middle; it never slides
/** One arm on a bar: the upper arm swings and opens, the forearm hangs from it and goes in to where the hand holds. */
function onBar(s, back, out, tip) {
  const up = unit(swung(s, -back, out));
  const make = (S, a) => { const elbow = add(S, mul(up, a.l1)), across = clamp((sign(s) * GRIP - elbow[2]) / a.l2, -0.5, 0.5), f = swung(s, tip, 0), flatPart = Math.sqrt(1 - across * across); return { elbow, wrist: add(elbow, [f[0] * a.l2 * flatPart, f[1] * a.l2 * flatPart, across * a.l2]) }; };
  return { wrist: (S, a) => make(S, a).wrist, pole: (S, a) => { const m = make(S, a), v = sub(m.elbow, mul(add(S, m.wrist), 0.5)); return len(v) > 1e-5 ? v : [1, 0, 0]; }, curl: 1, level: 1, handle: way(s, 0, 0, 1) };
}
export default {
  id: 'ez-row', starts: 'bottom', stands: true, still: ['feet', 'hips'],
  beat: { down: 2.2, turn: 0.2, up: 1.25, top: 0.3 },
  bench: null, kg: 20, gear: [{ kind: 'bar', hand: 'both', lies: true }], muscles: ['back'],
  work: (s) => { const j = s.joints.L; return clamp(0.4 + 0.6 * Math.abs(j.elbow[0] - j.shoulder[0]) / 0.25); },
  wrong: 'His chest swings up to help the bar.',
  pose(k, { push, breath, wrong = 0 }) {
    const arms: Loose = {}, legs: Loose = {}, u = k ** 1.15, lean = LEAN + braced(k, { push, breath }, { give: 1.6 }) + 12 * wrong;
    for (const s of SIDES) { arms[s] = onBar(s, mix(5, 96.5 - 20 * wrong, u), mix(4, 27, k), mix(1, 10.5 + 9 * wrong, k) + 6 * Math.sin(Math.PI * k)); legs[s] = legTo(s, flat(s, 0, WIDE, 12)); }
    const pelvis = facing(LEAN - 3 + 7 * wrong);
    return { hips: hipsAt(hipOver([0, 0.0715], 0, 19), pelvis), pelvis, chest: facing(lean), head: facing(lean + 2), blades: glide(k, { from: -13, to: 19 }), arms, legs };
  },
  camera: {},
  sourced: [
    'hips back, knees soft, back flat and still at 55 degrees from upright: nsca-lifts, ace-bent-row, rowing-spine-load (load)',
    'bar goes to the belly with the elbows close and a little past the back: ace-bent-row, nsca-lifts, ace-machine-row (coaching)',
    'he and the bar balance over the middle of the foot: plain physics, the sheet checks it',
  ],
  ours: [
    'hands stay 49 cm apart on the bar; the elbows open from 4 to 27 degrees as they pass the ribs',
    'the bar passes in front of the knees, so the forearms tip up to 13 degrees forward on the way and end near 10: hanging straight, the bar would go through his thighs',
    'the bar touches the lower belly at the end; how far down his trunk it ends is read at the bar (lies), since a fist hangs 9 cm past the wrist',
    'legs near upright, hips back over the heels, so the crease of the hips stays open and the bar can pass the thighs',
    'the chest gives about a degree and a half to the weight and takes it back, and he breathes',
  ],
};
