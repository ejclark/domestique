/**
 * S2 show-ride demo: the questions a high-mileage rider holding the phone
 * for the first time (no sensors, maybe an iPhone) would ask, each with its
 * answer key, written before the build that answers it (LESSONS.md).
 *
 * The show ride is checked through the replay harness, which runs the real
 * coach, workout and voice on a virtual clock and keeps the screen each
 * line was heard against.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { replay } from '../../tools/replay/replay.mts';
import { startScreen } from '../../tools/ux-eval/screens.mts';
import { CSV_HEADER } from '../../tools/ux-eval/score.mts';
import { ShowRide, SHOW_SEC, showNote, primeSpeech } from '../../src/show.ts';
import { FEEDBACK_TASKS, OPEN_QUESTION, feedbackRecord, saveFeedback, FEEDBACK_KEY } from '../../src/feedback.ts';

const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
const bank = JSON.parse(readFileSync(new URL('../ux/tasks.json', import.meta.url), 'utf8'));
const show = () => replay({ source: new ShowRide(), plan: 'vo2', mode: 'power', quick: true, seconds: SHOW_SEC + 30 });

test('Q1 "I have no sensors. Is there one obvious tap to see what this does?" A Show me button sits at the top of the start screen', () => {
  const at = html.indexOf('id="show-ride"');
  assert.ok(at > 0, 'a show-ride button');
  assert.ok(at < html.indexOf('id="preflight"'), 'above the setup (ADR 0012: the first answer on a first visit)');
  const label = /<button id="show-ride"[^>]*>([\s\S]*?)<\/button>/.exec(html)[1].replace(/<[^>]+>/g, ' ');
  assert.match(label, /about 2 minutes/); // the show plays SHOW_SEC (2:10), not the quick plan's 3:20
  assert.match(label, /no sensors/i);
  assert.match(html, /<script type="module" src="src\/show\.[jt]s/);
});

test('Q2 "What does Show me a ride do? Will it mess up my ride history?" (task start-04) The start screen answers both', () => {
  const screen = startScreen({ profile: 'new' }).screen;
  const task = bank.tasks.find((t) => t.id === 'start-04');
  for (const group of task.evidence) assert.ok(group.some((re) => new RegExp(re, 'i').test(screen)), `screen shows ${group.join(' / ')}`);
  assert.match(screen, /made-up/);
  assert.match(screen, /not saved to (your )?history/i);
});

test('Q3 "What will I see and hear in the show ride?" A step change, an on-target moment, an off-target nudge and a rest, in about 2 minutes', () => {
  const r = show();
  const heard = r.lines.filter((l) => l.spoken);
  const when = (re) => heard.find((l) => re.test(l.text));
  const go = when(/^Go\. \d+ to \d+ watts\.$/);
  const onTarget = when(/averaged \d+ watts, on target/);
  const nudge = when(/^It's a rest\. Ease (under )?\d+ watts/); // r2-2b: the voice names the rest's ceiling, not a gap
  const rest = when(/^Rest\. Ease under \d+ watts\./);
  for (const [name, l] of Object.entries({ go, onTarget, nudge, rest })) assert.ok(l, name);
  assert.ok(go.t < onTarget.t && onTarget.t < nudge.t, 'in that order');
  assert.equal(nudge.screen.hot, true, 'the screen calls the rest out while the voice asks to ease');
  assert.ok(heard.some((l) => /^Back in your band\.$/.test(l.text) && l.t > nudge.t), 'and the rider is seen to answer it');
  assert.ok(heard.every((l) => l.t <= SHOW_SEC * 1000));
  assert.ok(SHOW_SEC >= 100 && SHOW_SEC <= 150, 'about 2 minutes');
  assert.equal(r.score.contradictions, 0);
  assert.equal(r.score.droppedUrgent, 0);
  assert.ok(!heard.some((l) => /Easing the rest of the ride/.test(l.text)), 'a show rider on target never gets the plan eased');
});

test('Q4 "Is this the real thing or sped up?" The show says it is a sped-up preview of a longer workout, and not saved', () => {
  assert.match(showNote(), /^2-minute preview of a 47-minute workout/);
  assert.match(showNote(), /as 3 short intervals/, "the short version names its own interval count (Interval 1 of 3 under 5 × 3)");
  assert.match(showNote(), /made-up data/);
  assert.match(showNote(), /Not saved/);
  assert.match(html, /id="show-note"/);
});

test('Q5 "How does it end?" The show rider stops after SHOW_SEC, which ends the ride on the real summary', () => {
  const s = new ShowRide();
  let n = 0;
  while (s.next({ watts: 200, kind: 'work', rep: 1, reps: 3, left: 30000, ms: 35000 })) n++;
  assert.equal(n, SHOW_SEC);
  const app = readFileSync(new URL('../../src/app.ts', import.meta.url), 'utf8');
  assert.match(app, /if \(!p\) return stopRide\(\)/, 'a finished source stops the ride');
  assert.match(app, /domestique:show/, 'app.js starts the show through its demo path');
});

test('Q6 "Will it talk on my iPhone?" Speech is primed from the tap, and the show needs no Bluetooth', () => {
  const said = [];
  const fake = { speechSynthesis: { speak: (u) => said.push(u) }, SpeechSynthesisUtterance: class {
  declare text: any; constructor(t) { this.text = t; } } };
  assert.equal(primeSpeech(fake), true);
  assert.equal(said.length, 1);
  assert.equal(primeSpeech({}), false, 'no speech engine: no crash');
  const src = readFileSync(new URL('../../src/show.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /navigator\.bluetooth/);
});

test('Q7 "Can I tell you what I thought?" Quick feedback: tasks from the bank, ease 1 to 7, one open question, rows the score log takes', () => {
  assert.ok(FEEDBACK_TASKS.length >= 3 && FEEDBACK_TASKS.length <= 4);
  for (const t of FEEDBACK_TASKS) assert.ok(bank.tasks.some((b) => b.id === t.id), `${t.id} is a bank task, so live scores line up with blind ones`);
  assert.equal(OPEN_QUESTION, 'What would make you use this?');
  const rec = feedbackRecord({
    answers: { [FEEDBACK_TASKS[0].id]: { done: true, ease: 6 }, [FEEDBACK_TASKS[1].id]: { done: false, ease: 9 } },
    open: 'Strava sync', trains: true, date: '2026-12-20', commit: 'abc1234',
  });
  assert.equal(rec.header, CSV_HEADER);
  assert.deepEqual(rec.rows, [`2026-12-20,abc1234,${FEEDBACK_TASKS[0].id},owner,1,6,live`, `2026-12-20,abc1234,${FEEDBACK_TASKS[1].id},owner,0,7,live`]);
  assert.equal(rec.open, 'Strava sync');
  assert.equal(feedbackRecord({ answers: {}, trains: false, date: 'd', commit: 'c' }).persona, 'new');
  assert.equal(feedbackRecord({ answers: {}, date: 'd', commit: '11085eb 2026-12-19T14:55Z' }).commit, '11085eb', 'the footer build line: the sha alone, so the row stays seven columns');
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  saveFeedback(storage, rec);
  saveFeedback(storage, rec);
  assert.equal(JSON.parse(storage.getItem(FEEDBACK_KEY)).length, 2, 'kept on the phone, every session');
  const src = readFileSync(new URL('../../src/feedback.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/, 'nothing is sent anywhere');
});
