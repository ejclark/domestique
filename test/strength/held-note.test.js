/** A note that may be out of a song, on the page: "what would go?", and a yes or a no a tap away (ADR 0116). Made-up words. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './page-dom.js';
import { BuddyLog } from '../../src/strength/buddy-log.js';
import { memoryStorage } from '../../src/strength/store.js';
import { UNSURE, mountReport } from '../../src/strength/buddy-report.js';

test('the words anyone would read, one yes, one no, and gone once answered', () => {
  const log = new BuddyLog({ storage: memoryStorage() });
  log.begin({ name: 'Day T', build: 'x' });
  log.feedback('turn the light down', { where: '', by: 'note' });
  const did = [];
  let waits = ['turn the light down', 'move with the music'];
  const answer = (how, words) => () => { did.push([how, words]); waits = waits.filter((w) => w !== words); };
  const host = document.createElement('div');
  mountReport(host, { log, env: () => ({ build: 'x' }), held: () => waits.map((words) => ({ words, send: answer('send', words), keep: answer('keep', words) })) });
  const shows = (words) => host.all().some((e) => e.textContent === `${UNSURE} “${words}”`);
  const press = (name) => host.all().find((e) => e.textContent === name).click();
  assert.ok(shows('turn the light down') && shows('move with the music'));
  press('Send it');
  assert.ok(!shows('turn the light down') && shows('move with the music'));
  press('Keep it here');
  assert.deepEqual(did, [['send', 'turn the light down'], ['keep', 'move with the music']]);
  assert.ok(!host.all().some((e) => e.textContent === 'Send it'));
});
