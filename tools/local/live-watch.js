/**
 * What is wrong with one drawn moment of the 3D lifter, in words: a thing the lift doesn't use is there, one it uses is gone or
 * out of his hand, or something goes through him. It reads the room that is drawn and the lift's own data, never what the scene
 * thinks it set up, so a room put up wrong is caught. live-gym.js asks it at every moment it draws; live-check.mjs asks for whole loops.
 */
import { turn } from 'app/src/lifter3d/maths.js';
import { BENCH, pads } from 'app/src/lifter3d/bench.js';
import * as T from 'app/src/lifter3d/vendor/three.js';

/** Metres something may sink in before it counts: skin gives, and the plates' outline here is a plain cylinder. */
export const DEEP = { pad: 0.025, bell: 0.02, floor: 0.025 };
const HANDS = /lowerarm|wrist|hand|finger|metacarpal|thumb/;
const SIDES = ['L', 'R'];

/** What a lift should have round it, from its data; a lift with none of its own (the bench press) lies on a flat bench with two dumbbells. */
export const needs = (lift) => (lift ? { bench: lift.bench || null, gear: lift.gear ?? [], held: false, mat: Boolean(lift.mat), step: Boolean(lift.step) } : { bench: {}, gear: [], held: true, mat: false, step: false });

export function makeWatch(body, lift) {
  const want = needs(lift);
  const { pos, who, how, info } = body;
  const heads = info.bones.map((b) => b.head);
  const names = info.bones.map((b) => b.name);
  const pick = [];
  for (let i = 0; i < info.points; i += 4) pick.push(i);
  const free = pick.map((i) => !HANDS.test(names[who[i * 4]])); // the hands may touch what they hold
  const rooms = new WeakMap(); // each room as it came, before anything was put in it
  const known = (stage) => {
    if (rooms.has(stage)) return rooms.get(stage);
    const at = stage.scene.children.indexOf(stage.bench);
    const own = { first: new Set(stage.scene.children), mat: stage.scene.children[at + 1], step: stage.scene.children[at + 2] };
    rooms.set(stage, own);
    return own;
  };
  /** Straight after a room is made. */
  const met = (stage) => { known(stage); };
  const shows = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; let any = false; o.traverse((m) => { any ||= m.isMesh === true; }); return any; };
  /** Things missing, and things there that shouldn't be. */
  function things(stage, solved) {
    const out = [];
    const own = known(stage);
    if (shows(stage.bench) !== Boolean(want.bench)) out.push(want.bench ? 'the bench is missing' : 'a bench is there, and this lift has none');
    for (const k of ['mat', 'step']) if (shows(own[k]) !== want[k]) out.push(want[k] ? `the ${k} is missing` : `a ${k} is there, and this lift has none`);
    for (const s of SIDES) if (shows(stage.bells[s]) !== want.held) out.push(want.held ? 'a dumbbell is missing from his hand' : 'a dumbbell too many');
    const gear = stage.scene.children.filter((c) => !own.first.has(c));
    want.gear.forEach((g, i) => {
      if (g.kind === 'toes') return; // his own shoes
      if (!gear[i] || !shows(gear[i])) return out.push(`the ${g.kind === 'bell' ? 'dumbbell' : g.kind} is missing`);
      if (g.kind === 'bell' && SIDES.includes(g.hand)) { const [a, b] = [gear[i].position.toArray(), solved.grip[g.hand].at]; if (Math.hypot(...a.map((v, k) => v - b[k])) > 0.1) out.push('a dumbbell is not in his hand'); }
    });
    if (gear.length > want.gear.length) out.push(`${gear.length - want.gear.length} things too many in the room`);
    return out;
  }
  const skin = (solved) => pick.map((i) => {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 4; k += 1) {
      const w = how[i * 4 + k] / 255;
      if (!w) continue;
      const b = who[i * 4 + k];
      const s = solved.bones[b];
      const v = turn(s.q, [pos[i * 3] - heads[b][0], pos[i * 3 + 1] - heads[b][1], pos[i * 3 + 2] - heads[b][2]]);
      x += (s.p[0] + v[0]) * w; y += (s.p[1] + v[1]) * w; z += (s.p[2] + v[2]) * w;
    }
    return [x, y, z];
  });
  const into = (g) => { g.updateWorldMatrix(true, true); return g.matrixWorld.clone().invert(); };
  const sizes = new WeakMap();
  /** A dumbbell in its own terms, its handle along z: how far it reaches out from the handle, and to its end. */
  const size = (g) => {
    if (sizes.has(g)) return sizes.get(g);
    const inv = into(g), v = new T.Vector3(); let r = 0, half = 0;
    g.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); r = Math.max(r, Math.hypot(v.x, v.y)); half = Math.max(half, Math.abs(v.z)); } });
    sizes.set(g, { r, half });
    return sizes.get(g);
  };
  const PARTS = [[/upperleg/, 'thigh'], [/lowerleg|foot|toe/, 'lower leg'], [/pelvis|root|spine0[45]/, 'hips'], [/spine|clavicle|breast/, 'trunk'], [/shoulder|upperarm/, 'upper arm'], [/neck|head/, 'head']];
  /** Which part of him most of the points are on, and how deep the deepest is. [[index in pick, metres], …] */
  const where = (hit) => {
    const n = {};
    for (const [i] of hit) { const b = names[who[pick[i] * 4]], part = PARTS.find(([t]) => t.test(b))?.[1] ?? b; n[part] = (n[part] ?? 0) + 1; }
    return `his ${Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]}`;
  };
  /** What goes through him: a pad of the bench, a dumbbell's heads, the floor. */
  function through(stage, solved) {
    const out = [];
    const p = skin(solved);
    const few = 6; // a stray point is not a leg
    if (p.filter((v) => v[1] < -DEEP.floor).length > few) out.push('he goes through the floor');
    if (shows(stage.bench)) {
      const inv = into(stage.bench); // the pads' corners are round: a calf may stand in one
      const local = p.map((v) => new T.Vector3(...v).applyMatrix4(inv));
      const set = want.bench && typeof want.bench === 'object' ? want.bench : {};
      for (const [name, l] of Object.entries(pads(set))) {
        const hit = local.flatMap((v, i) => { const d = [v.x - l.from[0], v.y - l.from[1]], u = d[0] * l.along[0] + d[1] * l.along[1], h = d[0] * l.up[0] + d[1] * l.up[1]; return u > 0.03 && u < l.long - 0.03 && h < -DEEP.pad && h > -BENCH.thick && Math.abs(v.z) < BENCH.wide / 2 - 0.02 && !(u > l.long - 0.08 && Math.abs(v.z) > BENCH.wide / 2 - 0.06) ? [[i, -h]] : []; });
        if (hit.length > few) out.push(`the bench's ${name} goes through ${where(hit)}`);
      }
    }
    const bells = [...SIDES.map((s) => stage.bells[s]), ...stage.scene.children.filter((c) => !known(stage).first.has(c)).filter((c, i) => want.gear[i]?.kind === 'bell')];
    for (const g of bells.filter(shows)) {
      const inv = into(g), is = size(g), r = is.r - DEEP.bell, near = 0.073 + 0.01, far = is.half - DEEP.bell; // the heads: from beside the hand to the ends
      const hit = p.flatMap((v, i) => { if (!free[i]) return []; const q = new T.Vector3(...v).applyMatrix4(inv), d = Math.hypot(q.x, q.y); return d < r && Math.abs(q.z) > near && Math.abs(q.z) < far ? [[i, is.r - d]] : []; });
      if (hit.length > few) out.push(`a dumbbell goes through ${where(hit)}`);
    }
    return out;
  }
  return { met, things, through };
}
