/** Every lifting screen has its place in the address: Back, a refresh, a bookmark, a link and another tab, on the page itself (ADR 0107). */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.js';
import { back, depth, everySeen, forward, later, line, open, refresh, seen, type_ } from './address-bar.js';
import { PLACES, placeFor, placeOf } from '../../src/strength/places.js';
import { KEY } from '../../src/strength/store.js';
import { K } from '../../src/saved-keys.js';

globalThis.fetch = async () => ({ ok: false });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.UTC(2026, 11, 28, 15) });
const $ = (id) => byId[id];
const saved = () => JSON.parse(storage.get(KEY)).sessions;
const lift = () => JSON.parse(storage.get(K.liftOpen) ?? 'null');
const pass = (sec) => { for (let t = 0; t < sec * 2; t += 1) mock.timers.tick(500); };
/** A phone that has lifted once, taps only. */
const phone = () => { storage.clear(); storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] })); };
/** One set done, and its rest begun. */
const oneSet = () => { startWell(mock); pass(5); $('done').click(); pass(3); };
/** Two to warm up and one that counts. */
const threeSets = () => { oneSet(); for (let i = 0; i < 2; i += 1) { $('skip').click(); pass(60); $('done').click(); pass(3); } };
const clock = () => { const [m, s] = /(\d+):(\d\d)/.exec($('clock').textContent).slice(1); return m * 60 + Number(s); };

test('what an address names: each screen, a lift, and the first screen for anything else', () => {
  for (const p of PLACES) assert.deepEqual(placeOf(`#${p}`), { name: p, lift: null });
  assert.deepEqual(placeOf('#how-goblet-squat'), { name: 'how', lift: 'goblet-squat' });
  for (const h of ['', '#', '#nonsense', '#how-', '#how-flying', '#how-constructor', '#constructor', '#workout/3', '#WEEK', '#%', undefined]) assert.equal(placeOf(h).name, 'start', String(h));
});

test('what is shown for it: a workout under way is only ever left for the first screen, and nothing is shown that is not there', () => {
  const at = (run, done = false) => Object.fromEntries(['start', 'plan', 'how', 'workout', 'demo', 'done', 'week'].map((n) => [n, placeFor(n, { run, done })]));
  assert.deepEqual(at(null), { start: 'start', plan: 'plan', how: 'how', workout: 'start', demo: 'demo', done: 'start', week: 'week' });
  assert.deepEqual(at('on', true), { start: 'start', plan: 'plan', how: 'how', workout: 'workout', demo: 'workout', done: 'workout', week: 'workout' });
  assert.deepEqual(at('ready'), { start: 'start', plan: 'plan', how: 'how', workout: 'workout', demo: 'demo', done: 'start', week: 'week' });
  assert.deepEqual([at('demo').demo, at('demo').workout, at(null, true).done], ['demo', 'start', 'done']);
});

test('Q: I press Back in a rest. Is my set still there, and can I get back in?', async () => {
  phone();
  await open(mock);
  oneSet();
  assert.deepEqual([location.hash, seen(), depth()], ['#workout', ['live'], 1]);
  const log = JSON.stringify(lift().session.log);
  const left = clock();
  back();
  assert.deepEqual([location.hash, seen()], ['', ['pick']]);
  assert.match($('open-title').textContent, /is still on$/);
  assert.match($('open-sub').textContent, /^\d+ of \d+ sets done\. Rest, \d:\d\d left\.$/);
  assert.equal($('open-drop').hidden, true);
  pass(10);
  assert.equal(JSON.stringify(lift().session.log), log, 'nothing undone, nothing added');
  $('open-go').click();
  assert.deepEqual([location.hash, seen()], ['#workout', ['live']]);
  assert.ok(Math.abs(left - 10 - clock()) <= 1, `the rest ran on: ${left}, then ${clock()}`);
  back();
  forward();
  assert.deepEqual([location.hash, seen()], ['#workout', ['live']], 'Forward goes back in too');
  pass(1);
  $('leave').click(); await later(mock);
  assert.deepEqual([location.hash, seen(), lift().session.log.length], ['#workout', ['live'], JSON.parse(log).length - 1], 'the arrow on the screen takes back the last thing I did');
  pass(1);
  $('finish').click();
  $('sure-out').click(); await later(mock);
  assert.deepEqual([location.hash, seen()], ['', ['pick']], 'and End workout has a way out that ends nothing');
});

test('Q: And in the middle of a set, for two minutes?', async () => {
  phone();
  await open(mock);
  oneSet();
  $('skip').click(); pass(4);
  assert.equal($('live').dataset.screen, 'set');
  const log = JSON.stringify(lift().session.log);
  back();
  pass(120);
  assert.match($('open-sub').textContent, /Your set waits for you\.$/);
  assert.equal($('still').hidden, true, 'nothing covers the first screen');
  forward();
  assert.deepEqual([$('live').dataset.screen, seen()], ['set', ['live']]);
  assert.equal(JSON.stringify(lift().session.log), log);
  $('done').click();
  assert.equal(lift().session.log.length, JSON.parse(log).length, 'a tap on the way in is not Set done');
});

test('Q: Can I end up with two workouts?', async () => {
  phone();
  await open(mock);
  threeSets();
  const { startedAt } = lift().session;
  back();
  $('start').click(); $('bonus-row').click(); $('start').click(); // hidden, but pressed all the same
  await later(mock);
  assert.deepEqual([location.hash, seen(), lift().session.startedAt], ['#workout', ['live'], startedAt]);
  back();
  for (const h of ['#week', '#body', '#demo', '#done', '#progress']) { type_(h); assert.deepEqual([location.hash, seen()], ['#workout', ['live']], h); }
  back();
  $('open-done').click();
  assert.equal($('sure').hidden, false, 'ending asks first');
  $('sure-go').click();
  assert.deepEqual([location.hash, seen(), saved().length], ['#done', ['summary'], 2]);
});

test('Q: Done lifting, back on the first screen: is "done by" about the workout it shows now?', async () => {
  phone();
  await open(mock);
  $('easy-row').click();
  oneSet();
  $('finish').click(); $('sure-go').click();
  assert.equal(location.hash, '#done');
  $('again').click(); await later(mock);
  assert.deepEqual(seen(), ['pick']);
  const says = $('done-by').textContent;
  await refresh(mock);
  assert.equal(says, $('done-by').textContent, 'as a fresh look at the page has it');
});

test('Q: I refresh in a rest, in a set, and on the summary. Am I where I was?', async () => {
  phone();
  await open(mock);
  threeSets();
  const left = clock();
  await refresh(mock);
  assert.deepEqual([location.hash, seen(), $('live').dataset.screen], ['#workout', ['live'], 'rest']);
  assert.ok(Math.abs(left - clock()) <= 2, `the clock went from ${left} to ${clock()}`);
  assert.equal(lift().session.log.length, 3);
  pass(1); $('skip').click(); pass(4);
  await refresh(mock);
  pass(1);
  assert.deepEqual([seen(), $('live').dataset.screen, lift().session.log.length], [['live'], 'set', 3]);
  assert.match($('live').dataset.count, /^(watch|lead)$/, 'its count starts over, with time to get in');
  back();
  assert.deepEqual([location.hash, seen()], ['', ['pick']], 'Back still leads to the first screen');
  forward(); pass(1);
  $('finish').click(); $('sure-go').click();
  const said = [$('sum-title').textContent, $('sum-facts').textContent, $('sum-lifts').textContent];
  assert.equal(saved().length, 2);
  await refresh(mock);
  assert.deepEqual([location.hash, seen()], ['#done', ['summary']]);
  assert.deepEqual([$('sum-title').textContent, $('sum-facts').textContent, $('sum-lifts').textContent], said);
  assert.equal(saved().length, 2, 'and it is not saved twice');
  back();
  assert.deepEqual([location.hash, seen(), $('open-lift').hidden], ['', ['pick'], true], 'Back from the summary is the first screen');
});

test('Q: I left the workout for the first screen and refresh there. Does it pull me back in?', async () => {
  phone();
  await open(mock);
  oneSet();
  back();
  await refresh(mock);
  assert.deepEqual([location.hash, seen()], ['', ['pick']]);
  assert.match($('open-title').textContent, /is still open$/);
  $('open-go').click();
  assert.deepEqual([location.hash, seen(), lift().session.log.length], ['#workout', ['live'], 1]);
});

test('Q: I press Start, then Back before the first set. Is anything left behind?', async () => {
  phone();
  await open(mock);
  $('start').click();
  assert.equal(location.hash, '#workout');
  await refresh(mock);
  assert.deepEqual([location.hash, seen()], ['#workout', ['live']], 'a refresh there stays there');
  back();
  assert.deepEqual([location.hash, seen(), $('open-lift').hidden, lift(), saved().length], ['', ['pick'], true, null, 1]);
  forward();
  assert.deepEqual([location.hash, seen()], ['', ['pick']], 'Forward starts nothing');
  pass(10);
  assert.deepEqual(seen(), ['pick']);
  $('start').click();
  assert.deepEqual(seen(), ['live']);
});

test('Q: Each other screen: does its address open it, does Back close it, does a refresh keep it?', async () => {
  phone();
  const doors = { '#week': ['week-row', 'week-panel', 'week-close'], '#settings': ['settings-row', 'settings-panel', 'settings-close'], '#body': ['body-row', 'body', 'body-close'], '#gear': ['gear-later', 'gear', 'gear-done'], '#progress': ['progress-row', 'progress-sheet', 'progress-close'] };
  for (const [hash, [door, id, close]] of Object.entries(doors)) {
    await open(mock);
    $(door).click();
    assert.deepEqual([location.hash, seen()], [hash, [id]], hash);
    back();
    assert.deepEqual([location.hash, seen()], ['', ['pick']], `${hash}, Back`);
    forward();
    assert.deepEqual(seen(), [id], `${hash}, Forward`);
    await refresh(mock);
    assert.deepEqual([location.hash, seen()], [hash, [id]], `${hash}, refreshed`);
    $(close).click(); await later(mock);
    assert.deepEqual([location.hash, seen(), depth()], ['', ['pick'], 0], `${hash}, closed after a refresh: one step, not two`);
    await open(mock, hash); // a link somebody was sent
    assert.deepEqual([location.hash, seen()], [hash, [id]], `${hash}, as a link`);
    $(close).click(); await later(mock);
    assert.deepEqual([location.hash, seen()], ['', ['pick']], `${hash}, closed after a link`);
  }
});

test('one over another: usual weights over settings, measuring over progress, a lift from the day, the laptop’s own rows', async () => {
  phone();
  await open(mock);
  $('day-more').click();
  assert.deepEqual([location.hash, $('pick').dataset.more, $('day-more').textContent], ['#plan', 'true', 'Back to today']);
  $('settings-row').click(); $('usual-row').click();
  assert.deepEqual([location.hash, seen()], ['#usual', ['usual']]);
  $('usual-close').click(); await later(mock);
  assert.deepEqual([location.hash, seen()], ['#settings', ['settings-panel']]);
  back();
  assert.deepEqual([location.hash, seen(), $('pick').dataset.more], ['#plan', ['pick'], 'true']);
  back();
  assert.deepEqual([location.hash, seen(), $('pick').dataset.more], ['', ['pick'], 'false']);
  $('progress-row').click(); $('tape-open').click();
  assert.deepEqual([location.hash, $('tape-form').hidden], ['#measure', false]);
  $('progress-close').click(); await later(mock);
  assert.deepEqual([location.hash, seen(), $('tape-form').hidden], ['#progress', ['progress-sheet'], true]);
  back();
  $('plan').all().find((e) => e.dataset.lift).click();
  assert.match(location.hash, /^#lift-[a-z-]+$/); const one = $('pick').dataset.one;
  assert.deepEqual([seen(), location.hash], [['pick'], `#lift-${one}`]);
  await refresh(mock);
  assert.deepEqual([seen(), $('pick').dataset.one], [['pick'], one]);
  back(); assert.equal($('pick').dataset.one, '');
  $('day-more').click(); $('plan').all().find((e) => e.dataset.lift).click(); assert.deepEqual([$('pick').dataset.more, $('pick').dataset.one], ['false', one], 'from Plan and settings too'); back(); assert.equal(location.hash, '#plan'); back();
  assert.deepEqual([location.hash, seen()], ['', ['pick']]);
});

test('how a lift is done, in a workout: shown on the workout’s own screen; left for the first screen, a lift there is large and teaches, and the workout is still there', async () => {
  phone();
  await open(mock);
  oneSet();
  $('how').click(); pass(1);
  assert.deepEqual([location.hash, seen()], ['#workout', ['live']]); // the walk-through is the page (ADR 0107)
  await refresh(mock);
  assert.deepEqual([location.hash, seen(), lift().session.log.length], ['#workout', ['live'], 1], 'a refresh there is back in the workout');
  back();
  assert.deepEqual([location.hash, seen()], ['', ['pick']]);
  $('plan').all().find((e) => e.dataset.lift).click(); // left for the first screen, a lift is large there
  assert.match(location.hash, /^#lift-/);
  assert.deepEqual([seen(), Boolean($('pick').dataset.one)], [['pick'], true]);
  $('start').click(); assert.deepEqual([location.hash, seen(), lift().session.log.length], ['#workout', ['live'], 1], 'Start goes on with the workout, nothing lost');
  back(); back();
  assert.deepEqual([location.hash, seen()], ['', ['pick']]);
});

test('asked at Start what they usually lift: Back from the workout doesn’t ask it again', async () => {
  storage.clear(); storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true }));
  await open(mock);
  $('start').click();
  assert.deepEqual([location.hash, seen()], ['#usual', ['usual']]);
  back();
  assert.deepEqual([seen(), lift()], [['pick'], null]);
  $('start').click(); $('usual-light').click();
  assert.deepEqual([location.hash, seen(), depth()], ['#workout', ['live'], 1]);
  back();
  assert.deepEqual([location.hash, seen()], ['', ['pick']]);
});

test('the made-up workout has its address, and leaves nothing behind', async () => {
  phone();
  const was = storage.get(KEY);
  await open(mock, '#demo');
  assert.deepEqual([location.hash, seen(), $('demo-tag').hidden], ['#demo', ['live'], false]);
  pass(20);
  $('leave').click(); await later(mock);
  assert.deepEqual([location.hash, seen(), $('open-lift').hidden], ['', ['pick'], true]);
  $('show').click(); pass(5);
  back(); pass(5);
  assert.deepEqual([location.hash, seen(), lift(), saved()], ['', ['pick'], null, JSON.parse(was).sessions]);
});

test('an address made up, out of date, or somebody else’s lands on a screen with something on it, their own', async () => {
  for (const h of ['#nonsense', '#workout', '#done', '#usual-light', '#how-nothing']) {
    phone();
    await open(mock, h);
    assert.deepEqual([location.hash, seen(), $('open-lift').hidden, lift()], ['', ['pick'], true, null], h);
  }
  $('week-row').click();
  type_('#nonsense');
  assert.deepEqual([location.hash, seen()], ['', ['pick']], 'from another screen too');
});

test('another tab: it doesn’t start the lift by itself, and the one that carries on takes it', async () => {
  phone();
  await open(mock);
  oneSet();
  line.page.hear('who');
  assert.equal(line.said.at(-1), 'here', 'asked, this one says the lift is on here');
  const kept = storage.get(K.liftOpen);
  line.page.hear('mine');
  assert.deepEqual([location.hash, seen(), $('open-lift').hidden], ['', ['pick'], false], 'taken elsewhere: this one lets go');
  pass(10);
  assert.deepEqual([JSON.parse(kept).session.log, saved().length], [lift().session.log, 1], 'and writes nothing more');
  await open(mock, '#workout');
  assert.deepEqual([location.hash, seen(), $('open-lift').hidden], ['', ['pick'], false]);
  line.said.length = 0;
  $('open-go').click();
  assert.deepEqual([seen(), line.said], [['live'], ['mine']]);
});

test('ended or deleted here while another tab has it: that one lets go, so it is saved once', async () => {
  for (const id of ['open-done', 'open-drop']) {
    phone();
    await open(mock);
    oneSet(); back();
    await refresh(mock);
    line.said.length = 0;
    $(id).click(); if (id === 'open-drop') $('sure-go').click();
    assert.deepEqual([line.said, lift()], [['mine'], null], id);
  }
});

test('a tab opened as a copy asks before it goes on', async () => {
  phone();
  await open(mock);
  oneSet();
  await refresh(mock); // the copy has this tab's own marks
  assert.ok(line.said.includes('who'));
});

test('no address ever holds a weight, a set or a note', () => {
  assert.ok(everySeen.size > 10);
  for (const u of everySeen) assert.match(new URL(u).hash, /^(#(plan|workout|demo|done|week|settings|usual(-light)?|progress|measure|body|gear|nonsense|(how|lift)-[a-z-]+))?$/, u);
  for (const u of everySeen) assert.equal(new URL(u).search, '');
});
