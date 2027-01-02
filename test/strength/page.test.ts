/**
 * The strength page's DOM wiring, run against a tiny stand-in document
 * built from strength.html's ids (no browser here). Clock and timers are
 * Node's mock timers, so a whole demo and a real set run in milliseconds.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { KEY } from '../../src/strength/store.ts';
import { html, byId, extra, startWell, storage } from './page-dom.ts';

mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
const SKEY = 'domestique:strength:v2';
storage.set(SKEY, JSON.stringify({ ...JSON.parse(storage.get(SKEY) ?? '{}'), usual: { at: 0, weights: {} } })); // asked before (usual-ui.ts)
await import('../../src/strength/main.ts');
const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const cards = () => $('week').children.filter((e) => e.tagName === 'BUTTON');
const advance = (ms) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); };
const find = (root, label) => root.all().find((e) => e.tagName === 'BUTTON' && e.textContent.includes(label));

test('the first screen is today: what it is and Start, every lift, then the rows for the rest (strength.html order); the week and the settings open screens of their own', () => {
  const pos = (id) => { const i = html.indexOf(`id="${id}"`); assert.ok(i > 0, id); return i; };
  const order = ['today-title', 'done-by', 'today-gear', 'start', 'week-note', 'buddy-row', 'easy-row', 'gear-row', 'show-row', 'strip', 'plan', 'progress-row', 'week-row', 'gear-later', 'settings-row', 'body-row', 'guess', 'mark'].map(pos);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  const panel = (id) => html.slice(html.indexOf(`<section id="${id}"`), html.indexOf('</section><!-- /' + id + ' -->'));
  for (const id of ['days', 'phase', 'short', 'superset', 'count', 'listen', 'watch', 'usual-row', 'gear-set']) assert.match(panel('settings-panel'), new RegExp(`id="${id}"`), `${id} sits in Plan settings`);
  for (const id of ['week', 'week-line', 'week-rule', 'week-change']) assert.match(panel('week-panel'), new RegExp(`id="${id}"`), `${id} sits in This week`);
  assert.equal($('progress-row').hidden, true, 'no way to progress before there is any');
  assert.equal($('settings-panel').hidden, true, 'closed until tapped');
  assert.equal($('week-panel').hidden, true);
});

test('the program screen: Day A today, Start, all eight lifts, rules and weekly sets; settings one tap away', () => {
  assert.equal(globalThis.document.documentElement.dataset.ready, 'strength');
  assert.match(text('today-title'), /^(Today, \w+day|Tonight) · Day A · about 49 min$/);
  assert.equal(text('today-meta'), 'Split squat, bench, row · 22 sets');
  assert.match(text('done-by'), /^About 49 min\. Start now, done by \d+:\d\d\.$/);
  assert.match(text('plan-how'), /^8 lifts, in pairs: do A, then B, then rest 75 s\. The weights are guesses/);
  assert.match(text('plan'), /1\. Superset \(alternate 1A and 1B\) · rest 25 s between, 75 s after each pair(Picture coming)?1A Split squat: 3 × 8-12 each side \(aim 10\) · 10 lb each hand1ASplit squat−10lb each(?:[\d.]+ lb)+\+3 × 10each side/);
  assert.equal(text('start'), 'Start Day A');
  assert.match(text('guess'), /^How heavy: weights are starting guesses\. After set 1/);
  assert.match(text('effort'), /^How hard: stop each set while you could still do 2 to 3 more good reps/);
  assert.equal($('plan').childElementCount, 4, 'four pairs');
  assert.equal($('plan').all().filter((e) => e.dataset?.lift).length, 8);
  assert.match(text('plan'), /1B One-arm dumbbell row: /);
  assert.equal($('show').hidden, true, 'the look round is by Start until the first workout');
  assert.doesNotMatch(text('plan'), /guess/, 'no per-line guess notes');
  assert.match(text('week-sub'), /Day A today/);
  assert.match(text('settings-sub'), /3 days · Build · supersets/);
  assert.match(text('kit-line'), /Adjustable dumbbells 5 to 52\.5 lb/);
  assert.equal($('days').childElementCount, 3);
  assert.equal($('days').children.find((b) => b.attrs['aria-checked'] === 'true').textContent.replace(/\d+ min/, '#'), '3 daysfull body#', 'each number says how, and how long');
  assert.equal(cards().length, 5, 'three days, the easy one and the bonus');
  assert.equal($('strip').hidden, true, 'no calendar on three days');
  assert.equal(text('note-title'), 'Starter weights, not yours yet', 'signed out, and every weight is a guess: it says so, with the way to his own');
  assert.equal($('superset').checked, true);
  assert.equal($('rules').childElementCount, 4);
  assert.match(text('weekly'), /quads 14/);
});

test('This week and Plan settings open alone on the page; Close comes back, and a day picked is behind Start', () => {
  $('settings-row').click();
  assert.deepEqual(['settings-panel', 'pick'].map((id) => $(id).hidden), [false, true]);
  assert.match(text('settings-next'), /^Day A, today, about 49 min, 22 sets$/);
  $('settings-close').click();
  assert.deepEqual(['settings-panel', 'pick'].map((id) => $(id).hidden), [true, false]);
  $('week-row').click();
  assert.deepEqual(['week-panel', 'pick'].map((id) => $(id).hidden), [false, true]);
  assert.match(text('week-line'), /^0 of 3 done\. Next: Day A\.$/);
  assert.match(cards()[1].textContent, /Day B.*Hip thrust.*min.*See it ›/);
  assert.ok(cards().every((c) => c.all().some((e) => /<img class="st-still"/.test(e.innerHTML ?? ''))), 'each with a picture');
  cards()[1].click();
  assert.deepEqual(['week-panel', 'pick'].map((id) => $(id).hidden), [true, false], 'back where Start is');
  assert.match(text('today-title'), /^Not today's workout · Day B/);
  assert.deepEqual([$('look-back').hidden, text('look-back'), text('start')], [false, "Back to today's Day A", 'Do it today instead'], 'it can be done, and the big way on is today\'s');
  assert.match(text('settings-next'), /^Day A, today, about \d+ min, 22 sets$/);
  $('look-back').click();
  assert.deepEqual([$('look-back').hidden, text('start')], [true, 'Start Day A']);
  cards()[1].click(); $('day-more').click(); $('day-more').click();
  assert.equal(text('start'), 'Start Day A', '"Back to today" is today');
});

test('"What does this change?" The next workout on top of Plan settings follows every choice', () => {
  $('settings-row').click();
  $('short').checked = true;
  $('short').change();
  assert.match(text('settings-next'), /about 2\d min|about 3\d min/);
  $('short').checked = false;
  $('short').change();
  find($('days'), '2 days').click();
  assert.match(text('settings-next'), /^Day A, today, about \d+ min, 2\d sets$/);
  find($('days'), '3 days').click();
  $('usual-row').click();
  assert.deepEqual(['usual', 'settings-panel', 'pick'].map((id) => $(id).hidden), [false, true, true]);
  $('usual-close').click();
  assert.deepEqual(['usual', 'settings-panel', 'pick'].map((id) => $(id).hidden), [true, false, true], 'back to the settings it was opened from');
  $('settings-close').click();
});

test('the short-day switch and the plan show the same minutes', () => {
  const min = (t) => t.match(/about (\d+) min/)[1];
  const promised = min(text('short-line'));
  $('short').checked = true;
  $('short').change();
  assert.equal(min(text('today-title')), promised);
  assert.equal(min(text('short-line')), promised);
  $('short').checked = false;
  $('short').change();
});

test('tapping a lift, on the pictures or on the laptop\'s list: he has the screen, no other page, and one step back is the first screen (what he teaches there: test/acceptance/lift-front.test.ts)', async () => {
  const { leave } = await import('../../src/strength/places.ts');
  $('plan').all().find((e) => e.dataset.lift === 'split-squat').click(); assert.deepEqual([$('tech').hidden, $('pick').hidden, $('pick').dataset.one], [true, false, 'split-squat']);
  leave(); assert.equal($('pick').dataset.one, '');
  const rows = $('day-lifts').all().filter((e) => e.className === 'st-day-go'); assert.equal(rows.length, $('day-lifts').children.length, 'every lift of the list opens');
  assert.match(rows[0].attrs['aria-label'], /: see how it is done$/); rows[0].click(); assert.equal($('pick').dataset.one, 'split-squat'); leave();
});

test('a link to a lift\'s how-to: right beside wrong going round, and the mistake is said; Close comes back and nothing goes on moving', async () => {
  const { go } = await import('../../src/strength/places.ts'); go('#how-split-squat');
  assert.equal($('tech').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.equal(text('tech-title'), 'Split squat');
  const loops = () => $('tech-cards').all().filter((c) => c.tagName === 'LIFT-LOOP');
  assert.deepEqual(loops().map((l) => [l.attrs.lift, l.attrs.view, 'lead' in l.attrs]), [['split-squat', 'pair', true]]);
  assert.match($('tech-cards').children[0].attrs['aria-label'], /The mistake: Chest folding over/);
  $('tech-close').click();
  assert.equal(loops().length, 0, 'the loop goes with the page: nothing goes round under a workout');
  assert.equal($('tech').hidden, true);
  assert.equal($('pick').hidden, false);
});

test('Your gear: a compact row near the top until opened once, a sheet of picture cards like the technique sheet, then a row beside the week', () => {
  assert.equal($('gear-row').hidden, false, 'a first-time lifter sees the row near the top');
  assert.equal(text('gear-row-title'), 'New to this gear? 30-second look ›');
  assert.equal(text('gear-row-sub'), 'dials, notches, pegs, clips, bands');
  assert.match(html, /<button id="gear-row"[^>]*><b id="gear-row-title">[^<]*<\/b><span id="gear-row-sub"><\/span><\/button>/, 'one slim row: title and its few words inside the button');
  assert.equal(text('gear-sub'), 'Something missing or new?');
  assert.equal($('gear').hidden, true);
  $('gear-row').click();
  assert.equal($('gear').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.deepEqual($('gear-cards').children.map((c) => c.dataset.gear), ['dumbbells', 'light-dumbbells', 'bench', 'leg-attachment', 'leg-positions', 'ez-bar', 'bands']);
  assert.ok($('gear-cards').children.every((c) => c.className === 'st-tech-card' && /<svg class="st-fig" viewBox="0 0 200 275"/.test(c.innerHTML)), 'the technique sheet\'s card and size');
  assert.equal($('gear-steps').childElementCount, 7);
  assert.match(text('gear-steps'), /Adjustable dumbbells Named: dial \(one on each end\), plates, cradle\. Dials: set both in the cradle/);
  assert.match(text('gear-meta'), /What each part is called/);
  assert.equal(JSON.parse(storage.get(KEY)).gearSeen, true, 'seen once is remembered on this phone');
  $('gear-close').click();
  assert.equal($('gear').hidden, true);
  assert.equal($('pick').hidden, false);
  assert.equal($('gear-row').hidden, true, 'after one look the top row steps aside');
  $('gear-later').click();
  assert.equal($('gear').hidden, false, 'still one tap away from under the plan');
  $('gear-done').click();
  assert.equal($('pick').hidden, false);
});

test('with less motion the tips move by hand as they do for everyone, and nothing is asked of the clip', async () => {
  const { openSheet, closeSheet } = await import('../../src/strength/technique-ui.ts');
  globalThis.matchMedia = (q) => ({ matches: q.includes('reduce') });
  try { openSheet('db-squat'); const all = () => $('tech-cards').all(); all().find((e) => e.tagName === 'BUTTON' && e.dataset.kind === 'rep').click(); assert.equal(all().filter((e) => e.dataset.on).length, 2); assert.equal(all().find((e) => e.dataset.side === 'here').textContent, 'Thighs level with the floor'); assert.equal(all().find((e) => e.tagName === 'LIFT-LOOP').waitAt, undefined); } finally { delete globalThis.matchMedia; }
  closeSheet();
});

test('4 days a week: the week becomes Bench and rows, Thighs and calves, Incline and curls, Hips and core', () => {
  find($('days'), '4 days').click();
  assert.equal(cards().length, 6, 'the four, then the easy day and the bonus');
  assert.equal($('strip').childElementCount, 7, 'the week at a glance');
  assert.match(text('week'), /Bench and rows.*Thighs and calves.*Incline and curls.*Hips and core.*Any day.*Easy day.*Spare day.*Bonus/);
  assert.match(text('today-title'), /^(Today, \w+|Tonight) · Easy day/, 'nothing lifted yet and the plan starts Monday');
  find($('week'), 'Bench and rows').click();
  assert.match(text('today-title') + text('today-next'), /Bench and rows/);
  find($('days'), '3 days').click();
});

test('the 25-minute switch keeps the main lifts and says what it skipped', () => {
  $('short').checked = true;
  $('short').change();
  assert.equal($('plan').childElementCount, 2);
  assert.match(text('dropped'), /^Shorter workouts are on, so these are left out: Leg extension/);
  $('short').checked = false;
  $('short').change();
  assert.equal($('plan').childElementCount, 4);
});

test('Show me runs to a summary with no input, and saves nothing', () => {
  $('show').click();
  assert.equal($('pick').hidden, true);
  assert.equal($('demo-tag').hidden, false);
  advance(8000);
  assert.equal(text('exercise'), 'Goblet squat');
  assert.equal($('done').hidden, false);
  advance(2750);
  assert.equal($('rest').hidden, false);
  assert.match(text('next'), /New lift: Row, set 1 of 2: 12 reps each side × 30 lb dumbbell/);
  advance(50000);
  assert.equal($('summary').hidden, false, 'summary shown');
  assert.match(text('sum-up'), /1 of 2 lifts go up next time/);
  assert.match(text('sum-lifts'), /Up next time: 35 lb dumbbell → 40 lb dumbbell/);
  assert.match(text('sum-saved'), /not saved/);
  assert.equal(JSON.parse(storage.get(KEY)).sessions.length, 0);
  $('again').click();
  assert.equal($('pick').hidden, false);
});

test('a real workout: Done starts the rest, one tap logs reps in reserve, weight − moves to the real setting below', () => {
  startWell(mock);
  advance(2750);
  assert.equal(text('exercise'), 'Split squat');
  assert.match(text('label'), /^Warm-up 1 of 2 · start in \d+$/);
  assert.equal($('demo-fig').hidden, false, 'the set screen shows the lift moving above Done');
  assert.match($('demo-fig').innerHTML, /<svg /);
  $('done').click(); // warm-up 1
  $('skip').click(); // a double tap lands on the next screen: ignored
  assert.equal(text('exercise'), '', 'still resting');
  advance(750);
  assert.equal($('stage').hidden, false, 'the lift he rests for, moving');
  assert.equal($('ask').hidden, true, 'no check-in after a warm-up');
  assert.equal(text('next'), 'Same lift: Split squat, Warm-up 2 of 2: 5 reps each side × 7.5 lb each handPut both back in their cradles. Dial both dumbbells to 7.5 lb.');
  $('skip').click();
  advance(750);
  $('done').click(); // warm-up 2
  $('leave').click(); // it sits where Done was, so the second tap of a double tap doesn't count
  assert.equal(text('exercise'), '', 'still resting');
  advance(750);
  $('leave').click();
  assert.match(text('label'), /^Warm-up 2 of 2/, 'a Done by mistake is one tap to take back');
  advance(750);
  $('done').click();
  advance(750);
  $('skip').click();
  assert.match(text('label'), /^Set 1 of 3 · start in \d+$/);
  assert.equal(text('target'), '0 / 10 reps first side × 10 lb each hand', 'the reps, none yet: the seconds have a place of their own');
  assert.match(text('count-in'), /^\D* first, starts in\d+$/);
  assert.match(text('note'), /^Starting guess\. After this set you can go lighter or heavier\.$/);
  assert.equal(text('rir'), 'Stop while you could still do 2 to 3 more good reps');
  assert.deepEqual($('tank').children.filter((c) => c.dataset.aim === 'true').map((c) => c.textContent), ['2', '3'], 'the same words as marks');
  advance(750);
  $('done').click();
  assert.equal($('rest').hidden, false);
  assert.equal(text('clock'), '0:25');
  assert.equal($('ask').hidden, false, 'the weight is a guess: its first set is asked about');
  assert.match(text('logged'), /Logged Split squat: 10 reps × 10 lb each hand/);
  extra.find((e) => e.dataset.adj === 'reps' && e.dataset.by === '1').click();
  extra.find((e) => e.dataset.adj === 'weight' && e.dataset.by === '-1').click();
  assert.match(text('logged'), /11 reps × 8 lb each hand/);
  assert.deepEqual([text('log-reps'), text('log-weight'), text('log-unit')], ['11', '8', 'lb'], 'the numbers between the buttons follow');
  assert.equal($('rir-row').children.some((b) => b.dataset.aim), false, 'the aim is not marked where it asks: it would lead the answer');
  find($('rir-row'), '2').click();
  assert.equal($('ask').hidden, true);
  assert.equal($('load-pick').hidden, false, 'logged: the next weight down and up, with the reps to shoot for');
  advance(48250); // 20 to land, then the new lift's lesson, and the rest waits for it
  assert.equal(text('exercise'), 'One-arm dumbbell row');
});

test('Finish saves the session by day and moves the logged lift on; after 1 set of 22 the day is still to do', () => {
  $('finish').click();
  assert.equal($('summary').hidden, true, 'one tap only asks');
  assert.equal($('sure').hidden, false);
  assert.match(`${text('sure-title')} ${text('sure-sub')}`, /^End here\? 1 of 22 sets done\. The rest stays open (today|through tomorrow)\.$/); // by when it began (visits.ts)
  assert.match(text('sure-go'), /^End workout\s*Your set is kept$/, 'the button says what becomes of the set');
  $('sure-stay').click();
  assert.deepEqual([$('sure').hidden, $('live').hidden], [true, false], 'Keep going: nothing happened');
  $('finish').click(); $('sure-go').click();
  assert.equal($('sure').hidden, true);
  assert.equal($('summary').hidden, false);
  const saved = JSON.parse(storage.get(KEY));
  assert.equal(saved.sessions.length, 1);
  assert.equal(saved.sessions[0].dayId, 'f3a');
  assert.deepEqual(saved.lifts['split-squat'], { weight: 8, reps: 12, tempo: false, guess: false, last: 'hold' });
  assert.match(text('sum-saved'), /Saved on this device/);
  $('again').click();
  assert.match(text('today-title'), /^(Today, \w+day|Tonight) · Day A/);
  assert.match(text('today-did'), /^Done today: \d+ sets? of Day A, ended early\.$/, 'what was lifted is said, though the day is still due');
  assert.doesNotMatch(text('week'), /\bdone/);
  assert.equal($('easy-row').hidden, false, 'and the easy day is still offered');
  assert.equal($('guide').open, false, 'the rules fold away after the first workout');
});

test('mark done without the coach moves on to the next day and saves no lift numbers', () => {
  const before = JSON.stringify(JSON.parse(storage.get(KEY)).lifts);
  $('mark').click();
  const saved = JSON.parse(storage.get(KEY));
  assert.equal(saved.sessions[0].dayId, 'f3a');
  assert.equal(saved.sessions[0].coached, false);
  assert.equal(JSON.stringify(saved.lifts), before);
  assert.match(text('today-title'), /^(Today, \w+day|Tonight) · Done$/);
  assert.equal(text('today-did'), 'Day A, marked done.');
  assert.match(text('today-next'), /^Next: Day B after a day off, about \d+ min\.$/);
  assert.equal(text('done-by'), '');
  assert.equal($('show-row').hidden, true);
  const day = new Date(Date.now() - 3 * 3600000).toLocaleDateString('en-US', { weekday: 'short' }); // run at 1 AM, it is still yesterday's workout
  assert.match(text('week'), new RegExp(`${day} ?done`));
  assert.equal($('easy-row').hidden, true, 'a lift done: no longer away');
});

test('Your gear: unticked, a piece moves nothing until they say for how long; then the lifts swap, and Undo brings them back', () => {
  find($('week'), 'Day A').click();
  $('gear-later').click();
  const piece = (id) => $('gear-list').children.find((li) => li.dataset.piece === id);
  const press = (host, words) => { const b = find(host, words); assert.ok(b, `no "${words}"`); b.click(); };
  const box = piece('bench').children[0].children[0];
  box.checked = false;
  box.change();
  assert.match(text('gear-foot'), /No bench/);
  assert.match(text('plan'), /2A Dumbbell bench press/, 'nothing has changed yet');
  press($('gear-foot'), 'Until I change it');
  assert.match(text('gear-foot'), /Needs the bench.*Bench press.*Floor press/s);
  press($('gear-foot'), 'Do it, until I change it');
  assert.match(text('plan'), /2A Dumbbell floor press.*instead of Dumbbell bench press \(not in your gear\)/);
  assert.match(text('gear-now'), /Saved: No bench/);
  $('gear-close').click();
  $('gear-later').click();
  assert.match(text('gear-now'), /Last change: no bench/, 'closed and opened again, the way back is still there');
  press($('gear-now'), 'Undo');
  assert.match(text('plan'), /2A Dumbbell bench press/);
  $('gear-close').click();
});
