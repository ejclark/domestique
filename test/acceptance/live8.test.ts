/**
 * Live ride and voice, round 7 expert and held-out findings (F-35, F-36, F-40,
 * F-38, F-6, F-22): each rider question with its answer key, rendered through
 * the blind-rider screen builder (tools/ux-eval/screens.mts) so the prompt a
 * rider reads is what's checked, and the app's own surfaces where the prompt
 * can't show it (font size, the effort control's words).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen } from '../../tools/ux-eval/screens.mts';
import { replay } from '../../tools/replay/replay.mts';
import { zoneBarsSvg } from '../../src/zone-bars.ts';
import { TraceView } from '../../src/trace.ts';
import { Plan, PLANS } from '../../src/plan.ts';
import { hotHeart, easeTarget } from '../../src/heart-guard.ts';
import { correctionText } from '../../src/coach.ts';
import { effortBandText } from '../../src/coach-ui.ts';
import { stopNote } from '../../src/ride-bar.ts';
import { HOLD_MS, holdLabel, holdWords } from '../../src/kit/hold/end.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const main = (screen) => screen.slice(screen.indexOf('[Main panel]'), screen.indexOf('[Effort control]'));
const line = (screen, k) => screen.split('\n').find((l) => l.startsWith(k)) ?? '';
const anchors = { hr: 190, lthr: 173, power: 200 };

// F-35 "Fading in a threshold block, heart rate 189 of 190, told to ease off: to what?"
// Key: ease to about 150 W (the top of zone 2 on a 200 W FTP); nothing still shows the 190–210 W band.
test('F-35: near max, every surface says ease to about 150 W and none shows the interval band', () => {
  const { screen } = liveScreen({ plan: 'threshold', at: 1050, persona: 'fader', heart: { hrShift: 30, from: 980 } });
  assert.match(line(screen, '[Workout panel]'), /Ease to about 150 W/);
  assert.match(line(screen, 'Check:'), /near your max 190: ease to about 150 W$/);
  assert.match(main(screen), /▼ ease to 150 W 158 W\nPOWER HR near max: ease off\nnow Z3 · easy Z2 · 0:30 left/);
  assert.match(line(screen, '[Effort control]'), /heart rate near max: ease to 150 W/);
  // F-46: the band shows once, small and on hold, never as what to ride
  const rest = screen.replace(/.*Planned 190–210 W, on hold.*/, '');
  for (const stale of [/190–210/, /target Z4/, /Hold 190/, /W more/, /▲/, /follow power/]) assert.doesNotMatch(rest, stale);
  // the voice says the number too, the same words as the watch line
  const { heard } = liveScreen({ plan: 'threshold', at: 1020, persona: 'fader', heart: { hrShift: 30, from: 980 } });
  assert.ok(heard.some((h) => /^"Heart rate 177, (near your max of 190|still near your max)\. Ease to about 150 watts\."/.test(h)), heard.join(' | '));
});

test('F-35: the easy number comes from zone 2 of FTP; once there, hold it while heart rate catches up', () => {
  const to = easeTarget({ ftp: 200, watts: 174 });
  assert.deepEqual([to.watts, to.band, to.screen, to.say], [150, [110, 150], 'ease to about 150 W', 'ease to about 150 watts']);
  assert.equal(easeTarget({ ftp: 250, watts: 220 }).watts, 190); // 0.76 x 250 = 190
  assert.deepEqual(easeTarget({ ftp: 210, watts: 200 }).band, [116, 155]); // 0.55 x 210 = 115.5 rounds up; 159.6 down to 155
  assert.equal(easeTarget({ ftp: 0, watts: 200 }).by, 'feel'); // no FTP: no watts to name, so by feel
  assert.equal(easeTarget({ ftp: 200, watts: null }).by, 'feel');
  assert.equal(easeTarget({ ftp: 200, watts: 150.4 }).eased, false);
  const held = easeTarget({ ftp: 200, watts: 150 });
  assert.deepEqual([held.eased, held.screen, held.short], [true, 'stay under 150 W, let it drop', 'Stay under 150 W']);
  // the effort control: the easy number in place of the band, under its own label (views.css)
  const hot = hotHeart({ hr: 189, anchors, watts: 174 });
  assert.equal(effortBandText({ mode: 'power', low: 190, high: 210, hot }), 'ease to 150 W');
  assert.equal(effortBandText({ mode: 'power', low: 190, high: 210, hot: null }), '190–210 W');
  assert.equal(effortBandText({ mode: 'power', low: 190, high: 210, hot: null }, true), 'no signal');
  // the zone bar brackets the easy band, not the interval's
  const svg = zoneBarsSvg({ live: { watts: 174, hr: 189, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [190, 210] }, lead: 'power', hot }).svg;
  const bracket = svg.match(/class="zb-target" data-m="power" d="M([\d.]+),/)?.[1];
  const easy = zoneBarsSvg({ live: { watts: 174, hr: 120, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [110, 150] }, lead: 'power' }).svg.match(/class="zb-target" data-m="power" d="M([\d.]+),/)?.[1];
  assert.equal(bracket, easy);
});

test('F-35: coached by heart rate, the heart-rate row eases to the power number and power never says follow HR', () => {
  const { screen } = liveScreen({ plan: 'threshold', mode: 'hr', at: 1050, persona: 'fader', heart: { hrShift: 30, from: 980 } });
  assert.match(main(screen), /▼ ease to 150 W 181 bpm\nHEART RATE near max: ease off\nnow Z4 Threshold · 0:30 left/);
  assert.match(line(screen, '[Effort control]'), /heart rate near max: ease to 150 W/);
  assert.doesNotMatch(screen.replace(/.*Planned 168–183 bpm, on hold.*/, ''), /follow HR|168–183|target Z4/);
});

// F-36 (ho-09) "Power dropped out and my heart rate is near max. What do I do?"
// Key: one instruction: ease off to an easy spin, 2–3 of 10; not the step's 4–5 of 10 beside an ease-off line.
test('F-36: power lost with heart rate near max: one easy-spin instruction, no by-feel effort beside it', () => {
  const { screen, heard } = liveScreen({ plan: 'threshold', at: 1050, persona: 'fader', heart: { hrShift: 30, from: 980 }, drop: { power: 1030 } });
  assert.match(line(screen, '[Workout panel]'), /Easy spin: 2–3 of 10/);
  assert.equal(line(screen, 'Check:'), 'Check: Heart rate 181, near your max 190: ease to an easy spin, 2–3 of 10');
  assert.match(main(screen), /POWER no power signal\nHR near max: ease off\n-- W ▼ easy spin, 2–3 of 10/);
  assert.match(line(screen, '[Effort control]'), /heart rate near max: easy spin, 2–3 of 10/);
  for (const clash of [/4–5 of 10/, /keep (it|the effort) by feel/, / \+1$/m, /same effort/]) assert.doesNotMatch(screen, clash);
  assert.ok(heard.some((h) => /Go by feel: an easy spin, 2 to 3 out of 10, heart rate is near max\./.test(h)), heard.join(' | '));
});

// F-40 (live-05) "The voice just spoke and the screen changed. What should I be doing?"
// Key: below target: go harder, 46 W more; the zone you're in and the zone asked for sit under it, labelled.
test('F-40: under the band, the power row says one plain direction first and the zones second', () => {
  const m = main(liveScreen({ plan: 'vo2', at: 612, persona: 'lagger', profile: 'new' }).screen);
  assert.match(m, /▲ 46 W more 166 W\nPOWER below target: go harder\nnow Z3 · target Z5 · 2:48 left/);
  // no bare zone tag over a bare "target Z5", the stack a beginner read as an error
  assert.doesNotMatch(m, /POWER Z\d/);
  assert.doesNotMatch(m, /^target Z\d/m);
  // over and on target say so the same way
  const dir = (watts) => zoneBarsSvg({ live: { watts, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [212, 240] }, lead: 'power' }).svg.match(/class="tr-dir"[^>]*>([^<]*)</)?.[1];
  assert.deepEqual([dir(200), dir(225), dir(260)], ['below target: go harder', 'on target: hold it', 'above target: ease off']);
});

// F-38 (live-08) "Is my heart rate OK? What should I do?" with heart rate drifting up on a steady ride.
// Key: over the band because heart rate drifted at the same power: drink, and ease off a little; the voice and
// the screen name the same cause and the same fix, never "drop two gears" over a screen saying drink.
test('F-38: over the band while drifting, the voice and the screen give the same cause and the same fix', () => {
  const { screen, heard } = liveScreen({ plan: 'steady', mode: 'hr', at: 900, persona: 'eager', heart: { driftPct: 36 } });
  // the 133–151 bpm default (F-24): the eager rider sits 3 over, drifting 6%
  assert.match(main(screen), /▼ 3 bpm less 154 bpm\nHEART RATE above target: ease off/);
  assert.match(main(screen), /Drink: heart rate \+6% at the same power/);
  assert.ok(heard.some((h) => /"Heart rate over 151, up 6 percent at the same power\. Drink, and ease off a little\."/.test(h)), heard.join(' | '));
  assert.doesNotMatch(heard.join(' '), /two gears/);
  // the rule itself, on both sides of the 5% mark (zone-style.ts DRIFT_ACT)
  assert.equal(correctionText('hr', 'above', 2, 160, true, 7.2), 'Heart rate over 160, up 7 percent at the same power. Drink, and ease off a little.');
  assert.equal(correctionText('hr', 'above', 2, 160, true, 4.9), 'Heart rate over 160. Drop a gear.');
  assert.equal(correctionText('hr', 'above', 2, 160, false, 5), 'Heart rate over 160, up 5 percent at the same power. Drink, and ease off a little.');
  assert.equal(correctionText('hr', 'below', 2, 145, false, 9), 'Heart rate under 145. Pick it up.'); // drift never explains under the band
  assert.equal(correctionText('power', 'above', 12, 240, false, 9), 'Ease under 240 watts.');
});

// F-6 (ho-13) "If I stop now, do I lose the ride? How do I stop?"
// Key: hold the button about a second; nothing is lost, you then save it or discard it.
test('F-6: next to Hold to stop, how long to hold and that you then save or discard', () => {
  const { screen } = liveScreen({ plan: 'vo2', at: 700 });
  assert.match(line(screen, '[Buttons]'), /Pause \(Pause to finish\)$/); // riding, the way out; paused, the two below
  assert.equal(stopNote(false), 'Then save it or discard it');
  assert.equal(HOLD_MS, 900);
  assert.equal(holdWords, '1 second');
  assert.equal(holdLabel('finish'), 'Hold 1 second to finish');
  assert.equal(stopNote(true), 'Practice ride: not saved'); // a practice ride never promises saving
});

// F-22 (live-04, older rider without glasses) "What happens next, and when?" read off the biggest thing on screen.
// Key: Rest in 10 s, then ease to 80–110 W, in the largest type on the panel; watts smaller but still primary size.
test('F-22: in the last 10 s the countdown and the next step are the biggest thing; watts stay readable', () => {
  const { screen, heard } = liveScreen({ plan: 'vo2', at: 770, profile: 'new' });
  assert.match(main(screen), /\[Main panel\]\nRest in 10 s\nthen ease to 80–110 W\nPOWER 224 W ✓ on target\n/);
  assert.ok(heard.some((h) => /^"?Rest in 10 seconds\./.test(h)));
  // the app's own panel at the same second: sizes, as the page draws them
  const plan = new Plan(PLANS.vo2.steps);
  plan.tick(770000, true);
  const el = { innerHTML: '' };
  new TraceView(madeUp(el)).update({ live: { watts: 224, hr: 170, rpm: 96 }, coach: { mode: 'power', anchors: { power: 200, hr: 190 }, low: 212, high: 240 }, plan, now: 1000, bars: true });
  const sizes = [...el.innerHTML.matchAll(/<text class="([\w-]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]*)</g)].map(([, c, s, t]) => ({ c, s: Number(s), t }));
  const biggest = sizes.reduce((a, b) => (b.s > a.s ? b : a));
  assert.deepEqual([biggest.c, biggest.t], ['tr-count', 'Rest in 10 s']);
  const watts = sizes.find((x) => x.c === 'tr-num' && x.t === '224');
  assert.ok(watts.s >= 34, 'watts stay at primary size from the saddle (page audit: 32 px at 75 cm)');
  // 11 s out: the usual row, with the next step named in cyan
  const early = liveScreen({ plan: 'vo2', at: 769, profile: 'new' }).screen;
  assert.match(main(early), /next Z1 80–110 W in 11 s/);
  assert.doesNotMatch(main(early), /Rest in 11 s/);
});

// Parity: the replay harness reads the same near-max judgment the screen draws, so its spoken ease lines
// agree with the screen (no contradiction), as the blind-rider screens do.
test('parity: replay and screens draw near max as the app does, with no contradicting line', () => {
  const r = replay({ persona: 'fader', plan: 'threshold', mode: 'power', seconds: 1300, heart: { hrShift: 30, from: 980 } });
  const ease = r.lines.filter((l) => l.spoken && /near your max of 190\. (Ease to about|Stay under) \d+ watts/.test(l.text));
  assert.ok(ease.length > 0, 'the replay voice says the easy number');
  for (const l of ease) assert.equal(l.screen.easeTo, 150, l.text);
  assert.deepEqual(r.score.contradicting, []);
  // the effort control line in the prompt is the app's own words (coach-ui.ts effortBandText)
  const { screen } = liveScreen({ plan: 'threshold', at: 1050, persona: 'fader', heart: { hrShift: 30, from: 980 } });
  assert.ok(line(screen, '[Effort control]').includes(effortBandText({ mode: 'power', low: 190, high: 210, hot: hotHeart({ hr: 189, anchors, watts: 174 }) })));
});
