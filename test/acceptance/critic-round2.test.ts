/**
 * What the second round of critics stopped at on the ride (ADR 0094, K-5), each as the rider's question it left open.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headsUpRange } from '../../src/workout.ts';
import { replay } from '../../tools/replay/replay.mts';
import { feedGroups } from '../../src/data-feed.ts';
import { dialClusterSvg } from '../../src/dial-draw.ts';
import { repTicks } from '../../src/step-stack.ts';
import { readFileSync } from 'node:fs';
import { Ride } from '../../src/clusters.ts';
import { numbersOf, stepFacts, windingUp } from '../../src/cluster-views.ts';
import { Plan, PLANS } from '../../src/plan.ts';
import { Coach } from '../../src/coach.ts';
import { answer } from '../../src/talk.ts';
import { QUESTIONS } from '../../src/talk-starter.ts';
import { madeUp } from '../../tools/types/made-up.mts';

/** A record whose last seconds were ridden at these watts. */
const ridden = (...watts) => { const r = new Ride({ ftp: 200, maxHr: 190, smoothSec: 1 }); watts.forEach((w) => r.add({ watts: w, hr: 140, rpm: 90 })); return r; };
const vo2At = (left) => { const p = new Plan(PLANS.vo2.steps); p.tick(p.left() - left, true); return p; };

test('Q: "Go" is five seconds away and I am winding up. Is that wrong? No: nothing says ease any more', () => {
  const r = ridden(...Array(8).fill(180));
  const words = (left, watts = r) => numbersOf(watts, { band: [112, 150], mode: 'power', step: vo2At(left).current(), rising: windingUp(vo2At(left), 'power', 200) }).power.ask;
  assert.equal(words(40000).words, 'ease -30 W');
  assert.deepEqual(words(6000), { state: 'on', words: 'build up', far: false });
  assert.equal(words(6000, ridden(...Array(8).fill(100))).words, 'push +12 W', 'only the order to ease goes');
});

test('Q: the interval ends in five seconds and I am over. Still too much? Yes, a rest is not a wind-up', () => {
  const p = vo2At(1);
  while (p.current().kind !== 'work') p.advance();
  p.tick(p.left() - 5000, true);
  assert.equal(windingUp(p, 'power', 200), false);
});

test('Q: my pedals came back at 208 W, asked for 212. How much more? 4 W, never the 86 left over from the silence', () => {
  const r = ridden(220, 220, null, null, null, 208);
  assert.equal(numbersOf(r, { band: [212, 240], mode: 'power' }).power.ask.words, 'push +4 W');
});

test('Q: I roll again at 128 W with 112 asked. Must I build? No, I am there', () => {
  const c = new Coach({ mode: 'power', low: 112, high: 150 });
  assert.equal(c.backOn(128), 'Back on.');
  assert.equal(c.backOn(60), 'Back on. Build to 112 watts.');
  assert.equal(c.backOn(null), 'Back on. Build up again.', 'no watts read, none named');
});

test('Q: "how long is left in this one": which time is this one, and which is still to go?', () => {
  assert.equal(answer('left', madeUp({ planLeftMs: 44 * 60000, stepLeftMs: 7 * 60000 })), '7 minutes left in this one. 44 left in all.');
  assert.equal(answer('left', madeUp({ planLeftMs: 300000, stepLeftMs: 300000 })), '5 minutes left, and this is the last one.');
});

test('Q: can I answer the coach with a yes? One question at a time, not two with "or"', () => {
  const both = QUESTIONS.find((q) => q.id === 'both').text();
  assert.equal(both, 'Can you hear the class and me at the same time?');
});

test('Q: a rest is coming. Long enough to spend everything now? The heads-up says how long, and so it does for the work', () => {
  assert.equal(headsUpRange({ kind: 'rest', ms: 180000 }, 'power', 0, 110), 'You get 3 minutes.');
  assert.equal(headsUpRange({ kind: 'work', ms: 1200000 }, 'power', 152, 174), 'Then 152 to 174 watts, for 20 minutes.');
});

test('Q: how do I close the list of workouts? Its Done stays at the top while the list scrolls', () => {
  const css = readFileSync(new URL('../../start-pages.css', import.meta.url), 'utf8');
  assert.match(css, /body\[data-wk="open"\] \.workouts \.pf-head \{[^}]*position: sticky/);
});

test('Q: what is not saved, the demo or the talk? The note stands right under the demo', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  assert.match(html, /<button id="show-ride"[\s\S]*?<\/button>\s*<p class="show-why">/);
});

test('Q: I am changing the view and reach for Pause. Is it there? Yes, it does not fade or move with the rest', () => {
  const css = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');
  for (const m of css.matchAll(/\.view-enter[^{]*\{[^}]*animation:/g)) assert.match(m[0], /:not\(\.controls/);
});

test('Q: my heart was near its limit when I paused. Do I build back up? No, whatever the interval asks for', () => {
  const c = new Coach({ mode: 'power', low: 190, high: 210 });
  c.hot = { kind: 'ease', to: { effort: 'ease to 150 W' } };
  assert.equal(c.backOn(20), 'Back on. Keep it easy.');
  c.hot = null;
  c.pushHeld = '190 to 210';
  assert.equal(c.backOn(20), 'Back on. Keep it easy.', 'nor to the band it happened in');
});

test('Q: I moved the target with ±. Which one holds? The moved one, in the step row of every view', () => {
  const plan = vo2At(300000);
  assert.equal(stepFacts(plan, 'power', 200).target, '112\u2013150 W');
  assert.equal(stepFacts(plan, 'power', 200, { band: [123, 161] }).target, '123\u2013161 W');
});

test('Q: my pedals went silent. What do I ride by? The same words in the step row, in Data and on the Dial', () => {
  const facts = stepFacts(vo2At(300000), 'power', 200, { band: [112, 150], fallback: { by: 'feel', detail: '3\u20134 of 10' } });
  assert.equal(facts.target, 'Feel 3\u20134 of 10');
  const data = feedGroups({ ftp: 200, maxHr: 190, mode: 'power', step: facts })[0].rows[0][1];
  assert.match(data, /Feel 3\u20134 of 10/);
  const silent = numbersOf(ridden(130, 130, null), { band: [112, 150], mode: 'power' }).power;
  assert.match(dialClusterSvg(silent, { other: { text: '', rpm: '' }, rideBy: 'Feel 3\u20134 of 10' }), />Feel 3\u20134 of 10</);
});

/** What is said on a VO2 ride coached by heart rate, given its seconds as [how many, watts, heart rate]. */
const heard = (...parts) => replay({ mode: 'hr', plan: 'vo2', log: { samples: parts.flatMap(([n, watts, hr]) => Array(n).fill({ watts, hr, rpm: watts ? 88 : 0 })) } }).lines.map((l) => l.text);

test('Q: I stopped in the interval and am getting going again. Am I fading? Nobody can say that yet', () => {
  assert.ok(!heard([601, 130, 120], [90, 225, 150], [20, 0, 130], [25, 150, 135]).some((l) => /fading/i.test(l)));
  assert.ok(heard([601, 130, 120], [90, 225, 150], [25, 185, 150]).some((l) => /fading/i.test(l)), 'without the stop it is said');
});

test('Q: my strap was silent for most of the interval. Go harder next time? Not on a peak nobody read', () => {
  const second = (hr) => heard([601, 130, 120], [40, 220, 149], [140, 220, hr], [185, 90, 120]).filter((l) => /^Go\./.test(l)).at(-1);
  assert.match(second(150), /A bit harder/);
  assert.doesNotMatch(second(null), /harder/);
});

test('Q: what is that 10000 beside "Interval 1"? Nothing: short of room it says 1 of 5', () => {
  const m = { reps: 5, repsDone: 0, now: { kind: 'work' } };
  assert.match(repTicks(m, 0, 0, 100), /ss-tick/);
  assert.match(repTicks(m, 0, 0, 45), />1 of 5</);
});
