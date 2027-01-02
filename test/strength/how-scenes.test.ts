/** "Would I believe a person does this?" The ways in and out and the mistakes on the how-to pages (tools/lifter3d/how/), checked on the body itself, before a picture is drawn. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVED } from '../../src/strength/in3d.ts';
import { DAYS } from '../../src/strength/program.ts';
import { moveFor } from '../../src/strength/technique.ts';
import { cardsOf, repCards } from '../../src/strength/card.ts';
import { whereIs } from '../../src/lifter3d/lifts/where.ts';
import { momentsOf, filesOf, type Moment } from '../../tools/lifter3d/how/scenes.ts';
import { readBody } from '../../tools/lifter3d/body.mts';

const body = await readBody(), all = Object.fromEntries(await Promise.all(MOVED.map(async (id) => [id, await momentsOf(id, body)])));
const own = Object.entries(all).flatMap(([id, l]) => Object.entries(l).filter(([c, m]) => !m.empty && !repCards(moveFor(id)).includes(c)).map(([c, m]) => [`${id} ${c}`, m]));

test('his hands reach what they hold and his feet where they stand, in every step', () => {
  for (const [name, { solved: { off } }] of own) for (const s of ['L', 'R']) { if (!/^leg-extension/.test(name)) assert.ok(off[s].wrist < 0.02, `${name}: hand ${s} is ${off[s].wrist} m off`); assert.ok(off[s].ankle < 0.02, `${name}: foot ${s}`); }
});
test('a weight on the floor lies on it, and in its stand 14 mm over it; no weight goes through the floor', () => {
  for (const [name, m] of own) for (const g of m.gear.filter((x) => x.kind === 'bell')) { const { at, axis } = whereIs(g, m.solved, m.k), r = g.lb && g.lb <= 10 ? 0.05 : g.size ? 0.06 : 0.103, low = at[1] - r * Math.sqrt(Math.max(0, 1 - (axis[1] / Math.hypot(...axis)) ** 2)) - Math.abs(axis[1]) * (g.size ? 0.13 : 0.2); assert.ok(low > -0.012, `${name}: ${low}`); }
  const both = all['db-squat']['setup-1']; assert.equal(both.stands.length, 2); for (const s of ['L', 'R']) assert.ok(Math.abs(both.solved.grip[s].at[1] - 0.117) < 0.002);
});
test('a program lift has every step, and a step that shows another one\'s picture names one there is', async () => {
  const words = { 'cs-row': ['finish'], 'face-pull': ['finish'] };
  for (const id of new Set(Object.values(DAYS).flatMap((d) => (d.items ?? []).map((i) => i.ex)))) { const f = await filesOf(id, body); assert.deepEqual(cardsOf(moveFor(id)).filter((c) => !f[c]), words[id] ?? [], id); }
});
/** Degrees between the top of his spine and the bottom of it. */
const bend = (s) => { const q = (name) => s.bones[body.info.bones.findIndex((x) => x.name === name)].q; return (2 * Math.acos(Math.min(1, Math.abs(q('spine01').reduce((a, v, k) => a + v * q('spine05')[k], 0)))) * 180) / Math.PI; };
test('the mistake is plainly another pose than the lift done right', () => {
  for (const [name, m] of own.filter(([n]) => n.endsWith(' mistake'))) {
    const right = Object.values<Moment>(all[name.split(' ')[0]]).filter((x) => x !== m && !x.empty), far = (a, b) => Math.max(...['crown', 'hips'].map((j) => Math.hypot(...a[j].map((v, i) => v - b[j][i]))), ...['L', 'R'].flatMap((s) => ['elbow', 'wrist', 'knee', 'ankle'].map((j) => Math.hypot(...a[s][j].map((v, i) => v - b[s][j][i])))));
    // or none of those goes anywhere and his back tells it: an arch against a pad
    assert.ok(Math.min(...right.map((x) => far(m.solved.joints, x.solved.joints))) > 0.05 || Math.min(...right.map((x) => Math.abs(bend(m.solved) - bend(x.solved)))) > 9, `${name}: ${right.map((x) => Math.round(bend(m.solved) - bend(x.solved)))}`);
  }
});
