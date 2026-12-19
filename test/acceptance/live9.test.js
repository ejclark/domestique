/**
 * Live ride, voice and start, round 8 expert and held-out v2 findings (F-49,
 * F-46, F-47, F-48): each rider question with its answer key, checked on the
 * blind-rider prompt (tools/ux-eval/screens.mjs) and the replay harness, so
 * what a rider reads and hears is what's tested, plus the pure functions'
 * edges.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen, startScreen } from '../../tools/ux-eval/screens.mjs';
import { replay } from '../../tools/replay/replay.mjs';
import { watchItems, spotlightSpeech, speechMemory, URGENT_AGAIN_MS } from '../../src/spotlight.js';
import { plannedLine } from '../../src/instructions.js';
import { zoneBarsSvg } from '../../src/zone-bars.js';
import { readiness, coachByLine, PICKED_PLAN_KEY } from '../../src/preflight.js';
import { PLAN_KEY } from '../../src/start-steps.js';

const line = (screen, k) => screen.split('\n').find((l) => l.startsWith(k)) ?? '';
const anchors = { hr: 190, lthr: 173, power: 200 };
const NEAR = /^Heart rate \d+, (near your max of 190|still near your max)\. Ease to about 150 watts\.$/;

// F-49 (live-06) "Quick: am I where I should be?" Fading in a threshold block, heart rate 189 of 190, the
// screen says ease off. Key: the voice says so too, recently: no 45 s of silence under an act-now screen.
test('F-49: near max and not easing, the voice has said ease off within the last 45 s', () => {
  const { screen, heard } = liveScreen({ plan: 'threshold', at: 1050, persona: 'fader' });
  assert.match(line(screen, 'Watch:'), /near your max 190: ease to about 150 W$/);
  const near = heard.filter((h) => /near your max\. Ease to about 150 watts\." \((\d+) s ago\)$/.test(h));
  assert.ok(near.length >= 1, heard.join(' | '));
  // the repeat is the short form, the status line's own words
  assert.match(near[0], /^"Heart rate 189, still near your max\. Ease to about 150 watts\."/);
});

test('F-49: replay, a rider who does not ease is told every 30 s: never under 30 s, never a 45 s gap', () => {
  const { lines } = replay({ persona: 'fader', plan: 'threshold' });
  const said = lines.filter((l) => l.spoken && NEAR.test(l.text)).map((l) => l.t);
  assert.ok(said.length > 5, `near-max lines spoken: ${said.length}`);
  const gaps = said.slice(1).map((t, i) => t - said[i]);
  assert.ok(gaps.every((g) => g >= URGENT_AGAIN_MS), `too soon: ${gaps.filter((g) => g < URGENT_AGAIN_MS)}`);
  // within each stretch near max (a gap over 3 minutes is a rest between blocks), every gap is under 45 s
  const within = gaps.filter((g) => g < 180000);
  assert.ok(within.length > 5);
  assert.ok(within.every((g) => g <= 45000), `a silence over 45 s while unheeded: ${within.filter((g) => g > 45000)}`);
});

test('F-49: the urgent repeat backs off once the rider eases (power at the number, or heart rate falling)', () => {
  const run = (hrAt, watts) => {
    const mem = speechMemory();
    const said = [];
    for (let s = 0; s <= 200; s++) {
      const live = { hr: hrAt(s), watts, rpm: 90, leftPct: 50 };
      const items = watchItems({ live, snap: {}, mode: 'power', zone: 'in', phase: 'rolling', anchors, step: null });
      spotlightSpeech(items, mem, s * 1000, live, {}, (w) => said.push([s, w]) > 0);
    }
    return said;
  };
  // unheeded: whole at once, then the short form every 30 s
  const unheeded = run(() => 186, 174);
  assert.deepEqual(unheeded.map(([s]) => s), [0, 30, 60, 90, 120, 150, 180]);
  assert.equal(unheeded[0][1], 'Heart rate 186, near your max of 190. Ease to about 150 watts.');
  assert.equal(unheeded[1][1], 'Heart rate 186, still near your max. Ease to about 150 watts.');
  // at the easy number already: a reminder every 3 minutes, not a nag
  assert.deepEqual(run(() => 186, 150).map(([s]) => s), [0, 180]);
  // still over the number but heart rate 3 beats down from when it was said: they are easing
  assert.deepEqual(run((s) => (s < 20 ? 186 : 183), 170).map(([s]) => s), [0, 180]);
  // 2 beats down is noise, not easing
  assert.deepEqual(run((s) => (s < 20 ? 186 : 184), 170).map(([s]) => s).slice(0, 2), [0, 30]);
  // near max gone and back: said whole again, not the short repeat
  const mem = speechMemory();
  const said = [];
  const at = (s, hr) => {
    const live = { hr, watts: 174, rpm: 90, leftPct: 50 };
    spotlightSpeech(watchItems({ live, snap: {}, mode: 'power', zone: 'in', phase: 'rolling', anchors, step: null }), mem, s * 1000, live, {}, (w) => said.push(w) > 0);
  };
  at(0, 186);
  at(5, 160);
  at(400, 186);
  assert.deepEqual(said, ['Heart rate 186, near your max of 190. Ease to about 150 watts.', 'Heart rate 186, near your max of 190. Ease to about 150 watts.']);
});

// F-46 (held-out v2) "The screen says ease to 150 W. What was this block meant to be?" Key: 190–210 W, shown
// small and on hold under the do line; the do line itself still says ease to about 150 W.
test('F-46: near max, the plan stays in view, secondary and on hold', () => {
  const { screen } = liveScreen({ plan: 'threshold', at: 1050, persona: 'fader' });
  assert.match(line(screen, '[Workout panel]'), /^\[Workout panel\] Interval 1 of 3 {3}Ease to about 150 W {3}0:30$/);
  assert.match(screen, /\n {2}\(small, under it\) Planned 190–210 W, on hold\n/);
  // by heart rate the planned band is in the coached unit
  assert.match(liveScreen({ plan: 'threshold', mode: 'hr', at: 1050, persona: 'fader' }).screen, /Planned 168–183 bpm, on hold/);
  // no near max: nothing extra
  assert.doesNotMatch(liveScreen({ plan: 'threshold', at: 500, persona: 'steady' }).screen, /Planned|on hold/);
});

test('F-46: plannedLine only under a near-max ease on a plan step, never in a rest', () => {
  const coach = { mode: 'power', low: 190, high: 210 };
  assert.equal(plannedLine({ kind: 'ease' }, { kind: 'work' }, coach), 'Planned 190–210 W, on hold');
  assert.equal(plannedLine({ kind: 'ease' }, { kind: 'warmup' }, { mode: 'hr', low: 118, high: 145 }), 'Planned 118–145 bpm, on hold');
  assert.equal(plannedLine({ kind: 'ease' }, { kind: 'rest' }, coach), '');
  assert.equal(plannedLine({ kind: 'spike' }, { kind: 'work' }, coach), '');
  assert.equal(plannedLine(null, { kind: 'work' }, coach), '');
  assert.equal(plannedLine({ kind: 'ease' }, null, coach), '');
});

// F-47 (held-out v2) "Coached by heart rate: how long have I been in my band?" Key: the minutes the voice
// says ("8 minutes in band so far"), on screen and named as the band's, not the zone minutes.
test('F-47: a heart-rate ride shows time in your band, the same minutes the voice says', () => {
  const { screen, heard } = liveScreen({ plan: 'steady', mode: 'hr', persona: 'steady', at: 660 });
  const shown = /Time in your band: (\d+) min/.exec(screen);
  assert.ok(shown, screen);
  const spoken = heard.map((h) => /(\d+) minutes in band so far/.exec(h)).find(Boolean);
  assert.ok(spoken, heard.join(' | '));
  assert.equal(shown[1], spoken[1]);
  assert.doesNotMatch(screen, /Heart rate this ride: no Z4/);
  // a power ride keeps its zone story; a lost strap shows no "in your band"
  assert.doesNotMatch(liveScreen({ plan: 'steady', mode: 'power', persona: 'steady', at: 660 }).screen, /Time in your band/);
  assert.doesNotMatch(liveScreen({ plan: 'steady', mode: 'hr', at: 1500, drop: { hr: 1440 } }).screen, /in your band/i);
});

test('F-47: time in band leads, zone minutes follow only when both fit, labelled as heart-rate zones', () => {
  const base = { live: { watts: 150, hr: 150, rpm: 88 }, ftp: 200, maxHr: 190, band: { hr: [145, 160] }, lead: 'hr' };
  const zoneMs = { power: new Array(7).fill(0), hr: [0, 0, 0, 120000, 0] };
  assert.match(zoneBarsSvg({ ...base, zoneMs, inBandMs: 720000 }).html, />Time in your band: 12 min · HR Z4 2 min</);
  assert.match(zoneBarsSvg({ ...base, zoneMs, inBandMs: 30000 }).html, />Time in your band: 30 s · HR Z4 2 min</);
  const long = { power: new Array(7).fill(0), hr: [0, 0, 0, 39000, 360000] };
  assert.match(zoneBarsSvg({ ...base, zoneMs: long, inBandMs: 60000 }).html, />Time in your band: 1 min</);
  assert.match(zoneBarsSvg({ ...base, zoneMs: { ...zoneMs, hr: [0, 0, 0, 0, 0] }, inBandMs: 0 }).html, />Time in your band: 0 s</);
  // power-led: unchanged
  assert.match(zoneBarsSvg({ ...base, lead: 'power', band: { power: [140, 160] }, zoneMs, inBandMs: 720000 }).html, />This ride: no time in Z4 or harder yet</);
});

// F-48 (held-out v2) "Only my strap is on. What will this ride coach me by?" Key: heart rate, 145–160 bpm,
// said where the tap is.
test('F-48: strap only, the Start button says what the ride coaches by, then the fix', () => {
  const s = startScreen({ hr: 'live', power: 'off', profile: 'new' }).screen;
  assert.match(s, /\[button: Start without power · Coaches by heart rate: 145–160 bpm\. Pedals not reading: spin the cranks, then tap Power pedals\]/);
  const plan = startScreen({ hr: 'live', power: 'off', profile: 'new', plan: 'threshold' }).screen;
  assert.match(plan, /\[button: Start without power · Coaches by heart rate\. Pedals not reading/);
  // the coached sensor missing: the fix alone; all ready: plain Start ride; nothing on: unchanged
  const by = coachByLine({ mode: 'hr', low: 145, high: 160 });
  assert.equal(readiness({ hr: 'quiet', power: 'live' }, { coachBy: by, mode: 'hr' }).start, 'Start without heart rate · Strap not reading: wet the pads and snug the strap');
  assert.equal(readiness({ hr: 'live', power: 'live' }, { coachBy: by, mode: 'hr' }).start, 'Start ride');
  assert.match(readiness({ hr: 'off', power: 'off' }, { coachBy: by, mode: 'hr' }).start, /^Start without sensors/);
  assert.match(readiness({ hr: 'off', power: 'live' }, { coachBy: coachByLine({ mode: 'power', low: 140, high: 160 }), mode: 'power' }).start, /^Start without heart rate · Coaches by power: 140–160 W\. Strap/);
});

test('F-48: coachByLine names the band on a steady ride only, and reads the picked plan where the cards keep it', () => {
  assert.equal(coachByLine({ mode: 'hr', low: '145', high: '160' }), 'Coaches by heart rate: 145–160 bpm');
  assert.equal(coachByLine({ mode: 'hr', low: 145, high: 160, planned: true }), 'Coaches by heart rate');
  assert.equal(coachByLine({ mode: 'power', low: 0, high: 160 }), 'Coaches by power');
  assert.equal(coachByLine({ mode: 'hr', low: 160, high: 145 }), 'Coaches by heart rate');
  assert.equal(coachByLine({}), '');
  assert.equal(PICKED_PLAN_KEY, PLAN_KEY);
});
