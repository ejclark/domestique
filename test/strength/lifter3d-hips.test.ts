/**
 * The 3D lifter's hips, measured on his own skin as each lift bends it: the seat runs flat into the back of the thigh, the belly stays
 * up out of the thighs' way, no flesh is lost and no skin turns inside out where it could be seen.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mts';
import { loadLifts, FILES } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { evened, seated } from '../../src/lifter3d/effort.ts';
import { BENCH } from '../../src/lifter3d/bench.ts';
import { lying, settle, undersides } from '../../src/lifter3d/poses.ts';
import { JOINT, BODY } from '../../src/lifter3d/lifts/kit.ts';
import { add, sub, mul, dot, cross, len, unit, square, turn, between } from '../../src/lifter3d/maths.ts';

const body = await readBody(), { info, pos, who, how, index } = body, SIDES = ['L', 'R'];
const names = info.bones.map((b) => b.name), heads = info.bones.map((b) => b.head), rest = Array.from({ length: info.points }, (_, i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
const HIP = body.rig.head('upperleg01.L'), KNEE = body.rig.head('lowerleg01.L'), { waist, slope } = info.wear;
/** The skin from the waistband to mid thigh, both sides. */
const tris = Array.from({ length: info.parts.skin / 3 }, (_, t) => [0, 1, 2].map((k) => index[t * 3 + k])).filter((t) => t.every((i) => rest[i][1] > 0.7 && rest[i][1] < 1.06 && Math.abs(rest[i][0]) < 0.26)), ids = [...new Set(tris.flat())];
const bent = (s) => { const at = new Map(ids.map((i) => { const p = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (!w) continue; const n = who[i * 4 + k], v = turn(s.bones[n].q, sub(rest[i], heads[n])); for (let a = 0; a < 3; a++) p[a] += (s.bones[n].p[a] + v[a]) * w; } return [i, p]; })); return (i) => at.get(i); };
// where that skin is cut off (the waist and each thigh) a flat lid closes it, so it holds a volume
const lids = (() => { const on = new Set(tris.flatMap((t) => t.map((a, k) => `${a},${t[(k + 1) % 3]}`))), next = new Map([...on].map((e) => e.split(',').map(Number) as [number, number]).filter(([a, b]) => !on.has(`${b},${a}`))), out = []; while (next.size) { const ring = []; let p = next.keys().next().value; while (next.has(p)) { ring.push(p); const q = next.get(p); next.delete(p); p = q; } out.push(ring); } return out; })();
const litres = (P) => { const wedge = (a, b, c) => (dot(a, cross(b, c)) / 6) * 1000; let v = 0; for (const t of tris) v += wedge(...(t.map(P) as [number[], number[], number[]])); for (const r of lids) { const c = mul(r.reduce((s, i) => add(s, P(i)), [0, 0, 0]), 1 / r.length); r.forEach((i, k) => { v += wedge(P(r[(k + 1) % r.length]), P(i), c); }); } return v; };
/** Every lift that loads, at its start, middle and far end. */
const moments = [], missing = [];
for (const id of FILES) { let lift; try { lift = (await loadLifts([id]))[id]; } catch { missing.push(id); continue; } const show = perform(lift, body); for (const k of [0, 0.5, 1]) { const s = show.by(k), P = bent(s), up = turn(s.bones[names.indexOf('root')].q, [0, 1, 0]); moments.push({ id, k, s, P, lean: between(up, [0, 1, 0]), thigh: Object.fromEntries(SIDES.map((d) => [d, sub(s.joints[d].knee, s.joints[d].hip)])) }); } }
const level = (m, d) => Math.abs(between(m.thigh[d], [0, -1, 0]) - 90), squats = moments.filter((m) => /squat|lunge|rfe/.test(m.id) && level(m, 'L') < 15);

test('every lift was looked at', () => { assert.deepEqual(missing.filter((id) => id !== 'ez-curl'), [], 'ez-curl asks family-arms.js for barCurl, which is not there yet'); assert.ok(squats.length >= 6); });

test('the hip joint sits where people have it, and the lifts know where that is', () => {
  // measured in 11 adults (Fiorentino 2016, PMC4893978): 8.7 cm out, 4.4 cm behind and 8.0 cm under the front point of the hip bone (here z 0.10, y 0.98)
  assert.ok(Math.abs(HIP[0] - 0.087) < 0.012, `${HIP[0]} m out from the middle`); assert.ok(Math.abs(HIP[1] - 0.9) < 0.035, `${HIP[1]} m high`);
  const [back, front] = [Math.min, Math.max].map((f) => f(...ids.filter((i) => Math.abs(rest[i][1] - HIP[1]) < 0.012 && Math.abs(rest[i][0] - HIP[0]) < 0.012).map((i) => rest[i][2])));
  const deep = (front - HIP[2]) / (front - back); assert.ok(deep > 0.3 && deep < 0.42, `${(deep * 100).toFixed(0)} % of the way from the front of him to the back`);
  const mid = body.rig.head('spine05'); for (const a of [1, 2]) assert.ok(Math.abs(HIP[a] - mid[a] - JOINT[a]) < 0.0006, 'kit.js says another place'); assert.ok(Math.abs(BODY.hipOut - HIP[0]) < 0.0006);
  const [thigh, shin] = [body.rig.L.leg.l1, body.rig.L.leg.l2]; assert.ok(thigh / shin > 0.94 && thigh / shin < 1.02, `thigh ${thigh}, shin ${shin}`);
});

test('the thigh bone runs down the middle of the thigh, so a bent leg is no pad on top of its joint', () => {
  // shares of the way from the front of the thigh to its back, a third and half of the way down; at 0.62 the thigh stood on its bone
  for (const u of [0.33, 0.5]) { const at = add(HIP, mul(sub(KNEE, HIP), u)), z = ids.filter((i) => Math.abs(rest[i][1] - at[1]) < 0.012 && Math.abs(rest[i][0] - at[0]) < 0.02).map((i) => rest[i][2]), share = (Math.max(...z) - at[2]) / (Math.max(...z) - Math.min(...z)); assert.ok(share > 0.4 && share < 0.56, `${u}: ${share.toFixed(2)}`); }
});

test('he folds at the hip joint: with thighs level the crease in front lies over the joint, not down the thigh', () => {
  for (const m of squats) {
    const J = m.s.joints.L.hip, th = unit(m.thigh.L), strip = []; for (let y = 1.02; y > 0.8; y -= 0.01) { const on = ids.filter((i) => rest[i][0] > 0.05 && rest[i][0] < 0.08 && Math.abs(rest[i][1] - y) < 0.006); if (on.length) strip.push(m.P(on.reduce((a, b) => (rest[b][2] > rest[a][2] ? b : a)))); }
    let crease = null, sharp = 0; for (let i = 3; i < strip.length - 3; i++) { const a = between(sub(strip[i], strip[i - 3]), sub(strip[i + 3], strip[i])); if (a > sharp) { sharp = a; crease = strip[i]; } }
    const along = dot(sub(crease, J), th); assert.ok(along > -0.02 && along < 0.065, `${m.id} at ${m.k}: ${(along * 100).toFixed(1)} cm down the thigh`);
  }
});

test('from the side the muscle runs over the hip into the thigh: no notch in the outer hip at any depth of a squat', () => {
  const near = ids.filter((i) => rest[i][0] > 0.05 && rest[i][1] < 1.0), C = 0.008;
  for (const m of moments.filter((x) => /^(bodyweight|goblet)-squat$/.test(x.id))) {
    const J = m.s.joints.L.hip, th = unit(m.thigh.L), root = m.s.bones[names.indexOf('root')].q, up = turn(root, [0, 1, 0]), fwd = turn(root, [0, 0, 1]), lift = [-th[1], th[0], 0], o = lift[1] > 0 || (lift[1] === 0 && lift[0] < 0) ? 1 : -1, map = new Map();
    for (const i of near) { const p = m.P(i), k = `${Math.round(p[0] / C)},${Math.round(p[1] / C)}`; map.set(k, Math.max(map.get(k) ?? -9, p[2])); }
    const out = (x, y) => { let b = -9; for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) b = Math.max(b, map.get(`${Math.round(x / C) + dx},${Math.round(y / C) + dy}`) ?? -9); return b; };
    for (const h of [-0.03, 0, 0.03, 0.05]) {
      const a = add(J, add(mul(up, 0.045), mul(fwd, h * 0.6 - 0.02))), b = add(J, add(mul(th, 0.2), mul(lift, o * h))), line = []; for (let u = 0; u <= 20; u++) { const z = out(a[0] + ((b[0] - a[0]) * u) / 20, a[1] + ((b[1] - a[1]) * u) / 20); if (z > -5) line.push([u, z]); }
      let dip = 0; for (const [u, z] of line) for (const [p, zp] of line) for (const [q, zq] of line) if (p < u && q > u) dip = Math.max(dip, zp + ((zq - zp) * (u - p)) / (q - p) - z); assert.ok(dip < 0.025, `${m.id} at ${m.k}: ${(dip * 100).toFixed(1)} cm deep`);
    }
  }
});

test('the thigh keeps its length', () => { for (const m of moments) for (const d of SIDES) assert.ok(Math.abs(len(m.thigh[d]) - len(sub(KNEE, HIP))) < 1e-4, `${m.id} ${m.k}`); });

test('thighs level: the seat runs into the back of the thigh in one line, it does not hang under it', () => {
  // sitting on a flat chair a man touches it from seat to mid thigh, so the two are near one plane; loose flesh in the air may sink a finger's width
  for (const m of squats) {
    const th = unit(m.thigh.L), J = m.s.joints.L.hip, q = m.s.bones[names.indexOf('upperleg02.L')].q, down = unit(square(turn(q, [0, 0, -1]), th));
    const spots = ids.filter((i) => rest[i][0] > 0.03 && rest[i][0] < 0.18 && rest[i][2] < HIP[2]).map((i) => { const v = sub(m.P(i), J); return [dot(v, th), dot(v, down)]; });
    const lowest = (a, b) => Math.max(...spots.filter(([u]) => u > a && u < b).map(([, h]) => h)), under = lowest(0.114, 0.14), hang = lowest(-0.2, 0.12) - under;
    assert.ok(hang < 0.018, `${m.id} at ${m.k}: hangs ${(hang * 100).toFixed(1)} cm under the thigh`); assert.ok(hang > -0.01, `${m.id} at ${m.k}: scooped out by ${(-hang * 100).toFixed(1)} cm`);
  }
});

test('squatting on both feet, no part of the belly sinks below the hip joints', () => {
  const belly = ids.filter((i) => { const [x, y, z] = rest[i]; return Math.abs(x) < 0.06 && z > 0.06 && y > HIP[1] && y < waist - slope * (z - 0.02); }), both = squats.filter((m) => level(m, 'R') < 15); assert.ok(belly.length > 50 && both.length >= 2);
  for (const m of both) { const low = Math.min(...belly.map((i) => m.P(i)[1])) - m.s.joints.L.hip[1]; assert.ok(low > -0.001, `${m.id} at ${m.k}: ${(low * 100).toFixed(1)} cm`); }
});

test('bending loses no flesh: the hips hold what they hold standing', () => {
  const all = litres((i) => rest[i]); assert.ok(lids.length === 3 && all > 12 && all < 20, `${all} litres`);
  for (const m of moments) { const off = (litres(m.P) / all - 1) * 100; assert.ok(Math.abs(off) < (squats.includes(m) ? 5.5 : 8), `${m.id} at ${m.k}: ${off.toFixed(1)} %`); }
});

// between the legs, where his thighs touch, a few triangles smaller than a fingernail may fold: nobody sees them
test('no skin turns over on the seat, the sides or the back of the thigh, and little of it deep in the crease in front', () => {
  for (const m of moments) {
    let deep = 0;
    for (const t of tris) {
      const flat = (P) => { const [a, b, c] = t.map(P); return cross(sub(b, a), sub(c, a)); }, was = flat((i) => rest[i]), want = [0, 0, 0];
      for (const i of t) for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (w) turn(m.s.bones[who[i * 4 + k]].q, was).forEach((v, a) => { want[a] += v * w; }); }
      if (dot(flat(m.P), want) >= 0) continue; deep++; const [x, y, z] = rest[t[0]]; assert.ok(z > 0.03 || (Math.abs(x) < 0.02 && y < 0.88), `${m.id} at ${m.k}: turned over at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`);
    }
    assert.ok(deep < tris.length / 40, `${m.id} at ${m.k}: ${deep} of ${tris.length} in the crease`);
  }
});

test('his left hip bends as his right does', () => {
  // the skin's own shares, then a squat: every point has a twin across the middle
  const key = ([x, y, z]: number[]) => [x, y, z].map((v) => Math.round(v * 2500)).join(), near = new Map(); for (const i of ids) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) { const k = key(rest[i]).split(',').map(Number); near.set([k[0] + dx, k[1] + dy, k[2] + dz].join(), i); }
  const squat = moments.find((m) => m.id === 'goblet-squat' && m.k === 1);
  let pairs = 0, worst = 0; for (const i of ids) { const j = near.get(key([-rest[i][0], rest[i][1], rest[i][2]])); if (j === undefined) continue; pairs++; const [a, b] = [squat.P(i), squat.P(j)]; worst = Math.max(worst, len(sub(a, [b[0], b[1], -b[2]]))); }
  assert.ok(pairs > ids.length * 0.9, `${pairs} of ${ids.length} have a twin`); assert.ok(worst < 0.004, `${(worst * 1000).toFixed(1)} mm apart`);
});

test('lying on the flat bench both his seat and his shoulders press into the pad', () => {
  const low = (s, a, b) => { let y = 9; for (let i = 0; i < info.points; i += 2) { const p = rest[i]; if (p[2] > 0 || Math.abs(p[0]) > 0.14 || p[1] < a || p[1] > b) continue; let h = 0; for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (w) { const n = who[i * 4 + k]; h += (s.bones[n].p[1] + turn(s.bones[n].q, sub(p, heads[n]))[1]) * w; } } y = Math.min(y, h); } return y - BENCH.top; };
  const flat = [settle(body.rig, lying(0), (s) => undersides(body)(s, () => BENCH.top)).solved, settle(body.rig, lying(1), (s) => undersides(body)(s, () => BENCH.top)).solved, ...moments.filter((m) => m.id === 'close-press').map((m) => m.s)]; assert.ok(flat.length >= 4);
  for (const s of flat) for (const [what, a, b] of [['seat', 0.8, 0.97], ['shoulders', 1.2, 1.4]]) { const h = low(s, a, b); assert.ok(h < 0.002 && h > -0.02, `${what} ${(h * 100).toFixed(1)} cm over the pad`); }
});

test('the thigh keeps an even outline all the way down: no hump on top, no sag below, against how it stands', async () => {
  const lift = perform((await loadLifts(['bodyweight-squat']))['bodyweight-squat'], body);
  const { pos, who, how, rig } = body, n = body.info.points;
  /** How far the skin lies in front of and behind the line from hip to knee, by tenths of the way down, metres. */
  const outline = (k) => {
    const s = lift.by(k), J = s.joints.L, a = sub(J.knee, J.hip), l = Math.hypot(a[0], a[1]), u = [a[0] / l, a[1] / l], bent = seated(s, 'L'), front = [], back = [];
    for (let i = 0; i < n; i++) {
      const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; if (p[0] < 0.07 || p[0] > 0.13 || p[1] > 1 || p[1] < 0.5) continue;
      let q = [0, 0, 0]; for (let j = 0; j < 4; j++) { const w = how[i * 4 + j] / 255, b = who[i * 4 + j]; if (w) q = q.map((v, c) => v + w * add(s.bones[b].p, turn(s.bones[b].q, sub(p, rig.bones[b].head)))[c]); }
      const d = sub(q, J.hip), t = Math.round(((d[0] * u[0] + d[1] * u[1]) / l) * 10), out = d[0] * u[1] - d[1] * u[0], ahead = p[2] > 0.03, more = evened((0.929 - p[1]) / 0.42, ahead, bent), list = ahead ? front : back;
      list[t] = Math.max(list[t] ?? -1, (ahead ? out : -out) + more);
    }
    return { front, back };
  };
  const stands = outline(0); for (const k of [0.5, 0.75, 1]) { const now = outline(k); for (const t of [3, 4, 5, 6, 7]) for (const side of ['front', 'back']) { const more = now[side][t] - stands[side][t]; assert.ok(more < 0.007 && more > -0.02, `at ${k}, ${side}, ${t} tenths down: ${(more * 100).toFixed(2)} cm`); } }
});

test('his calves carry his thighs: about seven tenths of a thigh round, both read straight across', () => {
  // round his left leg at one height, straight across the skin: the widest place on each part, as a tape finds it
  const tape = (from, to) => Math.max(...Array.from({ length: 9 }, (_, n) => from + ((to - from) * n) / 8).map((y) => {
    const at = rest.filter((p) => Math.abs(p[1] - y) < 0.006 && p[0] > 0.02 && p[0] < 0.3).map((p) => [p[0], p[2]]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const side = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && side(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
    const ring = [...half(at), ...half([...at].reverse())]; return ring.reduce((s, p, i) => s + Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]), 0) * 100;
  }));
  const calf = tape(0.28, 0.4), thigh = tape(0.72, 0.815); assert.ok(calf > 40.5 && calf < 43, `calf ${calf.toFixed(1)} cm`); assert.ok(calf / thigh > 0.695 && calf / thigh < 0.75, `calf ${calf.toFixed(1)}, thigh ${thigh.toFixed(1)}: ${(calf / thigh).toFixed(3)}`);
});
