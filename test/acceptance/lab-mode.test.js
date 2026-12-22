/**
 * The Lab as a mode over every ride screen (ADR 0064). Eric, Dec 22: experiments "can be viewed kind of in the spot that
 * they might actually live"; "toggle on and off features on the fly, no matter where you're at"; and people going through
 * the views should come across it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WAITING, labState, loadLab, saveLab, tapped, running, MODE_KEY } from '../../src/lab-state.js';
import { PICTURES, tilesHtml, rowsHtml, viewTilesHtml } from '../../src/lab-stop.js';
import { ADDABLE, addedViews, firstView, lineOf, neighbor } from '../../src/views.js';
import { carryLine } from '../../src/lab-marks.js';
import { liveLine } from '../../src/lab-list.js';
import { ridersSvg } from '../../src/riders-draw.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const phone = (kept = {}) => ({ kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); } });
const PICKS = 'ride-coach:lab';
const VIEW = 'ride-coach:view';

test('Q: How many swipes to the Lab? Four from Overview, and it is the last stop', () => {
  assert.deepEqual(lineOf('overview'), ['overview', 'pwr', 'heart', 'data', 'lab']);
  assert.equal(neighbor('data', 1), 'lab');
  assert.equal(neighbor('lab', 1), 'lab');
});

test('Q: With the Lab off, is my ride screen the clean app, and do my picks come back?', () => {
  const p = phone();
  assert.equal(labState(p).on, false, 'a new phone starts with it off');
  let s = tapped(tapped(labState(p), 'pivots'), 'records');
  saveLab(s, p);
  assert.deepEqual([loadLab(p).pivots, loadLab(p).records, loadLab(p).partner], [true, true, false]);
  saveLab({ ...labState(p), on: false }, p);
  for (const e of WAITING) assert.equal(loadLab(p)[e.id], false, `${e.id} still runs`);
  assert.equal(loadLab(p).ghost, true, 'what graduated is the app, not the Lab');
  saveLab({ ...labState(p), on: true }, p);
  assert.deepEqual([loadLab(p).pivots, loadLab(p).records], [true, true], 'the same ones are back');
});

test('Q: I tap one experiment while the Lab is off: do I get that one, and only that one?', () => {
  const off = { on: false, picks: { pivots: true, trial: true } };
  const on = running(tapped(off, 'records'));
  assert.deepEqual(WAITING.filter((e) => on[e.id]).map((e) => e.id), ['records']);
  assert.equal(running(tapped(off, 'pivots')).pivots, true, 'a remembered pick reads off, so a tap turns it on, never off');
  assert.equal(running(tapped(tapped(off, 'records'), 'records')).records, false);
  assert.equal(tapped(off, 'wind'), off, 'a dropped experiment has no way back in');
});

test('Q: I had experiments on, or was on the Power trial, before this version: do I keep them?', () => {
  assert.equal(loadLab(phone({ [PICKS]: '{"partner":true}' })).partner, true);
  assert.equal(labState(phone({ [PICKS]: '{"ghost":true}' })).on, false, 'only a waiting experiment counts');
  assert.equal(loadLab(phone({ [VIEW]: 'power' })).trial, true);
  assert.equal(loadLab(phone({ [VIEW]: 'power', [MODE_KEY]: 'off' })).trial, false, 'once the Lab has been switched off, off it is');
});

test('Q: My rides open on Dial (or Bars, Loop, Workout): is it still there without my doing anything?', () => {
  for (const v of ADDABLE) {
    const p = phone({ [VIEW]: v });
    const added = addedViews(p);
    assert.deepEqual(added, [v]);
    p.setItem(VIEW, 'overview');
    assert.deepEqual(addedViews(p), [v], `${v} stays after going to another view`);
    assert.ok(lineOf('overview', { added }).includes(v));
  }
  assert.equal(firstView(phone({ [VIEW]: 'dial', 'ride-coach:view-first': 'overview' })), 'dial', 'and the ride still opens on it');
  assert.deepEqual(addedViews(phone({ [VIEW]: 'heart' })), []);
  assert.deepEqual(addedViews(phone({ 'domestique:views-added': 'junk' })), [], 'unreadable: a short line, not a crash');
});

test('Q: Where does what I add go? Between Heart rate and Data, in one order whatever I tapped first; the trial sits after Power', () => {
  assert.deepEqual(lineOf('lab', { added: ['all', 'focus', 'lap', 'dial'], trial: true, group: true }), ['overview', 'pwr', 'power', 'heart', 'focus', 'dial', 'riders', 'lap', 'all', 'data', 'lab']);
  assert.equal(neighbor('pwr', 1, { trial: true }), 'power');
  assert.equal(neighbor('pwr', 1), 'heart', 'no trial with the Lab off');
  assert.ok(lineOf('dial').includes('dial'), 'the view on screen is never one you cannot leave and come back to');
});

test('every experiment still waiting has a picture, a short name and its spot; the Lab stop and the list carry one switch each', () => {
  const html = tilesHtml(running({ on: true, picks: { trial: true } }));
  const rows = rowsHtml(running({ on: true, picks: { trial: true } }), true);
  for (const e of WAITING) {
    assert.ok(PICTURES[e.id], `${e.id} has no picture`);
    assert.ok(e.short.length <= 16 && e.where, e.id);
    for (const part of [html, rows]) assert.equal(part.split(`data-lab="${e.id}"`).length, 2, e.id);
  }
  assert.match(html, /data-lab="trial" checked/);
  assert.equal((html.match(/ checked/g) ?? []).length, 1);
  assert.match(rows, /data-lab-mode checked/);
  // nothing on the stop can be taken for the rider's own reading
  assert.doesNotMatch(Object.values(PICTURES).join('').replace(/<[^>]+>/g, ' '), /\d/);
  const views = viewTilesHtml(ADDABLE, ['lap']);
  assert.deepEqual([...views.matchAll(/data-add-view="(\w+)" aria-pressed="(\w+)"/g)].map((m) => [m[1], m[2]]), [['focus', 'false'], ['dial', 'false'], ['lap', 'true'], ['all', 'false']]);
});

test('Q: Where is the Lab switch? The beaker over the view name, on every ride screen, and it never sits on Pause', () => {
  const html = read('ride.html');
  const nav = /<nav class="views"[^>]*>([\s\S]*?)<\/nav>/.exec(html)[1];
  assert.match(nav, /id="lab-open"[^>]*aria-controls="lab-now"[^>]*>\s*<i class="beaker"/);
  assert.match(read('lab-mode.css'), /\.views \.lab-open \{ position: absolute; inset: 0 52px;[^}]*min-height: 48px/);
  // a quick choice stands right before the coach's strip and Pause, in the ride's own column
  assert.ok(html.indexOf('id="pivot"') > html.indexOf('id="effort-bar"') && html.indexOf('id="pivot"') < html.indexOf('id="talk-bar"'));
});

test('an experiment on screen wears the beaker: the choice, the pretend partner, the carried level; a real friend does not', () => {
  assert.match(read('ride.html'), /class="pivot-h"><i class="beaker"/);
  const r = { id: 'x', name: 'Alex', you: false, stale: false, zone: 3, zoneFrac: 0.5, pct: '90%', hr: '80%', rpm: '90', watts: '230 W' };
  assert.match(ridersSvg([{ ...r, lab: true }], { h: 340 }), /class="rd-lab"/);
  assert.doesNotMatch(ridersSvg([r], { h: 340 }), /rd-lab/);
  assert.equal(carryLine(1.05), 'Starts at 105%, where your last one ended');
  assert.equal(carryLine(1), '', 'nothing carried, nothing said');
});

test('Q: What are my numbers while the list is open?', () => {
  assert.equal(liveLine({ watts: 226.4, hr: 171 }), '226 W \u00b7 171 bpm');
  assert.equal(liveLine({ watts: 0, hr: null }), '0 W');
  assert.equal(liveLine({ watts: null, hr: null }), 'No sensor reading');
});
