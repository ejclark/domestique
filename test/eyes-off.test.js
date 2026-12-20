/**
 * Eyes-off prompts (tools/eyes-off): a rider who only hears the coach gets
 * no screen text, no screen-only number and no key; every live task
 * renders; a quiet coach is said out loud, not left as a blank.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { promptFor, heardFor, liveTasks, roughAgo, situation, SILENT, BATCH_HEAD } from '../tools/eyes-off/render.mjs';
import { compare, latestBlind } from '../tools/eyes-off/score.mjs';
import { SCREENS } from '../tools/ux-eval/screens.mjs';

const bank = JSON.parse(readFileSync(new URL('./ux/tasks.json', import.meta.url), 'utf8'));
const live = liveTasks(bank);
const nums = (s) => new Set(String(s).match(/\d+(?:\.\d+)?/g) ?? []);

test('every live task renders an eyes-off prompt with its question', () => {
  assert.equal(live.length, bank.tasks.filter((t) => t.area === 'live').length);
  assert.ok(live.length >= 14);
  for (const t of live) {
    const p = promptFor(t, bank.personas);
    assert.ok(p.includes(t.question), t.id);
    assert.ok(p.includes(bank.personas[t.persona]), t.id);
  }
});

test('no prompt carries screen text, its key or the scorer\'s note', () => {
  for (const t of live) {
    const p = promptFor(t, bank.personas);
    assert.ok(!p.includes(t.key), `${t.id} leaks its key`);
    assert.ok(!p.includes(t.where), `${t.id} leaks its situation note`);
    for (const mark of ['[Ride bar]', '[Workout panel]', '[Main panel]', 'Watch:', 'Check:', 'Plan note:', '[Effort control]', '[Buttons]', 'Focus', '```']) {
      assert.ok(!p.includes(mark), `${t.id} shows screen text ${mark}`);
    }
  }
});

test('every number in a prompt was said by the coach, or is the rider\'s own persona or question', () => {
  for (const t of live) {
    const { screen } = SCREENS[t.screen](t.state);
    const p = promptFor(t, bank.personas);
    const said = heardFor(t).map((h) => h.text).join(' ');
    const allowed = new Set([...nums(said), ...nums(bank.personas[t.persona]), ...nums(t.question), '30']);
    // the task id, the "about N s ago" timings and the workout's kind (VO2) are the prompt's own
    const body = p.replace(`# Task ${t.id}`, '').replace(/about \d+ s ago/g, '').replace(/VO2/g, '').replace(/1 \(very hard\) to 7 \(very easy\)/, '');
    for (const n of nums(body)) assert.ok(allowed.has(n), `${t.id}: ${n} is not from the voice, persona or question`);
    for (const n of nums(screen)) {
      if (!allowed.has(n)) assert.ok(!nums(body).has(n), `${t.id}: screen-only number ${n} in the prompt`);
    }
  }
});

test('a task where the coach said nothing says so explicitly', () => {
  // the bank's quiet tasks (live-01..03, live-10) gained the halfway line (arc.js, Dec 20); a task 40 s into
  // interval 1, past the go line and before halfway, keeps a quiet coach in the check
  const synthetic = { ...live.find((t) => t.id === 'live-01'), id: 'quiet-40s', state: { plan: 'vo2', at: 640 } };
  const quiet = [...live, synthetic].filter((t) => heardFor(t).length === 0);
  assert.ok(quiet.length > 0, 'expected at least one quiet task (40 s into interval 1)');
  assert.equal(SILENT, '(the coach said nothing in the last 30 s)');
  for (const t of quiet) assert.ok(promptFor(t, bank.personas).includes(SILENT), t.id);
  for (const t of live.filter((x) => heardFor(x).length)) assert.ok(!promptFor(t, bank.personas).includes(SILENT), t.id);
});

test('voice lines are the app\'s own, inside the 30 s window, oldest first', () => {
  const t = live.find((x) => x.id === 'live-05');
  const h = heardFor(t);
  assert.ok(h.length >= 1);
  assert.ok(h.every((x) => x.ago <= 30));
  assert.deepEqual(h.map((x) => x.ago), [...h.map((x) => x.ago)].sort((a, b) => b - a));
  assert.match(promptFor(t, bank.personas), /"Go\. 212 to 240 watts\."/);
});

test('timing reads rough, and the situation line names plan and mode with no numbers', () => {
  assert.equal(roughAgo(0), 'just now');
  assert.equal(roughAgo(2), 'just now');
  assert.equal(roughAgo(3), 'about 5 s ago');
  assert.equal(roughAgo(22), 'about 20 s ago');
  assert.equal(roughAgo(30), 'about 30 s ago');
  for (const t of live) assert.doesNotMatch(situation(t).replace(/VO2/g, ""), /\d/, t.id);
  assert.match(situation(live.find((x) => x.id === 'live-08')), /heart rate/);
  assert.match(situation(live.find((x) => x.id === 'live-11')), /red light/);
  assert.match(BATCH_HEAD, /JSON array/);
  assert.match(BATCH_HEAD, /screen is hidden/);
});

test('scoring sets eyes-off beside the latest blind screen result', () => {
  const csv = 'date,commit,task,persona,pass,ease,method\nd,a,live-01,owner,0,4,blind\nd,a,live-01,owner,1,,screen\nd,b,live-01,owner,1,6,blind\nd,b,live-02,new,1,7,blind\nd,b,live-03,new,0,3,blind\n';
  const b = latestBlind(csv);
  assert.equal(b.get('live-01').pass, true);
  assert.equal(b.get('live-01').commit, 'b');
  const v = compare([{ task: 'live-01', pass: true }, { task: 'live-02', pass: false }, { task: 'live-03', pass: true }, { task: 'live-04', pass: false }], b);
  assert.deepEqual(v.map((x) => x.verdict), ['voice enough', 'voice gap', 'voice only', 'no screen result']);
});
