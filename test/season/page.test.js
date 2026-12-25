/**
 * The season follows the page's wiring call for call, since main.js can't be imported in pieces. So: the same two weeks, the
 * same odd sets, once through the real page's buttons and once through tools/season. What each leaves saved must be the same.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, extra, startWell, storage } from '../strength/page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { loadRules } from '../../tools/season/rules.js';
import { season } from '../../tools/season/season.js';
import { draw } from '../../tools/season/lifter.js';

const OPENED = new Date(2026, 11, 25, 20).getTime();
const $ = (id) => byId[id];
/** Short sets, easy sets, sets to failure, and some with no answer: every branch of what follows a set. */
const odd = (n) => ({ short: [0, 0, 3, 0, 1, 0, 0, 5][n % 8], says: [4, 1, 2, 0, null, 3, 4, 4, 2, 1, 4][n % 11] });

test('two weeks through the real page and through the season leave the same weights, reps and workouts saved', async () => {
  const R = await loadRules();
  let n = 0;
  const who = draw(1, { noise: false, misses: 'none', away: 0, weekend: true, bonus: false, easy: false, early: false, told: false, leaves: null, taps: false, openedBefore: 3 });
  const s = await season(R, who, { line: { from: '2026-12-28', weeks: 2 }, set: (body, step) => { const o = odd(n++); return { reps: Math.max(0, step.reps - o.short), spare: 3, says: o.says }; } });
  assert.equal(s.workouts.length, 8);
  const sets = n;

  storage.set(KEY, JSON.stringify({ days: 4, buddy: false, watch: false, gearSeen: true, startAt: OPENED, planAt: new Date(2026, 11, 28).getTime(), lifts: {}, sessions: [], usual: { at: OPENED, weights: {} } })); // asked already, and none known
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: OPENED });
  await import('../../src/strength/main.js');
  n = 0;
  for (const w of s.workouts) {
    mock.timers.setTime(new Date(2026, 11, 28 + w.day, 7).getTime());
    $('superset').change(); // the page looks at the day again
    startWell(mock);
    for (let t = 0; t < 12 && !$('label').textContent; t++) mock.timers.tick(250); // a moment to get there; each loop draws once
    for (let k = 0; k < 100 && $('summary').hidden; k++) {
      const warm = /Warm-up/i.test($('label').textContent);
      mock.timers.tick(70000); mock.timers.tick(250); // as long as the slowest set needs
      $('done').click();
      for (let t = 0; t < 4; t++) mock.timers.tick(250);
      if (!warm) {
        const o = odd(n++);
        const less = extra.find((e) => e.dataset.adj === 'reps' && Number(e.dataset.by) < 0);
        for (let x = 0; x < o.short; x++) less.click();
        if (o.says !== null) $('rir-row').children[o.says].click();
        else if ($('rest').hidden) { $('finish').click(); $('finish').click(); } // the last set, no answer
      }
      mock.timers.tick(1000);
      if ($('summary').hidden) { $('skip').click(); mock.timers.tick(1000); }
    }
    $('again').click();
  }
  assert.equal(n, sets, 'the page walked as many sets');
  const page = JSON.parse(storage.get(KEY));
  assert.deepEqual(page.lifts, s.lifts);
  const plain = (x) => x.map(({ dayId, name, setsDone, setsPlanned, reps, upCount, lifts }) => ({ dayId, name, setsDone, setsPlanned, reps, upCount, lifts }));
  assert.deepEqual(plain(page.sessions), plain(s.sessions));
});
