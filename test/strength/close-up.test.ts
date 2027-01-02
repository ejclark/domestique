/** A rep from close by on a lift's how-to (src/lifter3d/close/): there where it is asked for, light, credited, and nothing on any other page. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { byId, storage } from './page-dom.ts';
import { open } from './address-bar.ts';
import { CLOSE, CREDIT } from '../../src/lifter3d/close/index.ts';
import { file, hasLoop } from '../../src/lift-loop.ts';
import { madeUp } from '../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.UTC(2026, 11, 28, 15) });
const cards = () => byId['tech-cards'], loops = () => cards().all().filter((c) => c.tagName === 'LIFT-LOOP'), at = (f) => new URL(`../../src/${f}`, import.meta.url);

test('Q: what does a curl look like from close by? A small picture beside the lift; a tap makes it the big one', async () => {
  storage.clear(); await open(mock, '#how-curl');
  assert.deepEqual(loops().map((l) => [l.attrs.lift, l.attrs.view]), [['curl', 'pair']]);
  cards().all().find((e) => e.dataset.kind === 'close').click(); assert.deepEqual(loops().map((l) => l.attrs.view), ['close'], 'one thing moves at a time');
});
test('Q: whose work is in it? Said on the page, with the license and that it was changed', () => {
  const said = cards().all().map((c) => c.innerHTML ?? '').join(' '); for (const c of CREDIT as { from: string, by: string, license: string, at: string, url?: string }[]) for (const w of [c.from, c.by, c.license, c.url ?? c.at]) assert.ok(said.includes(w), w); assert.equal(said.match(/changed\./g).length, CREDIT.length);
});
test('no other lift has one, and it is only asked for on the how-to', async () => {
  await open(mock, '#how-ez-rdl'); assert.deepEqual(loops().map((l) => l.attrs.view), ['pair']); assert.ok(!cards().all().some((c) => c.className === 'st-show-credits')); assert.equal(hasLoop('ez-rdl', { view: 'close' }), false);
  const uses = readdirSync(at('.'), { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && /lifter3d\/close|film\('close'\)/.test(readFileSync(at(f), 'utf8'))); assert.deepEqual(uses.sort(), ['lift-loop.ts', 'strength/how-show.ts', 'strength/technique-ui.ts' /* who made them */]);
});
test('light enough for a phone: a film under 1.2 MB, its still under 40 KB', () => { for (const k of Object.keys(CLOSE)) { assert.ok(statSync(fileURLToPath(file(k, 'mp4'))).size < 1_200_000); assert.ok(statSync(fileURLToPath(file(k, 'webp'))).size < 40_000); } });
