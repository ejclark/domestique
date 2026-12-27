/** The 3D lifter lights and swells what they should feel (the body study of Dec 26): the usual wrong place takes no color, a short muscle stands out more than a stretched one. Measured on the poses the screen draws. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { opened, unpack } from '../../src/lifter3d/body.js';
import { TINTED, effort } from '../../src/lifter3d/effort.js';
import { liftFor } from '../../src/lifter3d/lift.js';
import { NAMES } from '../../src/lifter3d/muscles.js';
import { SHADES } from '../../src/lifter3d/lifts/shades.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.js';
import { FIXES } from '../../tools/lifter3d/shade-fixes.mjs';
import { SOURCES } from '../../src/strength/technique-sheets/index.js';

const DIR = new URL('../../src/lifter3d/body/', import.meta.url), raw = readFileSync(new URL('body.bin', DIR));
const body = unpack(JSON.parse(readFileSync(new URL('body.json', DIR))), await opened(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
/** Stands in for the stage: takes every call and draws nothing. */
const nothing = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : p === Symbol.iterator ? function* () {} : p === 'then' ? undefined : nothing()), apply: nothing, construct: nothing, set: () => true });
/** One rep as the screen has it, in 200 moments. */
async function screen(id) {
  const l = await liftFor(id, body, nothing(), 'dial');
  const all = Array.from({ length: 200 }, (_, i) => { const t = (i / 200) * l.rep * 0.999; return { k: l.clock(t), s: l.solved(t) }; });
  return { all, near: (k) => all.reduce((a, b) => (Math.abs(b.k - k) < Math.abs(a.k - k) ? b : a)) };
}
/** How far a part stands out at equal effort, mm. */
const swell = (id, m, part) => effort(body.rig, m.s, { share: SHADES[id], load: 0.9 })[(NAMES.length + NAMES.indexOf(part)) * 4 + 2] * 1000;

test('the usual wrong place takes no color, and every correction to the count is in the file, with a source', () => {
  for (const id of ['row', 'cs-row', 'ez-row', 'band-row', 'lateral-raise', 'band-lateral-raise', 'lean-lateral-raise']) assert.ok(SHADES[id]['traps-upper'] < TINTED, id);
  for (const f of FIXES) {
    assert.ok(f.src.length && f.src.every((s) => SOURCES[s]), f.src.join());
    for (const id of f.lifts) for (const [p, v] of Object.entries(f.parts)) assert.equal(SHADES[id][p], v, `${id} ${p}: write shades.js again (tools/lifter3d/shades.mjs)`);
  }
});

test('a row: the back of the shoulder and the middle back are long at the bottom and full at the top', async () => {
  for (const id of ['row', 'cs-row', 'ez-row', 'band-row']) {
    const r = await screen(id), [low, top] = [r.near(0), r.near(1)];
    for (const [part, by] of [['delt-rear', 1.15], ['traps-middle', 1.05], ['lats', 1]]) assert.ok(swell(id, top, part) > swell(id, low, part) * by, `${id} ${part}: ${swell(id, low, part).toFixed(1)} -> ${swell(id, top, part).toFixed(1)}`);
  }
});


test('a muscle over two joints is read at both: the hamstrings are long in a hinge and short in a curl, the calf follows the ankle', async () => {
  for (const [id, part, up] of [['rdl', 'ham-outer-long', false], ['leg-curl', 'ham-outer-long', true], ['calf-raise', 'calf-inner', true], ['leg-extension', 'quad-outer', true]]) {
    const r = await screen(id), one = r.near(0), two = r.near(1), share = { [part]: 1 }, at = (m) => effort(body.rig, m.s, { share, load: 0.9 })[NAMES.indexOf(part) * 4 + 2] * 1000;
    assert.ok(up ? at(two) > at(one) * 1.4 : at(one) > at(two) * 1.4, `${id} ${part}: ${at(one).toFixed(1)} -> ${at(two).toFixed(1)} mm`);
  }
});

test('on the leg attachment the light goes with the plates: most of it half way', async () => {
  for (const id of ['leg-extension', 'leg-curl']) {
    const lift = onLegPiece((await loadLifts([id]))[id]), show = perform(lift, body), pull = (k) => lift.work(show.by(k), k);
    assert.ok(pull(0.4) > pull(1) * 1.5, `${id}: ${pull(0.4).toFixed(2)} half way, ${pull(1).toFixed(2)} at the top`); assert.ok(pull(0) > 0.6, `${id} starts at ${pull(0).toFixed(2)}`);
  }
});
