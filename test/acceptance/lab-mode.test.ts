/**
 * The Lab as part of Settings (ADR 0068). Eric, Dec 23, on the drawing: "Build it with that fix" (the beaker beside the
 * view's name, which never moves for it). Experiments, ride screens to add, and what the coach says each have a group there;
 * the ride shows the beaker only while something is being tried.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WAITING, labPicks, loadLab, running, savePicks, MODE_KEY } from '../../src/lab-state.ts';
import { PICTURES, SPOTS, nowHtml, pageFor, pagesHtml, rowsHtml, screensHtml } from '../../src/experiments.ts';
import { ADDABLE, VIEWS, addedViews, firstView, lineOf, neighbor } from '../../src/views.ts';
import { CHARTERS } from '../../src/view-charters.ts';
import { PAGES } from '../../src/start-pages.ts';
import { SAYS, every, loadSays, says, saysHtml } from '../../src/says.ts';
import { answerCarry, carryAsk, loadCarry, startLevel, useCarry } from '../../src/carry.ts';
import { targetLine } from '../../src/start-steps.ts';
import { PLANS } from '../../src/plan.ts';
import { liveLine } from '../../src/lab-list.ts';
import { ridersSvg } from '../../src/riders-draw.ts';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const phone = (kept = {}) => ({ kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); } });
const PICKS = 'ride-coach:lab';
const VIEW = 'ride-coach:view';
const LEVEL = 'ride-coach:level:vo2';
const words = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');

test('Q: Where do the swipes end? At Data: no Lab stop, no Bars', () => {
  assert.deepEqual(lineOf('overview'), ['overview', 'heart', 'pwr', 'data']);
  assert.equal(neighbor('data', 1), 'data');
  for (const gone of ['lab', 'focus']) assert.ok(!VIEWS.includes(gone) && !CHARTERS[gone] && !read('ride.html').includes(`data-view-pill="${gone}"`), gone);
});

test('Q: What are we trying out? Four, one plain line each, and each opens on a page with a way back to Settings', () => {
  const rows = rowsHtml(running({ pivots: true }));
  assert.deepEqual([...rows.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]), ['Quick choices', 'Stamina', 'Friend\u2019s phone', 'Pretend partner']);
  assert.deepEqual([...rows.matchAll(/<em>(\w+)<\/em>/g)].map((m) => m[1]), ['On', 'Off', 'Off', 'Off']);
  for (const e of WAITING) {
    assert.ok(PICTURES[e.id] && SPOTS[e.where] && e.what && e.note, e.id);
    assert.ok(rows.includes(`href="#${pageFor(e.id)}"`));
    assert.deepEqual([PAGES[pageFor(e.id)].title, PAGES[pageFor(e.id)].from], [e.name, ['prefs', 'set-lab']]);
    assert.ok(read('ride.html').includes('id="try"') && new RegExp(`data-in="[^"]*\\b${pageFor(e.id)}\\b[^"]*"></section>`).test(read('ride.html')), `${e.id} has no page`);
    assert.match(read('lab-mode.css'), new RegExp(`body\\[data-page="${pageFor(e.id)}"\\] \\.xp-card\\[data-xp="${e.id}"\\]`), `${e.id}'s page would be empty`);
  }
  // no picture holds a number that could be taken for the rider's own
  assert.doesNotMatch(Object.values(PICTURES).join('').replace(/<[^>]+>/g, ' '), /\d/);
});

test('Q: Does an experiment have one name everywhere? In Settings, on its page, on its screen', () => {
  assert.equal(CHARTERS.power.pill, WAITING.find((e) => e.id === 'trial').name);
  assert.match(read('ride.html'), /data-view-pill="power"[^>]*>(<i[^>]*><\/i>)?Stamina</);
});

test('Q: How do I ride with a friend? The line says the phones are linked first, and its page leads there', () => {
  assert.match(words(rowsHtml({})), /Link two phones first, then ride with a friend/);
  assert.match(pagesHtml({}), /data-xp="link".*id="link-first"[^>]*>Link the phones</);
  assert.match(read('ride.html'), /data-in="[^"]*try-link"[^>]*>\s*<summary>Ride with a friend/);
});

test('Q: The beaker\u2019s list on a ride: what is in it? Only what is on, each with its switch', () => {
  const html = nowHtml(running({ pivots: true, trial: true }));
  assert.deepEqual([...html.matchAll(/data-lab="(\w+)" checked/g)].map((m) => m[1]), ['pivots', 'trial']);
  assert.equal(nowHtml(running({})), '');
});

test('Q: I had experiments on before this version: do I keep them, and only them?', () => {
  const p = phone({ [PICKS]: '{"pivots":true,"partner":true}', [MODE_KEY]: 'on' });
  assert.deepEqual(labPicks(p), { pivots: true, trial: false, link: false, partner: true });
  // switched off as a whole: nothing ran, so nothing runs, and one tap brings back that one alone
  const off = phone({ [PICKS]: '{"pivots":true,"trial":true}', [MODE_KEY]: 'off' });
  assert.ok(Object.values(labPicks(off)).every((x) => !x));
  savePicks({ ...labPicks(off), link: true }, off);
  assert.deepEqual(labPicks(off), { pivots: false, trial: false, link: true, partner: false });
  // from before there was a mode
  assert.equal(loadLab(phone({ [PICKS]: '{"partner":true}' })).partner, true);
  assert.equal(loadLab(phone({ [VIEW]: 'power' })).trial, true);
  assert.equal(loadLab(phone({ [VIEW]: 'power', [MODE_KEY]: 'off' })).trial, false);
  assert.equal(loadLab(phone()).ghost, true, 'what graduated is the app');
});

test('Q: An update that goes back to the older page: does it find what it saved?', () => {
  const p = phone({ [PICKS]: '{"records":true,"pivots":true}', [MODE_KEY]: 'on' });
  savePicks({ ...labPicks(p), trial: true }, p);
  assert.deepEqual([JSON.parse(p.kept[PICKS]).records, JSON.parse(p.kept[PICKS]).trial, p.kept[MODE_KEY]], [true, true, 'on']);
});

test('Q: My rides open on Dial (or Loop, Workout): is it still there without my doing anything?', () => {
  for (const v of ADDABLE) {
    const p = phone({ [VIEW]: v });
    assert.deepEqual(addedViews(p), [v]);
    p.setItem(VIEW, 'overview');
    assert.deepEqual(addedViews(p), [v], `${v} stays after going to another view`);
    assert.ok(lineOf('overview', { added: [v] }).includes(v));
  }
  assert.equal(firstView(phone({ [VIEW]: 'dial' })), 'dial', 'and the ride still opens on it');
  assert.deepEqual(addedViews(phone({ 'domestique:views-added': 'junk' })), [], 'unreadable: a short line, not a crash');
  const bars = phone({ 'domestique:views-added': '["focus","dial"]' });
  assert.deepEqual([addedViews(bars), bars.kept['domestique:views-added']], [['dial'], '["dial"]'], 'Bars leaves the list, Dial stays');
});

test('Q: Which screens can I add, and where do they go? Dial, Loop, Workout, before Data; Stamina sits after Power', () => {
  const html = screensHtml(ADDABLE, ['dial']);
  assert.deepEqual([...html.matchAll(/data-add-view="(\w+)"( checked)?/g)].map((m) => [m[1], Boolean(m[2])]), [['dial', true], ['lap', false], ['all', false]]);
  assert.deepEqual(lineOf('overview', { added: ['all', 'lap', 'dial'], trial: true, group: true }), ['overview', 'heart', 'pwr', 'power', 'dial', 'riders', 'lap', 'all', 'data']);
});

test('Q: What can I switch off in what the coach says, and what is on today? All but new bests', () => {
  assert.deepEqual(loadSays(phone()), { records: false, laps: true, mid: true, facts: true });
  assert.equal(loadSays(phone({ [PICKS]: '{"records":true}', [MODE_KEY]: 'on' })).records, true, 'I had it on');
  assert.equal(loadSays(phone({ [PICKS]: '{"records":true}', [MODE_KEY]: 'off' })).records, false, 'the Lab was off, so it never spoke');
  assert.equal(says('laps', phone({ 'ride-coach:says': '{"laps":false}' })), false);
  assert.equal(says('mid', phone({ 'ride-coach:says': '{"laps":false}' })), true, 'one switch leaves the others alone');
  assert.equal(says('mid', undefined), true, 'no storage: as on a new phone');
  assert.equal(saysHtml({}).split('data-says="').length - 1, SAYS.length);
  assert.match(read('ride.html'), /<b>Always said:<\/b> what to do next, when to push or ease, your heart rate near its max, and a lost sensor\./);
  assert.deepEqual([60, 120, 90].map(every), ['Every minute', 'Every 2 minutes', 'Every 90 seconds']);
});

test('Q: Last time I made it easier: where does it start? As planned, unless I say so on the workout', () => {
  assert.equal(carryAsk(0.97).text, 'Last time, this workout ended 3% easier. Start there?');
  assert.equal(carryAsk(1.02).take, '2% harder');
  assert.equal(carryAsk(1), null);
  assert.equal(carryAsk(0.998), null, 'nothing a rider would notice, nothing asked');
  const p = phone({ [LEVEL]: '0.97' });
  assert.equal(startLevel(p, 'vo2'), 1, 'no answer');
  answerCarry(p, 'vo2', true);
  assert.equal(startLevel(p, 'vo2'), 0.97);
  useCarry(p, 'vo2');
  assert.equal(startLevel(p, 'vo2'), 1, 'the answer was for that ride');
});

test('Q: I had Carry difficulty on: does it go on starting there? Until I tap As planned', () => {
  const p = phone({ [LEVEL]: '0.97', [PICKS]: '{"carry":true}', [MODE_KEY]: 'on' });
  assert.equal(startLevel(p, 'vo2'), 0.97);
  useCarry(p, 'vo2');
  p.kept[PICKS] = '{}';
  assert.equal(startLevel(p, 'vo2'), 0.97, 'and the next ride too');
  answerCarry(p, 'vo2', false);
  assert.equal(startLevel(p, 'vo2'), 1);
  useCarry(p, 'vo2');
  assert.deepEqual([startLevel(p, 'vo2'), loadCarry(p).always], [1, false], 'from then on it asks');
  assert.equal(startLevel(phone({ [LEVEL]: '0.97', [PICKS]: '{"carry":true}', [MODE_KEY]: 'off' }), 'vo2'), 1, 'the Lab was off');
});

test('Q: I take 3% easier: do the watts under it follow?', () => {
  const o = { plan: PLANS.vo2, mode: 'power' as const, ftp: 200, maxHr: 190, own: { power: true, hr: true } };
  assert.equal(targetLine(o).main, 'Efforts at 212\u2013240 W');
  assert.equal(targetLine({ ...o, level: 0.97 }).main, 'Efforts at 206\u2013233 W');
});

test('an experiment on screen wears the beaker: the choice and the pretend partner; a real friend does not', () => {
  assert.match(read('ride.html'), /class="pivot-h"><i class="beaker"/);
  const r = { id: 'x', name: 'Alex', you: false, stale: false, zone: 3, zoneFrac: 0.5, pct: '90%', hr: '80%', rpm: '90', watts: '230 W' };
  assert.match(ridersSvg([{ ...r, lab: true }], { h: 340 }), /class="rd-lab"/);
  assert.doesNotMatch(ridersSvg([r], { h: 340 }), /rd-lab/);
});

test('Q: What are my numbers while the list is open?', () => {
  assert.equal(liveLine({ watts: 226.4, hr: 171 }), '226 W \u00b7 171 bpm');
  assert.equal(liveLine({ watts: 0, hr: null }), '0 W');
  assert.equal(liveLine({ watts: null, hr: null }), 'No sensor reading');
});

test('Q: My phone is full: do I still get my ride and my switches?', () => {
  const full = { getItem: (k) => ({ [LEVEL]: '0.97', [PICKS]: '{"pivots":true}' })[k] ?? null, setItem: () => { throw new Error('QuotaExceededError'); } };
  for (const act of [() => useCarry(full, 'vo2'), () => answerCarry(full, 'vo2', true), () => savePicks({ trial: true }, full)]) assert.doesNotThrow(act);
  assert.equal(loadLab(full).pivots, true);
});
