/**
 * F-72, F-73, F-74. Round 12 (held-out ease 5.0 against a bar of 6): the screens riders found
 * hardest shared two causes, a question the screen left unanswered without
 * saying so, and an answer that sat inside a paragraph or after other numbers.
 * Q1 "Did I fade, and which ones missed?" The workout summary opens with a bar per interval, each with its verdict.
 * Q2 "Was today better than last time?" Always answered: the intervals both rides did, or that this is the first.
 * Q3 "I've been away: how long, and am I losing fitness?" Past rides opens with the weeks since the last ride.
 * Q4 "I'm over: what do I do?" Out of the band, the minute's voice line leads with the fix (P-351).
 * Q5 "The watts went blank: am I still riding?" The lost-signal line opens with "Keep riding".
 * Q7 "Was it hard, and will I be all right tomorrow?" The closing voice line says both.
 * Q6 The text blind riders read is the page's: closed folds listed last (P-343), and Overview on a live ride with --page.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { repBarsHtml, MAX_BARS } from '../../src/rep-bars.js';
import { lastRunOf, againstLast, lastTimeText } from '../../src/last-time.js';
import { rideSummary, closingTomorrow } from '../../src/summary.js';
import { gapText } from '../../src/trend.js';
import { closingLine } from '../../src/bookends.js';
import { PLANS } from '../../src/plan.js';
import { Coach } from '../../src/coach.js';
import { minuteCue } from '../../src/cue.js';
import { lossLine } from '../../src/spotlight.js';
import { splitFolds, foldsText } from '../../tools/ux-eval/text.mjs';
import { summaryScreen, startScreen, liveScreen } from '../../tools/ux-eval/screens.mjs';

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 18, 23);
const band = [212, 240];
const reps = (ws) => ws.map((watts) => ({ watts, band }));

test('F-73 Q1 a workout summary shows each interval as a bar with its watts and verdict, before the sentence', () => {
  const { screen } = summaryScreen({ ride: 'workout', fade: 0.045 });
  const at = (re) => screen.split('\n').findIndex((l) => re.test(l));
  assert.ok(at(/1 ✓ hit.*5 short/) > 0, screen.slice(0, 700));
  assert.ok(at(/5 short/) < at(/^Workout: /), 'the bars come first');
  assert.ok(at(/^Workout: /) < at(/Not on the screen/), 'and neither is folded');
});

test('Q1 the verdict under a bar is a word as well as a colour, near misses included', () => {
  const html = repBarsHtml(reps([226, 211, 200, 241, 260]));
  assert.deepEqual([...html.matchAll(/class="rb-v"[^>]*>([^<]*)</g)].map((m) => m[1]), ['1 ✓ hit', '2 near', '3 short', '4 near', '5 over']);
  assert.deepEqual([...html.matchAll(/rb-bar" data-ok="(\w+)"/g)].map((m) => m[1]), ['true', 'false', 'false', 'false', 'false']);
});

test('Q1 one interval, too many for a phone, or none: the sentence says it instead', () => {
  assert.equal(repBarsHtml(reps([226])), '');
  assert.equal(repBarsHtml([]), '');
  assert.equal(repBarsHtml(undefined), ''); // a ride saved before the bars
  assert.notEqual(repBarsHtml(reps(Array(MAX_BARS).fill(226))), '');
  assert.equal(repBarsHtml(reps(Array(MAX_BARS + 1).fill(226))), '');
});

test('Q1 last time is a mark only when every bar has one', () => {
  assert.equal((repBarsHtml(reps([226, 220]), [220, 219]).match(/rb-last/g) ?? []).length, 2);
  assert.match(repBarsHtml(reps([226, 220]), [220, 219]), /the thin line is last time/);
  assert.doesNotMatch(repBarsHtml(reps([226, 220]), [220, 219, 218]), /rb-last|last time/);
});

test('F-72 Q2 a workout stopped early compares the intervals both rides did', () => {
  const past = [{ at: 1000, plan: 'A', intervals: [220, 219, 218, 210, 200] }];
  const c = lastRunOf({ plan: 'A', intervals: [226, 225, 224] }, past);
  assert.equal(c.of, 3);
  assert.equal(againstLast(c, 'Dec 8'), 'Over the first 3, 6 W more per interval than last time (Dec 8).');
  assert.match(lastTimeText(c, 'UTC'), /, first 3\): 220, 219, 218 W\. Today: 226, 225, 224 W, 6 W more on average\.$/);
  // and a full run after a short one compares what the short one had
  assert.equal(lastRunOf({ plan: 'A', intervals: [226, 225, 224] }, [{ at: 1, plan: 'A', intervals: [226] }]).of, 1);
  assert.equal(againstLast({ avgDiff: 0, of: 1 }, 'Dec 8'), 'Over the first interval, the same as last time (Dec 8).');
  assert.equal(againstLast({ avgDiff: -4, of: 1 }, 'Dec 8'), 'Over the first interval, 4 W less than last time (Dec 8).');
});

test('Q2 a full run of the workout still wins over a newer short one', () => {
  const past = [{ at: 1000, plan: 'A', intervals: [220, 219] }, { at: 2000, plan: 'A', intervals: [240] }];
  const c = lastRunOf({ plan: 'A', intervals: [226, 225] }, past);
  assert.deepEqual([c.at, c.of], [1000, undefined]);
});

test('Q2 a first run says so, and a ride with no workout says nothing', () => {
  assert.deepEqual(lastRunOf({ plan: 'A', intervals: [226] }, [{ at: 1, plan: 'B', intervals: [226] }]), { first: true });
  assert.match(againstLast({ first: true }, ''), /^First time on this workout, so there is no last time/);
  assert.equal(lastTimeText({ first: true }), '');
  assert.equal(lastRunOf({ plan: null, intervals: [] }, []), null);
});

test('F-74 Q3 past rides says how long the break was, from a week, and what a break does from two', () => {
  const at = (days) => gapText([{ id: NOW - days * DAY }, { id: NOW - (days + 3) * DAY }], NOW, 'America/Chicago');
  assert.equal(at(6), '');
  assert.equal(at(7), '1 week since your last ride here (Fri, Dec 11).');
  assert.equal(at(13), '1 week since your last ride here (Sat, Dec 5).');
  assert.match(at(14), /^2 weeks since your last ride here \(Fri, Dec 4\)\. Start back easy, like the 30 min recovery spin: .*highly trained athletes.*4 weeks, Mujika and Padilla\)\.$/);
  assert.equal(gapText([], NOW), '');
});

/** Ride a coach at fixed readings for some seconds. */
const ride = (coach, sec, live) => { for (let s = 1; s <= sec; s++) coach.update(s * 1000, live); };

test('Q4 well out of the band, the voice says the fix before the numbers', () => {
  const live = { hr: 156, watts: 210, rpm: 88, mph: null };
  const c = new Coach({ mode: 'power', low: 155, high: 180 });
  ride(c, 5, live);
  assert.equal(minuteCue(live, c), 'Ease under 180 watts. Heart rate 156. 210 watts. Cadence 88.');
  const low = { ...live, watts: 120 };
  const d = new Coach({ mode: 'power', low: 155, high: 180 });
  ride(d, 5, low);
  assert.equal(minuteCue(low, d), 'Push above 155 watts. Heart rate 156. 120 watts. Cadence 88.');
});

test('Q4 in the band or already told, the numbers come first; a near miss leads with the side alone', () => {
  const at = (watts) => {
    const live = { hr: 156, watts, rpm: 88, mph: null };
    const c = new Coach({ mode: 'power', low: 155, high: 180 });
    ride(c, 5, live);
    return minuteCue(live, c);
  };
  assert.equal(at(170), 'Heart rate 156. 170 watts. Cadence 88. Power in your band.');
  assert.equal(at(187), 'Power over your band. Heart rate 156. 187 watts. Cadence 88.');
  assert.match(at(188), /^Ease under 180 watts\. /);
  const live = { hr: 156, watts: 210, rpm: 88, mph: null };
  const c = new Coach({ mode: 'power', low: 155, high: 180 });
  ride(c, 50, live);
  assert.equal(c.corrected, true);
  assert.doesNotMatch(minuteCue(live, c), /Ease under|over your band/);
});

test('Q4 one hard stroke is not out of the band: the fix waits for a few seconds of it', () => {
  const c = new Coach({ mode: 'power', low: 155, high: 180 });
  const easy = { hr: 150, watts: 168, rpm: 88, mph: null };
  const spike = { ...easy, watts: 215 };
  ride(c, 10, easy);
  c.update(11000, spike);
  assert.equal(c.zone, 'above');
  assert.doesNotMatch(minuteCue(spike, c), /Ease under/);
  for (let s = 12; s <= 17; s++) c.update(s * 1000, spike);
  assert.match(minuteCue(spike, c), /^Ease under 180 watts\. /);
});

test('Q4 a lost sensor or heart rate near max keeps its own line', () => {
  const live = { hr: 156, watts: 210, rpm: 88, mph: null };
  const c = new Coach({ mode: 'power', low: 155, high: 180 });
  ride(c, 5, live);
  assert.match(minuteCue(live, c, { say: 'Ride by feel now' }), /No power signal\. Ride by feel now\.$/);
  c.hot = { kind: 'ease', hr: 186, over: false, to: { say: 'ease to about 110 watts' } };
  assert.doesNotMatch(minuteCue(live, c), /^Ease under/);
});

test('Q4 a fix the minute line said is not said again by the coach seconds later', () => {
  const live = { hr: 150, watts: 210, rpm: 88, mph: null };
  const said = (tell) => {
    const c = new Coach({ mode: 'power', low: 155, high: 180 });
    ride(c, 10, live);
    if (tell) c.told(minuteCue(live, c));
    const out = [];
    for (let s = 11; s <= 30; s++) { const { cue } = c.update(s * 1000, live); if (cue) out.push(cue); }
    return out.length;
  };
  assert.equal(said(false), 1);
  assert.equal(said(true), 0);
  const near = new Coach({ mode: 'power', low: 155, high: 180 });
  ride(near, 10, { ...live, watts: 183 });
  near.told(minuteCue({ ...live, watts: 183 }, near));
  assert.equal(near.corrected, false, 'a near miss was no correction');
});

test('Q4 after near max lets go, over the band still hears the fix; under it, no push', () => {
  const c = new Coach({ mode: 'power', low: 155, high: 180 });
  const live = { hr: 150, watts: 210, rpm: 88, mph: null };
  ride(c, 6, live);
  c.pushHeld = 'power:155-180';
  assert.match(c.outLine(), /^Ease under/);
  c.zone = 'below';
  assert.equal(c.outLine(), '');
});

test('Q1 a workout coached by heart rate is not drawn against a watts target', () => {
  const base = { samples: [], np: 190, movingMs: 2820000, ftp: 200, maxHr: 190, free: false, planName: '5 × 3 min VO2', checks: reps([190, 190, 190]), intervals: [190, 190, 190] };
  assert.equal(rideSummary({ ...base, pacedBy: 'hr' }).reps.length, 0);
  assert.equal(rideSummary(base).reps.length, 3);
  assert.match(readFileSync(new URL('../../src/app.js', import.meta.url), 'utf8'), /pacedBy: coach\.mode/);
});

test('Q1 the watts sit above last time\'s mark, never under it', () => {
  const html = repBarsHtml(reps([226, 226]), [250, 226]);
  const y = (re) => Number(re.exec(html)[1]);
  assert.ok(y(/class="rb-w"[^>]* y="([\d.]+)"/) < y(/class="rb-last"[^>]* y="([\d.]+)"/));
  assert.match(html, /aria-label="Interval 1: 226 W, on target, last time 250 W\./);
  assert.match(repBarsHtml(reps([211, 241])), /211 W, just under target\. Interval 2: 241 W, just over target\./);
});

test('Q2 an earlier run with no interval watts is not called a first time', () => {
  const c = lastRunOf({ plan: 'A', intervals: [226] }, [{ at: 1, plan: 'A', intervals: [] }]);
  assert.match(againstLast(c, ''), /^Your earlier run of this workout saved no interval watts/);
});

test('Q7 a strap-only ride hears tomorrow too, and doubtful numbers hear that instead of a promise', () => {
  assert.match(summaryScreen({ ride: 'strap' }).heard[0], /Most riders recover by tomorrow\./);
  const ok = { tss: 200, trust: [], loadCheck: null };
  assert.equal(closingTomorrow(ok), 'some tiredness tomorrow, gone in 2 days');
  assert.equal(closingTomorrow({ ...ok, trust: [{ kind: 'ftp', text: 'x' }] }), 'check the numbers on screen first');
  assert.equal(closingTomorrow({ tss: null, hrLoad: null, trust: [] }), null);
});

test('Q5 losing the coached signal opens with "Keep riding"', () => {
  assert.match(lossLine('power', 'lost', { mode: 'power', planned: true }).say, /^Keep riding, power signal lost\. .* Steps still change on time\.$/);
});

test('Q7 "How hard was it, and will I be all right tomorrow?" is answered by voice as the summary opens', () => {
  assert.equal(closingLine('Moderate ride', 'most riders recover by tomorrow'), 'Ride done. Moderate ride. Most riders recover by tomorrow. Your summary is ready.');
  assert.equal(closingLine('Hard ride', null), 'Ride done. Hard ride. Your summary is ready.'); // no load, no promise
  assert.equal(closingLine(null, 'most riders recover by tomorrow'), 'Ride done. Your summary is ready.');
  const { screen, heard } = summaryScreen({ ride: 'steady' });
  assert.match(heard[0], /Moderate ride.*Most riders recover by tomorrow\./);
  assert.match(screen, /Most riders recover by tomorrow\./, 'the same words on screen');
});

test('the recovery spin the break line names is a workout the app has', () => {
  assert.equal(PLANS.recovery.name, '30 min recovery spin');
});

test('Q6 a closed fold is listed last, an open one stays in place', () => {
  const { shown, folds } = splitFolds('<p>a</p><details class="x"><summary>More</summary><p>b</p></details><details open><summary>Now</summary><p>c</p></details>');
  assert.match(shown, /<summary>More<\/summary><\/details>/);
  assert.match(shown, /<p>c<\/p>/);
  assert.deepEqual(folds, [{ label: 'More', text: 'b' }]);
  assert.match(foldsText(folds), /\[Not on the screen until tapped open\]\n▸ More\nb$/);
  assert.equal(foldsText([]), '');
});

test('Q6 the start screen shows the picked workout alone, the rest behind Change', () => {
  const [on, off] = startScreen({ hr: 'live' }).screen.split('[Not on the screen until tapped open]');
  assert.equal((on.match(/ · one steady effort| · load \d+/g) ?? []).length, 1);
  assert.match(on, /\[button: Change\]/);
  assert.ok((off.match(/\[card/g) ?? []).length >= 7);
});

test('Q6 a live ride reads as Overview, as the page draws it, on a step, a free ride and with a lost sensor', () => {
  const page = (o) => liveScreen({ glance: true, ...o }).screen;
  const step = page({ plan: 'threshold', at: 625 });
  assert.match(step, /\u2039 Overview \u203a/);
  assert.doesNotMatch(step, /\[Main panel\]|Check:|Bars/);
  for (const said of [/Interval 1 {3}190\u2013210 W\n7:35 left/, /Next: Rest {3}4 min {3}under 110 W/, /10:25 of 52:00/]) assert.match(step, said);
  // what only the picture says is read off the drawing's own marks
  assert.match(step, /\(power strip, 7 zones: Z\d is lit, with your mark in it, (inside|short of|past) the cyan stretch/);
  assert.match(step, /ticks beside the step's name: 0 filled, 1 lit, 2 hollow/);
  const late = page({ plan: 'threshold', at: 625, persona: 'lagger' });
  assert.match(late, /Push \+\d+ W/);
  assert.match(late, /power strip[^)]*short of the cyan stretch/, 'the words and the mark agree');

  const free = page({ plan: 'steady', at: 300 });
  assert.match(free, /\u2039 Overview \u203a/);
  assert.match(free, /\[button: \u00b1\]/);
  assert.match(free, /5:00 ride time/);
  assert.match(page({ plan: 'threshold', at: 700, drop: { power: 650 } }), /-- {3}pedals lost/);
  assert.match(liveScreen({ plan: 'threshold', at: 625 }).screen, /\[Main panel\]/, 'the frozen bank still reads the panels its keys were written against');
});

test('F-75 the zone of the number I am coached by stands beside it on Overview, by power and by heart rate', () => {
  for (const [mode, name] of [['power', 'power'], ['hr', 'heart rate']]) {
    const { screen } = liveScreen({ glance: true, plan: 'threshold', mode, at: 1000 });
    const lit = new RegExp(`\\(${name} strip, \\d zones: (Z\\d) is lit`).exec(screen)?.[1];
    assert.ok(lit, screen);
    const own = screen.slice(screen.indexOf(mode === 'hr' ? 'heart bpm' : 'power W'), screen.indexOf('Interval 1'));
    assert.match(own, new RegExp(`(^|\\n)${lit}\\n\\d+ .*On target`), 'over what to do, beside the number');
  }
});

test('Q6 a friend on the ride is a swipe away in Riders, and one ride\'s text never carries into the next', () => {
  const page = (o) => liveScreen({ glance: true, ...o }).screen;
  const alone = page({ plan: 'tempo', at: 900 });
  const [now, away] = page({ plan: 'tempo', at: 900, partner: { name: 'Jo', ftp: 160 } }).split('[Not on the screen until tapped open]');
  assert.doesNotMatch(now, /Jo/);
  assert.match(away, /Riders, another view: swipe to it\n[\s\S]*\nJo /);
  assert.equal(page({ plan: 'tempo', at: 900 }), alone);
});

test('Q6 the page carries what the text claims: the gap line, the sheet, both filled by app.js', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../../src/app.js', import.meta.url), 'utf8');
  assert.match(html, /id="history-gap"[^>]*hidden/);
  assert.match(html, /href="reps\.css"/);
  assert.match(app, /\$\('history-gap'\)\.textContent = gap/);
  assert.match(app, /minuteCue\(live, coach, lostFallback\);\s+if \(voice\.say\(line, 'info'\)\) coach\.told\(line\)/);
});
