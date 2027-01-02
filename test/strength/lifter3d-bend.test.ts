/**
 * The film man where he bends, after the leg extension's clip of Dec 29: his shorts gaped and tore, his
 * knee had corners and his calf lay inside the seat. Every lift is posed here as the card poses it, and read as numbers, with no page.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readBody } from '../../tools/lifter3d/body.mts';
import { facing, points, unfold } from '../../src/lifter3d/film-man-file.ts';
import { FINE, finer, fitted, lain, lie, over } from '../../src/lifter3d/film-man-bend.ts';
import { drapes } from '../../src/lifter3d/effort.ts';
import { crease, creaseOf } from '../../src/lifter3d/knee.ts';
import { turn } from '../../src/lifter3d/maths.ts';
import { pads, BENCH } from '../../src/lifter3d/bench.ts';
import { LEG } from '../../src/lifter3d/leg-piece.ts';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.ts';
import { loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { skinOf } from '../../src/lifter3d/lifts/skin.ts';

/** A pad of the bench: where it begins, which way it runs, and its size. */
type Slab = { from: number[], along: number[], up: number[], long: number, wide: number, mid: number };
const at = (f) => readFileSync(new URL(`../../src/lifter3d/man/phone/${f}`, import.meta.url)), { parts } = await unfold(JSON.parse(String(at('shape.json'))), new Uint8Array(gunzipSync(at('shape.bin'))));
const read = (p) => ({ ...p, P: points(p), N: facing(p) });
const body = await readBody(), file = read(parts.skin), skin = finer(file, body), cloth = read(parts.shorts), down = lain(cloth, skin), n = cloth.P.length / 3;
const LIFTS = Object.fromEntries(Object.entries(await loadLifts()).map(([id, l]) => [id, onLegPiece(l)])), heads = body.info.bones.map((b) => b.head);
/** A place at rest, moved by the bones as point i of a part is; and a direction there. */
const bent = (s, { Q, W }, i, p) => { const o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = W[i * 4 + k] / 255; if (!w) continue; const b = s.bones[Q[i * 4 + k]], h = heads[Q[i * 4 + k]], v = turn(b.q, [p[0] - h[0], p[1] - h[1], p[2] - h[2]]); for (let a = 0; a < 3; a++) o[a] += (b.p[a] + v[a]) * w; } return o; };
const three = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The point of his skin nearest to where each point of the cloth lies down: it says how his skin moves there. */
const under = (() => { const some = []; for (let j = 0; j < skin.P.length / 3; j++) if (skin.P[j * 3 + 1] > 0.6 && skin.P[j * 3 + 1] < 1.08 && Math.abs(skin.P[j * 3]) < 0.27) some.push(j); return Array.from({ length: n }, (_, i) => { const p = three(down.at, i); let best = -1, d = Infinity; for (const j of some) { const e = far(p, three(skin.P, j)); if (e < d) { d = e; best = j; } } return best; }); })();
/** Where the card draws a point of the shorts. */
const worn = (s, i, lies = true) => { const p = three(cloth.P, i), q = three(down.at, i), w = three(down.out, i), l = lies ? lie(down.lies[i], drapes(s, p[0] > 0 ? 'L' : 'R'), p[1]) : 0; return bent(s, down, i, p.map((v, a) => v + (q[a] + w[a] * over(p[1]) - v) * l)); };

test('Q: "Do his shorts fit when he sits?" in every lift with a bent hip or a thigh off upright the hem lies on his thigh, all the way round but for the seam between his legs: it neither stands off like a pipe nor sinks into his skin', () => {
  const gaps = (s, lies) => { let high = 0, low = 0; for (let i = 0; i < n; i++) { const p = three(cloth.P, i), side = p[0] > 0 ? 'L' : 'R'; if (drapes(s, side) < 0.98 || p[1] > 0.75 || Math.abs(p[0]) < 0.03) continue; const j = under[i], q = three(down.at, i), a = bent(s, skin, j, q), b = bent(s, skin, j, q.map((v, k) => v + down.out[i * 3 + k])), c = worn(s, i, lies), g = [0, 1, 2].reduce((t, k) => t + (c[k] - a[k]) * (b[k] - a[k]), 0); high = Math.max(high, g); low = Math.min(low, g); } return [high * 1000, low * 1000]; };
  let looked = 0; for (const [id, lift] of Object.entries(LIFTS)) { const show = perform(lift, body); for (const k of [0, 0.5, 1]) { const [high, low] = gaps(show.by(k), true); if (high) looked += 1; assert.ok(high < 12, `${id} at ${k}: ${high.toFixed(0)} mm off his thigh`); assert.ok(low > -6, `${id} at ${k}: ${(-low).toFixed(0)} mm inside his thigh`); } }
  assert.ok(looked > 20, `${looked} bent hips looked at`);
  assert.ok(gaps(perform(LIFTS['leg-extension'], body).by(0), false)[0] > 20, 'worn as they are made they gape, which is what he saw: if not, the lying down may go');
});
test('Q: "Is that a round knee?" no edge of his skin that bends is long, and where two cuts meet the skin stays shut', () => {
  const longest = ({ P, I }) => { let most = 0; for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = three(P, I[t + k]), b = three(P, I[t + ((k + 1) % 3)]); if (Math.abs(a[1] - 0.505) < 0.06 && Math.abs(b[1] - 0.505) < 0.06 && a[1] < 0.69) most = Math.max(most, far(a, b)); } return most * 1000; };
  assert.ok(longest(file) > 40, 'his file alone has corners at the knee: if not, the cutting may go'); assert.ok(longest(skin) < FINE.still * 1000 + 1, `${longest(skin).toFixed(0)} mm`);
  // an edge is shut when as many triangles run along it one way as the other, counted by place
  // counted in length: a cut makes two of one that was open already
  const open = ({ P, I }) => { const e = new Map(), key = (i) => three(P, i).map((v) => Math.round(v * 1e5)).join(); let many = 0; for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = key(I[t + k]), b = key(I[t + ((k + 1) % 3)]); if (a === b) continue; const [q, way] = a < b ? [`${a}|${b}`, 1] : [`${b}|${a}`, -1]; e.set(q, (e.get(q) ?? 0) + way); } for (const [q, v] of e) if (v) { const [a, b] = q.split('|').map((x) => x.split(',').map(Number)); many += far(a, b) / 100; } return many; };
  const [was, now] = [open(file), open(skin)]; assert.ok(now < was * 1.05 + 1, `${now.toFixed(0)} mm of open edges, ${was.toFixed(0)} in his file`);
  for (let i = 0; i < skin.P.length / 3; i++) assert.equal(skin.W[i * 4] + skin.W[i * 4 + 1] + skin.W[i * 4 + 2] + skin.W[i * 4 + 3] > 250, true, `point ${i} is held by its bones`);
});
test('Q: "Is he on the seat or in it?" in every lift on the bench his legs sink into a pad no deeper than a cushion gives', () => {
  const legs = skinOf(body, /leg|foot/, { every: 2 }), joint = (d) => body.rig.bones[body.rig.at[`knee.${d}`]].head, slope = (6 * Math.PI) / 180, along = [Math.cos(slope), Math.sin(slope), 0];
  const slabs = (l) => { const { back, seat } = pads(l.bench), all = ([[back, BENCH.back], [seat, BENCH.seat]] as const).map(([p, long]): Slab => ({ ...p, long, wide: BENCH.wide / 2, mid: 0 })); if (l.gear.some((g) => g.kind === 'legs')) for (const s of [1, -1]) { const { x, top, deep, wide } = LEG.pad; all.push({ from: [x + 0.015 - (along[0] * deep) / 2, top - (along[1] * deep) / 2], along, up: [-along[1], along[0]], long: deep, wide: wide / 2, mid: s * (0.055 + wide / 2) }); } return all; };
  let many = 0; for (const [id, l] of Object.entries(LIFTS)) if (l.bench) { many += 1; const show = perform(l, body); for (const k of [0, 0.5, 1]) {
    const s = show.by(k), fold = { L: creaseOf(s, 'L'), R: creaseOf(s, 'R') }; let deep = 0;
    legs.at(s).forEach((q, x) => { const i = legs.pick[x], rest = three(body.pos, i), d = rest[0] > 0 ? 'L' : 'R', p = crease(rest, joint(d), q, fold[d]); for (const b of slabs(l)) { const v = [p[0] - b.from[0], p[1] - b.from[1]], u = v[0] * b.along[0] + v[1] * b.along[1], h = v[0] * b.up[0] + v[1] * b.up[1]; if (h > 0 || h < -BENCH.thick) continue; deep = Math.max(deep, Math.min(-h, u, b.long - u, b.wide - Math.abs(p[2] - b.mid))); } });
    assert.ok(deep < 0.04, `${id} at ${k}: ${(deep * 100).toFixed(1)} cm into a pad`);
  } } assert.ok(many > 14, `${many} lifts on the bench`);
});
test('the card lays the cloth down by the same sum as this check', () => {
  const code = readFileSync(new URL('../../src/lifter3d/film-man.ts', import.meta.url), 'utf8');
  assert.match(code, /\$\{lieCode\}/); assert.match(code, /\(onSkin \+ skinWay \* \$\{overCode\} - position\) \* lie/); assert.match(code, /finer\(read\(parts\.skin\), body\)/);
});
test('fitted in pieces, so a phone answers meanwhile, he is the same man to the last number', async () => {
  let rests = 0; const { skin: fine, laid } = await fitted(file, cloth, body, async () => { rests++; }); assert.ok(rests > 1, 'the page gets its turns');
  for (const k of ['P', 'N', 'Q', 'W', 'U', 'A', 'I']) assert.ok(Buffer.from(fine[k].buffer).equals(Buffer.from(skin[k].buffer)), k); for (const k of ['at', 'out', 'lies', 'Q', 'W']) assert.ok(Buffer.from(laid[k].buffer).equals(Buffer.from(down[k].buffer)), k);
});
