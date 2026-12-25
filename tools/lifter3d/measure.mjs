#!/usr/bin/env node
/** Measures the press in the solved body, not in its settings: joint angles, the hands' path and speed, what stays put. --json, or --plot <file.svg> */
import { readFileSync, writeFileSync } from 'node:fs';
import { makeRig, solve } from '../../src/lifter3d/rig.js';
import { lying, settle, undersides, PRESS } from '../../src/lifter3d/poses.js';
import { repClock, workAt } from '../../src/lifter3d/rep.js';
import { BENCH } from '../../src/lifter3d/bench.js';
import { unpack } from '../../src/lifter3d/body.js';
import { sub, len, between, dot, unit } from '../../src/lifter3d/maths.js';

const dir = new URL('../../src/lifter3d/body/', import.meta.url), raw = readFileSync(new URL('body.bin', dir));
export const body = unpack(JSON.parse(readFileSync(new URL('body.json', dir), 'utf8')), raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const low = undersides(body);
export const at = (k, how = PRESS) => settle(body.rig, lying(k, how), (s) => low(s) - BENCH.top).solved;
/** The numbers of a press at k of the way down. */
export function read(k, how) {
  const s = at(k, how), j = s.joints.L, up = sub(j.elbow, j.shoulder), fore = sub(j.wrist, j.elbow), trunk = sub(s.joints.hips, s.joints.neck);
  return { k, elbowsOpen: between(up, trunk), elbowBelow: -up[1] * 100, foreTiltSide: Math.abs((Math.atan2(fore[0], fore[1]) * 180) / Math.PI), foreTiltFeet: Math.abs((Math.atan2(fore[2], fore[1]) * 180) / Math.PI), bend: s.off.L.elbowBend, wristBend: s.off.L.wristBend, hand: s.grip.L.at.map((v) => v * 100), wrist: j.wrist.map((v) => v * 100), upper: len(up) * 100, forearm: len(fore) * 100, ankle: j.ankle, hip: s.joints.hips, reach: Math.hypot(j.wrist[0] - j.shoulder[0], j.wrist[2] - j.shoulder[2]), miss: Math.max(s.off.L.wrist, s.off.L.ankle, s.off.R.wrist, s.off.R.ankle) };
}
void solve; void makeRig; void dot; void unit;
if (process.argv[1]?.endsWith('measure.mjs')) {
  const clock = repClock(), N = 240, dt = clock.total / N, rows = Array.from({ length: N }, (_, i) => ({ t: i * dt, ...read(clock.at(i * dt)) })), most = read(1).reach;
  const speed = rows.map((r, i) => len(sub(rows[(i + 1) % N].hand, rows[(i + N - 1) % N].hand)) / (2 * dt)), push = rows.map((r) => clock.pushing(r.t)), work = rows.map((r, i) => workAt(r.reach, most, push[i]));
  const [t, b] = [read(0), read(1)], far = (f) => Math.max(...[0, 1, 2].map((a) => Math.max(...rows.map((r) => f(r)[a])) - Math.min(...rows.map((r) => f(r)[a]))));
  const out = { driftCm: +(t.hand[0] - b.hand[0]).toFixed(1), riseCm: +(t.hand[1] - b.hand[1]).toFixed(1), elbowsOpenBottom: +b.elbowsOpen.toFixed(1), elbowBelowShoulderCm: +b.elbowBelow.toFixed(1), handOverPadBottomCm: +(b.hand[1] - BENCH.top * 100).toFixed(1), forearmOffUprightSide: +Math.max(...rows.map((r) => r.foreTiltSide)).toFixed(1), forearmLeanFromFeet: +Math.max(...rows.map((r) => r.foreTiltFeet)).toFixed(1), wristBendMost: +Math.max(...rows.map((r) => r.wristBend)).toFixed(1), topElbowBend: +t.bend.toFixed(1), limbChangeCm: +(Math.max(...rows.map((r) => r.upper)) - Math.min(...rows.map((r) => r.upper)) + Math.max(...rows.map((r) => r.forearm)) - Math.min(...rows.map((r) => r.forearm))).toFixed(3), feetMoveCm: +(far((r) => r.ankle) * 100).toFixed(3), hipsMoveCm: +(far((r) => r.hip) * 100).toFixed(2), fastestDown: +Math.max(...speed.filter((_, i) => push[i] < 0.5)).toFixed(0), fastestUp: +Math.max(...speed.filter((_, i) => push[i] >= 0.5)).toFixed(0), seconds: clock.beat };
  console.log(JSON.stringify(out, null, 1));
  const p = process.argv.indexOf('--plot');
  if (p > 0) {
    const line = (v, c, y0, h, top) => `<path fill="none" stroke="${c}" stroke-width="3" d="${v.map((x, i) => `${i ? 'L' : 'M'}${60 + (i / N) * 700} ${y0 + h - (x / top) * h}`).join('')}"/>`, xs = rows.map((r) => r.hand);
    writeFileSync(process.argv[p + 1], `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="640" style="background:#fff" font-family="sans-serif" font-size="16"><rect width="1200" height="640" fill="#fff"/>
<text x="60" y="30">height of the hand (cm over its lowest)</text>${line(rows.map((r) => r.hand[1] - b.hand[1]), '#1a56c4', 40, 160, 40)}
<text x="60" y="235">hand speed (cm/s)</text>${line(speed, '#c43d1a', 245, 160, 60)}<text x="60" y="440">muscle work (0 to 1)</text>${line(work, '#159a45', 450, 160, 1)}
<text x="820" y="30">path from the side (same scale both ways)</text><path fill="none" stroke="#1a56c4" stroke-width="3" d="${xs.map((h, i) => `${i ? 'L' : 'M'}${1100 + (h[0] - t.hand[0]) * 12} ${540 - (h[1] - b.hand[1]) * 12}`).join('')}"/><text x="820" y="600">feet  ←   → head</text></svg>`);
  }
}
