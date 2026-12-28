#!/usr/bin/env node
/** His body and his lifts as plain numbers for the Blender side: WORK=/tmp/tank node tools/lifter3d/tank/numbers.mjs (README.md beside this file).
 * body.json: the skin's triangles, bones and their heads; armw.f32: how much each point belongs to an arm; who.u8, how.u8: its bones and shares;
 * bones.json: every bone at 25 even steps of a rep, all 48 lifts; fr-curl.f32: the skin at rest and at those steps of the curl. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { readBody } from '../body.mjs';
import { loadLifts } from '../../../src/lifter3d/lifts/index.js';
import { perform } from '../../../src/lifter3d/lifts/move.js';
import { MOVED } from '../../../src/strength/in3d.js';

const W = process.env.WORK ?? '/tmp/tank', b = await readBody(), n = b.info.points, bones = b.info.bones, L = await loadLifts(MOVED);
mkdirSync(W, { recursive: true });
const put = (name, data) => writeFileSync(`${W}/${name}`, typeof data === 'string' ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength));
put('body.json', JSON.stringify({ index: [...b.index.slice(0, b.info.parts.skin)], bones: bones.map((q) => q.name), heads: bones.map((q) => q.head) }));
const arm = bones.map((q) => /arm|wrist|finger|metacarpal|hand/i.test(q.name)), aw = new Float32Array(n);
for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (arm[b.who[i * 4 + k]]) aw[i] += b.how[i * 4 + k] / 255;
put('armw.f32', aw); put('who.u8', Uint8Array.from(b.who.slice(0, n * 4))); put('how.u8', Uint8Array.from(b.how.slice(0, n * 4)));
const steps = (id) => { const show = perform(L[id], b); return Array.from({ length: 25 }, (_, i) => show.by(i / 24, 0.3).bones.map((q) => [...q.p, ...q.q])); };
put('bones.json', JSON.stringify({ heads: bones.map((q) => q.head), lifts: Object.fromEntries(MOVED.map((id) => [id, steps(id)])) }));
/** A vector turned by a quaternion. */
const turn = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const skin = new Float32Array(26 * n * 3); skin.set(b.pos.slice(0, n * 3));
steps('curl').forEach((at, s) => { for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
  const share = b.how[i * 4 + k] / 255, j = b.who[i * 4 + k], q = at[j], h = bones[j].head; if (!share) continue;
  const v = turn(q.slice(3), [0, 1, 2].map((c) => b.pos[i * 3 + c] - h[c])); for (let c = 0; c < 3; c++) skin[((s + 1) * n + i) * 3 + c] += share * (v[c] + q[c]);
} });
put('fr-curl.f32', skin); console.log(`${n} points, ${bones.length} bones, ${MOVED.length} lifts in ${W}`);
