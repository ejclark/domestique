/** Practice the position where there is no 3D: the picture beside the words is him in that very step, and the words promise nothing that only the live one can show. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { byId, storage } from './page-dom.ts';
import { open } from './address-bar.ts';
import { LESSONS } from '../../src/strength/position.ts';
import { stepFile, stepPic, stepUrl } from '../../src/strength/position-pics.ts';
import { setWears } from '../../src/strength/wears.ts';
import { stale } from '../../tools/lifter3d/position-stills.mts';
import { madeUp } from '../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.UTC(2026, 11, 28, 15) });
const $ = (id) => byId[id], every = (say) => { for (const [lift, l] of Object.entries(LESSONS)) for (const [round, r] of l.rounds.entries()) for (const [step] of l.steps(r).entries()) say({ lift, round, step }, r, l.steps(r)[step]); };

test('Q: my hands are empty. Does the picture say so too? A picture of its own for every step, with weights only in a round that has them', () => {
  every((at, r, s) => {
    assert.equal(stepFile(at), `${at.lift}-${s.part}${r.bells ? '-bells' : ''}`);
    for (const top of ['tank', 'bare']) { setWears(top); assert.ok(existsSync(fileURLToPath(stepUrl(at))), stepUrl(at)); } setWears('tank');
    assert.equal(/data-turned="true"/.test(stepPic(at)), r.front === 'right', 'the other foot in front: he is the other way round');
  });
});
test('Q: he learned another way to kneel. Are the pictures still him? (node tools/lifter3d/position-stills.mts --check)', async () => assert.deepEqual(await stale(), []));
test('Q: no 3D on this machine. Does the picture go along with me, and do the words fit it?', async () => {
  storage.clear(); await open(mock, '#position-split-squat');
  const pic = () => /([\w-]+)\.webp/.exec($('position-fig').innerHTML)?.[1];
  assert.equal($('position-fig').dataset.state, 'plain'); assert.equal(pic(), 'split-squat-kneel');
  $('position-next').click(); assert.equal(pic(), 'split-squat-stand');
  $('position-next').click(); assert.equal(pic(), 'split-squat-freeze'); assert.doesNotMatch($('position-more').textContent, /two sides/, 'a still has one side'); assert.match($('position-more').textContent, /chest tall\.$/);
  for (let i = 0; i < 4; i += 1) $('position-next').click(); assert.equal(pic(), 'split-squat-take-bells');
});
