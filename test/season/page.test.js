/**
 * The season follows the page's wiring call for call, since main.js can't be imported in pieces. So: the same two weeks, the
 * same odd sets, once through the real page's buttons and once through tools/season. What each leaves saved must be the same.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { byId, extra, startWell, storage } from '../strength/page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { loadRules } from '../../tools/season/rules.js';
import { season } from '../../tools/season/season.js';
import { draw } from '../../tools/season/lifter.js';

/**
 * The page looks for room for each arrow's words, four pixels at a time: a lot of work for pictures nobody sees here. In this
 * test it takes big steps. Its own tests check where the words land.
 */
registerHooks({ load(url, context, next) {
  const file = next(url, context);
  return url.endsWith('/arrow-words.js') ? { ...file, source: String(file.source).replace('const STEP = 4;', 'const STEP = 100;') } : file;
} });

const OPENED = new Date(2026, 11, 25, 20).getTime();
const $ = (id) => byId[id];
/** Short sets, easy sets, sets to failure, and some with no answer: every branch of what follows a set. */
const odd = (n) => ({ short: [0, 0, 3, 0, 1, 0, 0, 5][n % 8], says: [4, 1, 2, 0, null, 3, 4, 4, 2, 1, 4][n % 11] });

/** The page's clock, ours to move: a jump draws once at the end of it. Drawing every quarter second took 9 of 22 seconds. */
let clock = 0;
const RealDate = Date;
class PageDate extends RealDate {
  constructor(...a) { super(...(a.length ? a : [clock])); }
  static now() { return clock; }
}
const tick = (ms) => { clock += ms; mock.timers.tick(ms); };
const later = (ms) => { clock += ms - 250; tick(250); };
const pageClock = { timers: { tick } };

test('two weeks through the real page and through the season leave the same weights, reps and workouts saved', async () => {
  const R = await loadRules();
  let n = 0;
  const who = draw(1, { noise: false, misses: 'none', away: 0, weekend: true, bonus: false, easy: false, early: false, told: false, leaves: null, taps: false, openedBefore: 3 });
  const s = await season(R, who, { line: { from: '2026-12-28', weeks: 2 }, set: (body, step) => { const o = odd(n++); return { reps: Math.max(0, step.reps - o.short), spare: 3, says: o.says }; } });
  assert.equal(s.workouts.length, 8);
  const sets = n;

  storage.set(KEY, JSON.stringify({ days: 4, buddy: false, watch: false, gearSeen: true, count: false, startAt: OPENED, planAt: new Date(2026, 11, 28).getTime(), lifts: {}, sessions: [], usual: { at: OPENED, weights: {} } })); // asked already, and none known; the count is off, since it takes an open set's reps from the clock and every set here is 70 s
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  clock = OPENED;
  globalThis.Date = PageDate;
  await import('../../src/strength/main.js');
  n = 0;
  for (const w of s.workouts) {
    clock = new Date(2026, 11, 28 + w.day, 7).getTime();
    $('superset').change(); // the page looks at the day again
    startWell(pageClock);
    tick(700);
    if ($('live').dataset.screen === 'ready' && !$('done').hidden) $('done').click(); // a new lift with a lesson waits for a tap (lesson/)
    for (let t = 0; t < 12 && !$('label').textContent; t++) tick(250); // a moment to get there; each loop draws once
    for (let k = 0; k < 100 && $('summary').hidden; k++) {
      const warm = /Warm-up/i.test($('label').textContent);
      later(70000); // as long as the slowest set needs
      $('done').click();
      later(1000);
      if (!warm) {
        const o = odd(n++);
        if ((o.short || o.says !== null) && $('ask').hidden && !$('set-was').hidden) { $('set-was').click(); later(1000); } // a set that went to plan is not asked about: they open it to put it right
        const less = extra.find((e) => e.dataset.adj === 'reps' && Number(e.dataset.by) < 0);
        for (let x = 0; x < o.short; x++) less.click();
        if (o.says !== null) $('rir-row').children[o.says].click();
        else if ($('rest').hidden) { $('finish').click(); $('finish').click(); } // the last set, no answer
      }
      later(1000);
      if ($('summary').hidden) { $('skip').click(); later(1000); }
    }
    $('again').click();
  }
  assert.equal(n, sets, 'the page walked as many sets');
  const page = JSON.parse(storage.get(KEY));
  assert.deepEqual(page.lifts, s.lifts);
  const plain = (x) => x.map(({ dayId, name, setsDone, setsPlanned, reps, upCount, lifts }) => ({ dayId, name, setsDone, setsPlanned, reps, upCount, lifts }));
  assert.deepEqual(plain(page.sessions), plain(s.sessions));
});
