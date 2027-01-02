/**
 * W3 first run: a new rider's questions on the way from opening the app to
 * riding, each with its answer key, checked against the words the start
 * screens really show (the same pure functions the page paints with).
 *
 * Rider: has never used a power meter and doesn't know their FTP.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numbersLine, ownNumbers, rowView, readiness } from '../../src/preflight.ts';
import { targetLine, wordsKey } from '../../src/start-steps.ts';
import { PLANS } from '../../src/plan.ts';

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
  // answer key (sources.ts 'ftp-estimate'): from your rides, or 95% of a hard 20 minutes; or keep the guess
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
  const terms = new Set<string>();
  for (const p of Object.values(PLANS)) {
    for (const z of `${p.name} ${p.blurb}`.match(/Z\d/g) ?? []) terms.add(z);
    for (const w of ['tempo', 'sweet spot', 'threshold', 'VO2']) if (`${p.name} ${p.blurb}`.toLowerCase().includes(w.toLowerCase())) terms.add(w);
  }
  assert.ok(terms.size >= 6, `found ${[...terms]}`);
  for (const t of terms) assert.ok(key.toLowerCase().includes(t.toLowerCase()), `key explains ${t}`);
});

test('Q4 "What will it ask of me, resting on which number?" One line under the workout says both, and opens the second', () => {
  const own = { power: true, hr: true };
  const pw = targetLine({ plan: PLANS.vo2, mode: 'power', ftp: 250, maxHr: 185, own });
  assert.deepEqual(pw, { main: 'Efforts at 265\u2013300 W', from: 'From your FTP, 250 W', page: 'curve', at: 'rests' });
  assert.equal(targetLine({ plan: PLANS.vo2, mode: 'power', ftp: 186, maxHr: 185, own, eased: 200 }).from, 'Eased after your break: FTP 186 W, was 200');
  assert.equal(targetLine({ plan: PLANS.vo2, mode: 'power', ftp: 200, maxHr: 190, own: { power: false, hr: false } }).from, 'From a guess: FTP 200 W');
  const one = targetLine({ plan: PLANS.endurance, mode: 'power', ftp: 200, maxHr: 190, own });
  assert.equal(one.main, 'Hold 120\u2013144 W', 'one block is held, not repeated');
  const hr = targetLine({ plan: PLANS.threshold, mode: 'hr', ftp: 200, maxHr: 190, own: { power: false, hr: false } });
  assert.match(hr.main, /^Efforts at \d+\u2013\d+ bpm$/);
  assert.deepEqual([hr.from, hr.page, hr.at], ['From a guess: max heart rate 190', 'prefs', 'max-hr']);
  assert.equal(targetLine({ plan: PLANS.threshold, mode: 'hr', ftp: 200, maxHr: 190, own, lthr: 165 }).from, 'From your threshold heart rate, 165');
  // short intervals can't be steered by a heart that takes 90 s to answer
  assert.match(targetLine({ plan: PLANS.vo2, mode: 'hr', ftp: 200, maxHr: 190, own }).main, /^Go by feel, up to \d+ bpm$/);
});
test('Q5 "My phone says Unavailable. Can I still try it?" The hint points to the demo', () => {
  const v = rowView('hr', 'nobt');
  assert.match(v.hint, /Chrome on Android/);
  assert.match(v.hint, /demo works on any phone/);
});

test('Q6 "I have no sensors with me. How do I see a ride?" The preflight points to the demo, unless this phone knows a sensor', () => {
  const r = readiness({ hr: 'off', power: 'off', speed: 'off' });
  assert.match(r.summary, /See a demo/);
  assert.equal(readiness({ hr: 'off', power: 'off', speed: 'off' }, { known: true }).summary, '0 of 2 ready');
  // once one sensor is live, the rider is pairing: say progress, not the practice ride
  assert.doesNotMatch(readiness({ hr: 'live', power: 'off', speed: 'off' }).summary, /demo/);
});

// ---- Round 8 (F-23, F-41, F-25, F-33): one first question, then the setup ----
import { guessNote } from '../../src/preflight.ts';
import { entryOf, cardFeel } from '../../src/start-steps.ts';
import { startScreen } from '../../tools/ux-eval/screens.mts';

const at = (screen, re) => screen.search(re);

test('Q8 "I just opened it. What do I do first?" (F-23) A first visit asks one question with two answers, and the setup waits', () => {
  assert.equal(entryOf({ choice: null, known: false, own: false }), 'choose');
  const s = startScreen({ profile: 'new' }).screen;
  assert.match(s, /What would you like to do\?/);
  assert.match(s, /\[button: Show me a ride[^\n]*no sensors or bike/i);
  assert.match(s, /\[button: Set up my bike[^\n]*strap[^\n]*spin the cranks[^\n]*tap/i);
  assert.ok(at(s, /Set up my bike/) < at(s, /Show me a ride/), 'riding comes first; the demo is there for whoever has no bike (ADR 0057)');
  // the setup itself (sensor rows, workout cards, the start button) is behind "Set up my bike"
  assert.doesNotMatch(s, /\[button: Heart rate strap/);
  assert.doesNotMatch(s, /\[card/);
  assert.doesNotMatch(s, /\[button: Start /);
});

test('Q9 "I ride most days. How fast can I start the same ride?" (F-23) A returning rider is one tap away, with the ride named above it', () => {
  assert.equal(entryOf({ choice: null, known: true, own: false }), 'ride');
  assert.equal(entryOf({ choice: 'setup', known: false, own: false }), 'setup');
  assert.equal(entryOf({ choice: null, known: false, own: true }), 'setup');
  const s = startScreen({ hr: 'live', power: 'live', profile: 'owner', plan: 'threshold' }).screen;
  assert.doesNotMatch(s, /What would you like to do/);
  const start = at(s, /\[button: Start ride\]/);
  assert.ok(start > 0, 'Start ride shows');
  assert.ok(start < at(s, /\[Not on the screen/), 'on the screen itself; it holds the foot of it (start-pages.css), whatever is open above');
  assert.ok(at(s, /3 × 8 min threshold/) < start, 'the ride it will start is named above it');
});

test('Q10 "It says Start without power. Why, and what do I do?" (F-41) The button says the pedals are asleep and to spin the cranks', () => {
  const quiet = readiness({ hr: 'live', power: 'quiet', speed: 'off' });
  assert.match(quiet.start, /^Start without power · /);
  assert.match(quiet.start, /asleep/i);
  assert.match(quiet.start, /spin the cranks/i);
  // F-61: pedals not connected at all is a strap-only rider, so the button says what the ride uses (f61.test.ts)
  assert.equal(readiness({ hr: 'live', power: 'off', speed: 'off' }).start, 'Start with heart rate only');
  assert.match(readiness({ hr: 'quiet', power: 'live' }).start, /^Start without heart rate · [^·]*(strap|pads)/i);
  // watts arrive: the button turns into plain Start ride
  assert.equal(readiness({ hr: 'live', power: 'live', speed: 'off' }).start, 'Start ride');
  const s = startScreen({ hr: 'live', power: 'quiet', profile: 'new' }).screen;
  // F-48: what the ride coaches by sits on its own line by the sensors; the button gives the fix
  assert.match(s, /\[button: Start without power · Pedals asleep[^\]]*spin the cranks/i);
});

test('Q11 "Are 200 W and 190 mine?" (F-25) The preflight says so while they are guesses, with the way to set them, and nothing after', () => {
  const g = guessNote({ ftp: 200, maxHr: 190, own: { power: false, hr: false } });
  assert.equal(g, 'FTP 200 W and max heart rate 190 are guesses');
  assert.equal(guessNote({ ftp: 250, maxHr: 190, own: { power: true, hr: false } }), 'Max heart rate 190 is a guess');
  assert.equal(guessNote({ ftp: 250, maxHr: 185, own: { power: true, hr: true } }), '');
  assert.match(startScreen({ hr: 'live', power: 'live', profile: 'new' }).screen, /are guesses \[button: Set them\]/);
  assert.doesNotMatch(startScreen({ hr: 'live', power: 'live', profile: 'owner' }).screen.split('[Not on the screen')[0], /guess/);
});

test('Q12 "Which workout did I pick, and how hard is each?" (F-33) The picked card is marked; every card has a load and a difficulty word', () => {
  assert.equal(cardFeel(PLANS.steady), 'one steady effort');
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
