#!/usr/bin/env node
/** The table of every lift's camera pauses, from the data itself: node tools/lifter3d/pauses.mjs [--json] */
import { readdirSync, existsSync } from 'node:fs';
import { SPOTS, PLAIN } from '../../src/lifter3d/spots.js';
import { HOLD, sourcedRange } from '../../src/lifter3d/hold.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { unpack } from '../../src/lifter3d/body.js';
import { readFileSync } from 'node:fs';

const dir = new URL('../../src/lifter3d/', import.meta.url), raw = readFileSync(new URL('body/body.bin', dir)), body = unpack(JSON.parse(readFileSync(new URL('body/body.json', dir), 'utf8')), raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const ids = ['db-bench', ...readdirSync(new URL('lifts/', dir)).filter((f) => /^[a-z-]+[a-z0-9]*\.js$/.test(f) && !/^(family|index|kit|move|gear|where|skin|hands)/.test(f)).map((f) => f.slice(0, -3))];
export const facing = (round) => { const r = ((round + 540) % 360) - 180; return Math.abs(r) < 30 ? 'side' : r > 0 ? (r < 60 ? 'side, turned to the front' : r < 105 ? 'front or foot end' : 'front, other side') : r > -60 ? 'side, turned to the head end' : 'back or head end'; };
const rows = [];
for (const id of ids) {
  const sheet = existsSync(new URL(`../strength/technique-sheets/${id}.js`, dir)) ? (await import(new URL(`../strength/technique-sheets/${id}.js`, dir))).default : null;
  const l = SPOTS[id] ?? PLAIN, lift = id === 'db-bench' ? null : (await loadLifts([id]).catch((e) => { console.error(id, e.message); return {}; }))[id], show = lift && perform(lift, body), second = sheet?.views?.second;
  rows.push({ id, main: `${facing(l.main.round)}`, hides: second?.why ?? l.ours ?? (sheet ? 'nothing (its sheet)' : 'no sheet yet'), pauses: l.spots.map((p) => { const s = show?.by(p.when === 'start' ? 0 : 1); const seat = s ? p.seat(s) : { round: -90, up: 87 }; return { when: p.when, from: seat.up > 45 ? 'above' : facing(seat.round), round: Math.round(seat.round), up: Math.round(seat.up), lines: p.say.map((w) => w.line) }; }), hold: HOLD[id]?.keep ?? null, range: sourcedRange(id, sheet), measure: HOLD[id]?.measure ?? null, sheetSaysSecond: second ? second.view : null, gap: !!second !== l.spots.length > 0 });
}
const degrees = (r) => (r.range ? `${r.measure}: aim ${r.range.aim ?? '-'}, ${r.range.min ?? 'any'} to ${r.range.max ?? 'any'}` : 'no sourced number');
if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
else { console.log('| Lift | Main view | What it hides | Pause: when, from where, the line | Hold: the line or angle | Degrees on its sheet |\n|---|---|---|---|---|---|'); for (const r of rows) console.log(`| ${r.id} | ${r.main} | ${r.hides} | ${r.pauses.map((p) => `${p.when}, ${p.from}: ${p.lines.map((x) => `"${x}"`).join(', then ')}`).join('; ') || 'none'} | ${r.hold ?? 'missing'} | ${degrees(r)} |`); }
