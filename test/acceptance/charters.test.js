/**
 * View charters (ADR 0025): every ride view, the rest view included, answers
 * one rider question, and each pill on the page has a charter.
 * Q (Eric, Dec 19): "Does each view have an explicit purpose?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARTERS } from '../../src/view-charters.js';
import { VIEWS } from '../../src/views.js';
import { restCard } from '../../src/rest-view.js';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('Q1 every view, and every pill on the page, has one question, a moment, an act and what it leaves out', () => {
  for (const v of [...VIEWS, 'rest']) {
    const c = CHARTERS[v];
    assert.ok(c, `charter for ${v}`);
    assert.match(c.question, /\?$/, `${v} asks one question`);
    for (const k of ['moment', 'act']) assert.ok(c[k], `${v} has a ${k}`);
    assert.ok(c.shows.length && c.leaves.length, `${v} says what it shows and what it leaves`);
  }
  const pills = [...html.matchAll(/data-view-pill="([a-z]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(pills.map(([v]) => v), VIEWS);
  for (const [v, label] of pills) assert.equal(CHARTERS[v].pill, label, `${v}'s pill reads its charter's name`);
});

test('Q2 one view revolves around the workout and one is raw data, and they show different sections', () => {
  const css = readFileSync(new URL('../../view-charters.css', import.meta.url), 'utf8');
  assert.match(CHARTERS.all.question, /workout/i);
  assert.match(CHARTERS.data.question, /raw/i);
  assert.match(css, /data-lens="workout"\] \.ride > :is\(\.trace, \.tiles, #session, \.mini, \.chart\) \{ display: none/);
  assert.match(css, /data-lens="data"\] \.ride > :is\(\.story, #plan\) \{ display: none/);
});

test('Q3 (rest view) "How did that interval go, and am I coming down?" in the unit the screen coaches', () => {
  const p = restCard({ kind: 'rest', mode: 'power', rep: 1, reps: 5, watts: 226.4, band: [212, 240], hrEnd: 187, hrNow: 152 });
  assert.equal(p.last, 'Interval 1 of 5: 226 W average, on target (212–240 W)');
  assert.equal(p.heart, 'Heart rate 152 bpm, down 35 since it ended');
  const under = restCard({ kind: 'rest', mode: 'power', rep: 2, reps: 5, watts: 190, band: [212, 240] });
  assert.match(under.last, /190 W average, under target/);
  assert.equal(under.heart, null, 'no strap: no heart line, never a zero');
  const hr = restCard({ kind: 'rest', mode: 'hr', rep: 1, reps: 5, watts: 230, band: [212, 240], peak: 178.4, ceiling: 149, hrEnd: 178, hrNow: 147 });
  assert.equal(hr.last, 'Interval 1 of 5: heart rate peaked at 178 bpm', 'coached by beats: no watts verdict');
  assert.equal(hr.heart, "Heart rate 147 bpm, down 31 since it ended · under the rest's 149 bpm");
  assert.equal(restCard({ kind: 'rest', mode: 'power', rep: 1, reps: 5, hrEnd: 150, hrNow: 149 }).heart, 'Heart rate 149 bpm, not coming down yet');
  assert.equal(restCard({ kind: 'work', mode: 'power', rep: 1, reps: 5 }), null);
  assert.equal(restCard({ kind: 'rest', mode: 'power', rep: 0, reps: 5 }), null, 'a rest before any interval shows nothing');
});
