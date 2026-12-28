/**
 * The strength page's DOM wiring, run against a tiny stand-in document
 * built from strength.html's ids (no browser here). Clock and timers are
 * Node's mock timers, so a whole demo and a real set run in milliseconds.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { KEY } from '../../src/strength/store.js';
import { html, byId, extra, startWell, storage } from './page-dom.js';

mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
const SKEY = 'domestique:strength:v2';
storage.set(SKEY, JSON.stringify({ ...JSON.parse(storage.get(SKEY) ?? '{}'), usual: { at: 0, weights: {} } })); // asked before (usual-ui.js)
await import('../../src/strength/main.js');
const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const cards = () => $('week').children.filter((e) => e.tagName === 'BUTTON');
const advance = (ms) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); };
const find = (root, label) => root.all().find((e) => e.tagName === 'BUTTON' && e.textContent.includes(label));

test('the first screen is today: what it is and Start, every lift, then the rows for the rest (strength.html order); the week and the settings open screens of their own', () => {
  const pos = (id) => { const i = html.indexOf(`id="${id}"`); assert.ok(i > 0, id); return i; };
  const order = ['today-title', 'done-by', 'today-gear', 'start', 'week-note', 'buddy-row', 'easy-row', 'gear-row', 'show-row', 'strip', 'plan', 'progress-row', 'week-row', 'settings-row', 'body-row', 'guess', 'mark', 'gear-later'].map(pos);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  const panel = (id) => html.slice(html.indexOf(`<section id="${id}"`), html.indexOf('</section><!-- /' + id + ' -->'));
  for (const id of ['days', 'phase', 'short', 'superset', 'count', 'listen', 'watch', 'usual-row', 'kit']) assert.match(panel('settings-panel'), new RegExp(`id="${id}"`), `${id} sits in Plan settings`);
  for (const id of ['week', 'week-line', 'week-rule', 'week-change']) assert.match(panel('week-panel'), new RegExp(`id="${id}"`), `${id} sits in This week`);
  assert.equal($('progress-row').hidden, true, 'no way to progress before there is any');
  assert.equal($('settings-panel').hidden, true, 'closed until tapped');
  assert.equal($('week-panel').hidden, true);
});

test('the program screen: Day A today, Start, all eight lifts, rules and weekly sets; settings one tap away', () => {
  assert.equal(globalThis.document.documentElement.dataset.ready, 'strength');
  assert.match(text('today-title'), /^Today, \w+day · Day A · about 49 min$/);
  assert.equal(text('today-meta'), 'Split squat, bench, row · 22 sets');
  assert.match(text('done-by'), /^About 49 min\. Start now, done by \d+:\d\d\.$/);
  assert.match(text('plan-how'), /^8 lifts, in pairs: do A, then B, then rest 75 s\. The weights are guesses/);
  assert.match(text('plan'), /1\. Superset \(alternate 1A and 1B\) · rest 25 s between, 75 s after each pair(Picture coming)?1A Split squat: 3 × 8-12 each side \(aim 10\) · 10 lb each hand1ASplit squat3 × 10each side/);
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
  assert.match(text('kit-line'), /Home kit: adjustable dumbbells to 52\.5 lb/);
  assert.equal($('days').childElementCount, 3);
  assert.equal($('days').children.find((b) => b.attrs['aria-checked'] === 'true').textContent.replace(/\d+ min/, '#'), '3 daysfull body#', 'each number says how, and how long');
  assert.equal(cards().length, 5, 'three days, the easy one and the bonus');
  assert.equal($('strip').hidden, true, 'no calendar on three days');
  assert.equal($('week-note').hidden, true);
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
  assert.match(cards()[1].textContent, /Day B.*Hip thrust.*min.*Do it today ›/);
  assert.ok(cards().every((c) => c.all().some((e) => /<img class="st-still"/.test(e.innerHTML ?? ''))), 'each with a picture');
  cards()[1].click();
  assert.deepEqual(['week-panel', 'pick'].map((id) => $(id).hidden), [true, false], 'back where Start is');
  assert.equal(text('start'), 'Start Day B');
  cards()[0].click();
  assert.equal(text('start'), 'Start Day A');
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

test('tapping a lift opens its technique sheet: five cards in order, then the steps in words; Close comes back', () => {
  const squat = $('plan').all().find((e) => e.dataset.lift === 'split-squat');
  squat.click();
  assert.equal($('tech').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.equal(text('tech-title'), 'Split squat');
  // the plan's first lift is the easier split squat (owner, Dec 19): its cards in order, rep cards play on tap
  const steps = $('tech-cards').all().filter((c) => c.dataset.card), cards = steps.map((c) => c.dataset.card);
  // the way in: one full-size card a step (split squat: pick up, then step forward), then the rep
  assert.deepEqual([cards[0], cards[cards.indexOf('start') - 1], cards.at(-1)], ['setup-1', 'setup', 'mistake']);
  assert.ok(['start', 'bottom', 'up'].every((c) => cards.includes(c)));
  // it has a loop from two sides (src/lift-loop.js): that shows the rep, so its steps are words under it, and nothing else on the page moves by itself
  const loops = $('tech-cards').all().filter((c) => c.tagName === 'LIFT-LOOP');
  assert.deepEqual(loops.map((l) => [l.attrs.lift, l.attrs.view, 'lead' in l.attrs]), [['split-squat', 'angles', true]]);
  assert.ok(['start', 'bottom', 'up'].every((k) => { const c = steps.find((x) => x.dataset.card === k); return c.tagName === 'DIV' && !/<svg/.test(c.innerHTML); }));
  assert.match(steps.find((c) => c.dataset.card === 'setup').innerHTML, /<img class="st-how" src="[^"]*lifter3d\/how\/(?:bare\/)?split-squat-start\.webp"/, 'the way in is the 3D lifter too');
  const said = steps.map((c) => c.innerHTML.replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).join('|');
  assert.match(said, /^ 1 Set up .*\| 2 Set up .*\| 3 Set up .*\| 4 Start .*\| 5 Bottom .*Back knee just above the floor.*\| 6 Up .*Up in 1 s: .*\| 7 Set them down .*\| ✕ Don&#39;t: chest folds forward Fix: /s, 'every step numbered in order, its words beside its picture');
  assert.match(text('tech-steps'), /^Each side: Right foot back/);
  let gone = 0; loops[0].remove = () => { gone += 1; };
  $('tech-close').click();
  assert.equal(gone, 1, 'the loop goes with the sheet: nothing goes round under a workout');
  assert.equal($('tech').hidden, true);
  assert.equal($('pick').hidden, false);
});

test('Your gear: a compact row near the top until opened once, a sheet of picture cards like the technique sheet, then a button under the plan', () => {
  assert.equal($('gear-row').hidden, false, 'a first-time lifter sees the row near the top');
  assert.equal(text('gear-row-title'), 'New to this gear? 30-second look ›');
  assert.equal(text('gear-row-sub'), 'dials, notches, pegs, clips, bands');
  assert.match(html, /<button id="gear-row"[^>]*><b id="gear-row-title">[^<]*<\/b><span id="gear-row-sub"><\/span><\/button>/, 'one slim row: title and its few words inside the button');
  assert.equal(text('gear-later'), 'Your gear: what the cards call each part');
  assert.equal($('gear').hidden, true);
  $('gear-row').click();
  assert.equal($('gear').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.deepEqual($('gear-cards').children.map((c) => c.dataset.gear), ['dumbbells', 'light-dumbbells', 'bench', 'leg-attachment', 'leg-positions', 'ez-bar', 'bands']);
  assert.ok($('gear-cards').children.every((c) => c.className === 'st-tech-card' && /<svg class="st-fig" viewBox="0 0 200 275"/.test(c.innerHTML)), 'the technique sheet\'s card and size');
  assert.equal($('gear-steps').childElementCount, 7);
  assert.match(text('gear-steps'), /Adjustable dumbbells Named: dial \(one on each end\), plates, cradle\. Dials: set both in the cradle/);
  assert.match(text('gear-meta'), /7 cards/);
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

test('every step of the how-to is the 3D lifter; the rep goes round on tap; with less motion nothing plays', async () => {
  const { openSheet, closeSheet } = await import('../../src/strength/technique-ui.js');
  openSheet('db-squat', { start: 'Start: 15 lb each hand' });
  const card = (id) => $('tech-cards').children.find((c) => c.dataset.card === id), shown = (id) => /lifter3d\/how\/(?:bare\/)?([\w-]+)\.webp/.exec(card(id).innerHTML)?.[1];
  assert.match(text('tech-meta'), /Down 2 s, up 1 s\. Tap ▶ to see it move/);
  assert.deepEqual(['setup-1', 'setup', 'start', 'bottom', 'finish', 'mistake'].map(shown), ['setup-1', 'start', 'start', 'bottom', 'setup-1', 'mistake'].map((x) => `db-squat-${x}`));
  assert.ok($('tech-cards').children.every((c) => !/<svg/.test(c.innerHTML)), 'no drawing beside him');
  for (const id of ['setup-1', 'setup', 'finish', 'mistake']) assert.equal(card(id).tagName, 'DIV', `${id} stays still`);
  assert.equal(card('bottom').attrs['aria-label'], 'Bottom: tap to play the rep');
  card('bottom').click();
  assert.equal(card('bottom').attrs['aria-pressed'], 'true', 'playing');
  assert.match(card('bottom').innerHTML, /<video src="[^"]*db-squat\.mp4#t=2"/, 'from the step that was tapped');
  card('start').click(); // another step takes over: the first is still again
  assert.equal(card('bottom').attrs['aria-pressed'], 'false');
  assert.doesNotMatch(card('bottom').innerHTML, /<video/);
  card('start').click();
  assert.equal(card('start').attrs['aria-pressed'], 'false', 'a second tap stops it');
  assert.match(card('setup-1').innerHTML, /Weight:<\/b> 15 lb each hand/, 'the first step keeps its weight line');
  assert.doesNotMatch(card('setup').innerHTML, /Weight:/, 'and the last only its own words');
  globalThis.matchMedia = (q) => ({ matches: q.includes('reduce') });
  try {
    openSheet('db-squat', {});
    assert.equal(card('start').tagName, 'DIV'); assert.equal(shown('bottom'), 'db-squat-bottom'); assert.doesNotMatch(text('tech-meta'), /▶/);
  } finally {
    delete globalThis.matchMedia;
  }
  closeSheet();
});

test('4 days a week: the week becomes Bench and rows, Thighs and calves, Incline and curls, Hips and core', () => {
  find($('days'), '4 days').click();
  assert.equal(cards().length, 6, 'the four, then the easy day and the bonus');
  assert.equal($('strip').childElementCount, 7, 'the week at a glance');
  assert.match(text('week'), /Bench and rows.*Thighs and calves.*Incline and curls.*Hips and core.*Any day.*Easy day.*Spare day.*Bonus/);
  assert.match(text('today-title'), /^Today, \w+ · Easy day/, 'nothing lifted yet and the plan starts Monday');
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
  assert.match(`${text('sure-title')} ${text('sure-sub')}`, /^End here\? 1 of 22 sets done\. The rest stays open (today|through tomorrow)\.$/); // by when it began (visits.js)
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
  assert.match(text('today-title'), /^Today, \w+day · Day A/);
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
  assert.match(text('today-title'), /^Today, \w+day · Done$/);
  assert.equal(text('today-did'), 'Day A, marked done.');
  assert.match(text('today-next'), /^Next: Day B after a day off, about \d+ min\.$/);
  assert.equal(text('done-by'), '');
  assert.equal($('show-row').hidden, true);
  assert.match(text('week'), /Thu ?done/);
  assert.equal($('easy-row').hidden, true, 'a lift done: no longer away');
});

test('Equipment: unticking the bench swaps bench lifts; unticking leg curl swaps it, ticking brings it back', () => {
  find($('week'), 'Day A').click();
  const box = (label) => $('kit-boxes').children.find((l) => l.textContent.includes(label)).children[0];
  const bench = box('Adjustable bench');
  bench.checked = false;
  bench.change();
  assert.match(text('plan'), /2A Dumbbell floor press.*instead of Dumbbell bench press \(not in your kit\)/);
  assert.doesNotMatch(text('plan'), /2A Dumbbell bench press/);
  box('Adjustable bench').checked = true;
  box('Adjustable bench').change();
  find($('week'), 'Day B').click();
  assert.match(text('plan'), /Lying leg curl/, 'the home kit has the leg curl (owner, Dec 19)');
  const curl = box('leg curl');
  curl.checked = false;
  curl.change();
  assert.match(text('plan'), /leg curl instead if your leg attachment has it/);
  box('leg curl').checked = true;
  box('leg curl').change();
  assert.match(text('plan'), /Lying leg curl/);
});
