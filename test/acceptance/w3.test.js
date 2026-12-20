/**
 * W3 first run: a new rider's questions on the way from opening the app to
 * riding, each with its answer key, checked against the words the start
 * screens really show (the same pure functions the page paints with).
 *
 * Rider: has never used a power meter and doesn't know their FTP.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numbersLine, ownNumbers, rowView, readiness } from '../../src/preflight.js';
import { goLine, wordsKey } from '../../src/start-steps.js';
import { PLANS } from '../../src/plan.js';

const store = (obj) => ({ getItem: (k) => (k in obj ? obj[k] : null) });
const fresh = store({});

test('Q1 "Which numbers will the coach use, and are they mine?" A new rider is told they are starting guesses', () => {
  const own = ownNumbers(fresh);
  assert.deepEqual(own, { power: false, hr: false });
  const line = numbersLine({ ftp: 200, maxHr: 190, mode: 'power', own });
  assert.match(line, /FTP 200 W/);
  assert.match(line, /max heart rate 190/);
  assert.match(line, /starting guess/i);
});

test('Q2 "What do I put for FTP if I don\'t know it?" The start screen says what FTP is and how to get one', () => {
  const line = numbersLine({ ftp: 200, maxHr: 190, mode: 'power', own: { power: false, hr: false } });
  assert.match(line, /power you can hold for about an hour/);
  // answer key (sources.js 'ftp-estimate'): from your rides, or 95% of a hard 20 minutes; or keep the guess
  assert.match(line, /Garmin|intervals\.icu/);
  assert.match(line, /20 minutes/);
  assert.match(line, /keep the guess/i);
});

test('Q2b numbers the rider set read as theirs, with no guess warning', () => {
  const own = ownNumbers(store({ 'ride-coach:coach': JSON.stringify({ anchors: { power: 250, hr: 185 }, anchorsAt: {} }) }));
  assert.deepEqual(own, { power: true, hr: true });
  const stamped = ownNumbers(store({ 'ride-coach:coach': JSON.stringify({ anchors: { power: 200, hr: 190 }, anchorsAt: { power: 1 } }) }));
  assert.deepEqual(stamped, { power: true, hr: false });
  const line = numbersLine({ ftp: 250, maxHr: 185, mode: 'power', own });
  assert.doesNotMatch(line, /guess/i);
  assert.match(line, /FTP 250 W/);
});

test('Q3 "What do FTP, load and Z3/Z4/Z5 on these cards mean?" Every term on a card is in the key under them', () => {
  const key = wordsKey().replace(/<[^>]+>/g, ' ');
  assert.match(key, /FTP[^.]*power you can hold for about an hour/);
  assert.match(key, /an hour at FTP scores 100/i);
  const terms = new Set();
  for (const p of Object.values(PLANS)) {
    for (const z of `${p.name} ${p.blurb}`.match(/Z\d/g) ?? []) terms.add(z);
    for (const w of ['tempo', 'sweet spot', 'threshold', 'VO2']) if (`${p.name} ${p.blurb}`.toLowerCase().includes(w.toLowerCase())) terms.add(w);
  }
  assert.ok(terms.size >= 6, `found ${[...terms]}`);
  for (const t of terms) assert.ok(key.toLowerCase().includes(t.toLowerCase()), `key explains ${t}`);
});

test('Q4 "What am I about to ride, on which number?" Step 3 names the number the coach really uses', () => {
  const hr = goLine({ plan: PLANS.steady, mode: 'hr', ftp: 200, maxHr: 190, own: { power: false, hr: false } });
  assert.match(hr, /heart rate/);
  assert.match(hr, /190/);
  assert.doesNotMatch(hr, /FTP/);
  assert.match(hr, /guess/);
  const pw = goLine({ plan: PLANS.vo2, mode: 'power', ftp: 250, maxHr: 185, own: { power: true, hr: true } });
  assert.match(pw, /FTP 250 W/);
  assert.doesNotMatch(pw, /guess/);
});
test('Q5 "My phone says Unavailable. Can I still try it?" The hint points to Show me a ride', () => {
  const v = rowView('hr', 'nobt');
  assert.match(v.hint, /Chrome on Android/);
  assert.match(v.hint, /Show me a ride/);
});

test('Q6 "I have no sensors with me. How do I see a ride?" Step 1 points to Show me a ride while nothing is connected', () => {
  const r = readiness({ hr: 'off', power: 'off', speed: 'off' });
  assert.match(r.summary, /Show me a ride/);
  // once one sensor is live, the rider is pairing: say progress, not the practice ride
  assert.doesNotMatch(readiness({ hr: 'live', power: 'off', speed: 'off' }).summary, /Show me/);
});

test('Q7 "Steady says an effort I set. What will it hold me to, and how do I change it?" Step 3 says the band and the control', () => {
  const line = goLine({ plan: PLANS.steady, mode: 'hr', ftp: 200, maxHr: 190, own: { power: false, hr: false }, band: { low: 145, high: 160 } });
  assert.match(line, /heart rate 145 to 160 bpm/);
  assert.match(line, /\+1%/);
  const pw = goLine({ plan: PLANS.steady, mode: 'power', ftp: 200, maxHr: 190, own: { power: true, hr: true }, band: { low: 140, high: 170 } });
  assert.match(pw, /power 140 to 170 W/);
  // a workout sets its own targets step by step, so no fixed band is promised
  assert.doesNotMatch(goLine({ plan: PLANS.vo2, mode: 'power', ftp: 200, maxHr: 190, own: { power: true, hr: true }, band: { low: 140, high: 170 } }), /140 to 170/);
});

// ---- Round 8 (F-23, F-41, F-25, F-33): one first question, then the setup ----
import { guessNote } from '../../src/preflight.js';
import { entryOf, cardFeel } from '../../src/start-steps.js';
import { startScreen } from '../../tools/ux-eval/screens.mjs';

const at = (screen, re) => screen.search(re);

test('Q8 "I just opened it. What do I do first?" (F-23) A first visit asks one question with two answers, and the setup waits', () => {
  assert.equal(entryOf({ choice: null, known: false, own: false }), 'choose');
  const s = startScreen({ profile: 'new' }).screen;
  assert.match(s, /What would you like to do\?/);
  assert.match(s, /\[button: Show me a ride[^\n]*no sensors or bike/i);
  assert.match(s, /\[button: Set up my bike[^\n]*strap[^\n]*spin the cranks[^\n]*tap/i);
  assert.ok(at(s, /Show me a ride/) < at(s, /Set up my bike/), 'the demo path comes first');
  // the setup itself (sensor rows, workout cards, the start button) is behind "Set up my bike"
  assert.doesNotMatch(s, /\[button: Heart rate strap/);
  assert.doesNotMatch(s, /\[card/);
  assert.doesNotMatch(s, /\[button: Start /);
});

test('Q9 "I ride most days. How fast can I start the same ride?" (F-23) A returning rider gets Start first: one tap', () => {
  assert.equal(entryOf({ choice: null, known: true, own: false }), 'ride');
  assert.equal(entryOf({ choice: 'setup', known: false, own: false }), 'setup');
  assert.equal(entryOf({ choice: null, known: false, own: true }), 'setup');
  const s = startScreen({ hr: 'live', power: 'live', profile: 'owner', plan: 'threshold' }).screen;
  assert.doesNotMatch(s, /What would you like to do/);
  const start = at(s, /\[button: Start ride\]/);
  assert.ok(start > 0, 'Start ride shows');
  assert.ok(start < at(s, /\[button: Heart rate strap/) && start < at(s, /\[card/), 'before the sensor rows and the cards');
  assert.ok(at(s, /3 × 8 min threshold/) < start, 'the ride it will start is named above it');
});

test('Q10 "It says Start without power. Why, and what do I do?" (F-41) The button says the pedals are asleep and to spin the cranks', () => {
  const quiet = readiness({ hr: 'live', power: 'quiet', speed: 'off' });
  assert.match(quiet.start, /^Start without power · /);
  assert.match(quiet.start, /asleep/i);
  assert.match(quiet.start, /spin the cranks/i);
  // F-61: pedals not connected at all is a strap-only rider, so the button says what the ride uses (f61.test.js)
  assert.equal(readiness({ hr: 'live', power: 'off', speed: 'off' }).start, 'Start with heart rate only');
  assert.match(readiness({ hr: 'quiet', power: 'live' }).start, /^Start without heart rate · [^·]*(strap|pads)/i);
  // watts arrive: the button turns into plain Start ride
  assert.equal(readiness({ hr: 'live', power: 'live', speed: 'off' }).start, 'Start ride');
  const s = startScreen({ hr: 'live', power: 'quiet', profile: 'new' }).screen;
  // F-48: what the ride coaches by sits on its own line by the sensors; the button gives the fix
  assert.match(s, /\[button: Start without power · Pedals asleep[^\]]*spin the cranks/i);
});

test('Q11 "Are 200 W and 190 mine?" (F-25) A short guess note sits beside Start, with a way to set them', () => {
  const g = guessNote({ ftp: 200, maxHr: 190, own: { power: false, hr: false } });
  assert.match(g, /FTP 200 W/);
  assert.match(g, /max heart rate 190/);
  assert.match(g, /starting guesses/);
  assert.ok(g.length <= 110, `short: ${g.length} chars`);
  assert.match(guessNote({ ftp: 250, maxHr: 190, own: { power: true, hr: false } }), /^Max heart rate 190 is a starting guess/);
  assert.equal(guessNote({ ftp: 250, maxHr: 185, own: { power: true, hr: true } }), 'Your numbers: FTP 250 W, max heart rate 185.');
  const s = startScreen({ hr: 'live', power: 'live', profile: 'new' }).screen;
  const start = s.indexOf('[button: Start ride]');
  const note = s.indexOf('are starting guesses');
  assert.ok(start > 0 && note > start && note - start < 80, 'right under the start button');
  assert.match(s.slice(note, note + 120), /\[button: Set my numbers\]/);
});

test('Q12 "Which workout did I pick, and how hard is each?" (F-33) The picked card is marked; every card has a load and a difficulty word', () => {
  assert.equal(cardFeel(PLANS.steady), 'any effort');
  assert.equal(cardFeel(PLANS.tempo), 'moderate'); // Z3 work: Coggan's effort 3-4 of 10
  assert.equal(cardFeel(PLANS.threshold), 'hard'); // Z4: 4-5 of 10
  assert.equal(cardFeel(PLANS.vo2), 'very hard'); // Z5: 6-7 of 10
  const s = startScreen({ hr: 'live', power: 'live', profile: 'new' }).screen;
  const cards = s.split('\n').filter((l) => l.startsWith('[card'));
  assert.equal(cards.length, Object.keys(PLANS).length);
  assert.equal(cards.filter((l) => /^\[card, picked ✓:/.test(l)).length, 1, 'exactly one picked');
  assert.match(cards.find((l) => /picked/.test(l)), /Steady/);
  // P-345: the difficulty word follows the card's top zone ("top Z5, very hard")
  for (const l of cards.slice(1)) assert.match(l, /min · load \d+ · top Z\d, (easy|moderate|hard|very hard)/);
  assert.match(s, /5 × 3 min VO2 · 47 min · load 48 · top Z5, very hard/);
});
