#!/usr/bin/env node
/**
 * Is the drawn lifter one person, the same on both sides? Plain code on the joints, for what readers of a picture miss even when
 * it is plain: a torso half again too long passed eighteen times out of eighteen (docs/planted-faults.md).
 *
 *   node tools/plant/check-body.mjs          every lift of the app, twenty moments of a rep each
 */
import { pathToFileURL } from 'node:url';
import { frame, MOVES, SEG } from './draw.mjs';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const FRONT = /raise$|pull-apart|rear-delt|face-pull/; // seen from the front a limb shortens: its length says nothing
/** Lifts where both hands do the same thing at the same time (the rest move one side, or cross). */
const TOGETHER = /bench|floor-press|^ohp|seated-press|shoulder-press|^curl|hammer-curl|incline-(press|curl|row)|chest-row|cs-row|supported|^rdl|split-squat|close-press/;
/** @param {{joints: object, kit?: {near: number, far: number}}} f from draw.mjs  @returns {{rule: string, why: string}[]} */
export function body(lift, f) {
  const out = [], { joints: j, kit } = f, add = (rule, why) => out.push({ rule, why });
  if (!FRONT.test(lift)) {
    const want = { 'the upper body': [far(j.hip, j.shoulder), 2 * SEG.torso], 'the neck': [far(j.shoulder, j.head), SEG.neck] };
    for (const [s, name] of [['near', 'near'], ['far', 'far']]) Object.assign(want, { [`the ${name} upper arm`]: [far(j.shoulder, j[s].elbow), SEG.upper], [`the ${name} forearm`]: [far(j[s].elbow, j[s].wrist), SEG.fore], [`the ${name} thigh`]: [far(j.hip, j[s].knee), SEG.thigh], [`the ${name} shin`]: [far(j[s].knee, j[s].ankle), SEG.shin] });
    for (const [what, [is, should]] of Object.entries(want)) if (Number.isFinite(is) && is / should > 1.1) add('one body', `${what} is ${Math.round((100 * is) / should - 100)}% too long`);
  }
  if (TOGETHER.test(lift) && Math.abs(j.near.wrist[1] - j.far.wrist[1]) > 5) add('both sides alike', `one hand is ${Math.round(Math.abs(j.near.wrist[1] - j.far.wrist[1]))} higher than the other`);
  if (kit?.near && kit?.far && Math.max(kit.near / kit.far, kit.far / kit.near) > 1.35) add('both sides alike', `one weight is ${Math.max(kit.near / kit.far, kit.far / kit.near).toFixed(1)} times the size of the other`);
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let bad = 0;
  for (const lift of Object.keys(MOVES)) {
    const said = new Map();
    for (let i = 0; i <= 20; i++) for (const x of body(lift, frame({ lift, t: i / 20 }))) said.set(x.why.replace(/[\d.]+/g, '#'), `${x.why} (at ${i / 20})`);
    bad += said.size;
    for (const w of said.values()) console.log(`${lift}: ${w}`);
  }
  console.log(`${Object.keys(MOVES).length} lifts, ${bad} faults`);
  process.exit(bad ? 1 : 0);
}
