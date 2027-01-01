/** Push-up: one straight line from heels to head turns about the toes; the elbows go back at about 45 degrees and the chest stops a fist above the floor. */
import { way, reachTo, openHand, onBall, hipsAt } from './kit.ts';
import { SIDES, sign, facing } from '../rig.ts';
import { mix, rad, clamp } from '../maths.ts';
import { braced } from './family-presses.ts';
import { FLAT } from './family-pulls.ts';
import { fingers } from './hands.ts';

const TOP = 72.5, LOW = 86.8; // the line's tip from upright at straight arms and at the bottom, degrees
const LEG = 0.8638; // hip to ankle with the knees a hair off locked
const SAG = 5.8; // degrees his legs hang lower when the hips sag
const HAND = { x: -1.337, y: 0.034, out: 0.255 };
export default {
  id: 'push-up', starts: 'top', still: ['feet'],
  beat: { down: 2.1, turn: 0.2, up: 1.25, top: 0.45 },
  bench: null, kg: 0, gear: [{ kind: 'toes' }], muscles: ['chest', 'triceps'],
  track: (s) => s.joints.neck,
  work: (s) => clamp(0.3 + s.off.L.elbowBend / 130),
  wrong: 'His hips sag.',
  pose(k, { push, breath, wrong = 0 }) {
    // the ribs lead by a degree on the way up and the hips follow; low down the hips give a degree to the pull and come back
    const { fill, give } = braced(k, push, breath), tip = mix(TOP, LOW, k), d = [-Math.sin(rad(tip)), Math.cos(rad(tip)), 0], legs: Loose = {}, arms: Loose = {};
    for (const s of SIDES) {
      const foot = onBall(s, 0, 0.1, mix(66, 74, k), { toes: 2 });
      legs[s] = { ...foot, pole: [d[1] * -1, d[0], sign(s) * 0.05] };
      arms[s] = { ...reachTo([HAND.x, HAND.y, sign(s) * HAND.out], way(s, -0.7, 0.35, 0.72)), ...openHand(way(s, 1, 0.03, 0.06), way(s, -0.04, -1, 0), -0.09) };
    }
    const A = legs.L.ankle, pelvis = facing(-tip + 0.9 * give), leg = rad(tip + SAG * wrong), hip = [A[0] - Math.sin(leg) * LEG, A[1] + Math.cos(leg) * LEG]; // wrong: the hips hang under the line, shoulders and feet where they were
    return { hips: hipsAt(hip, pelvis), pelvis, chest: facing(-tip + 1.2 * push - 0.8 * fill + 18 * wrong), head: facing(-tip + 6 + 4 * wrong + 1.5 * push), blades: { back: mix(-6, 12, k), up: 1 - 2 * give }, legs, arms };
  },
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, FLAT), solved),
  camera: {},
  sourced: [],
  ours: [
    "Hands a bit wider than the shoulders, on the toes, one straight line, elbows back about 45 degrees, chest about a fist above the floor, hips rise with the chest: the app's own words (moves/push-up.js). No technique sheet yet.",
    'The shoulder blades draw together on the way down and spread at the top; hips and ribs stay within 2 degrees of one line.',
  ],
};
