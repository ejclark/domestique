/**
 * guard (findings F-1, F-2, F-3, F-21, F-29): when a sensor goes quiet or
 * heart rate sits near max, the screen and the voice say plainly what to do
 * now, and never "All clear", "follow power" or a target nobody can ride to.
 * Rider questions with answer keys from the stated rules (heart-guard.js,
 * spotlight.js fallbackTarget). Screens come from the eval renderer, which
 * draws them with the app's own code (tools/ux-eval/screens.mjs).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen } from '../../tools/ux-eval/screens.mjs';
import { watchItems, fallbackTarget, spotlightSpeech, speechMemory } from '../../src/spotlight.js';
import { zoneBarsSvg } from '../../src/zone-bars.js';
import { hotHeart, effortKind, easeTarget } from '../../src/heart-guard.js';
import { Coach } from '../../src/coach.js';
import { PLANS, Plan } from '../../src/plan.js';

const said = (heard) => heard.join(' ');
const main = (screen) => screen.slice(screen.indexOf('[Main panel]'));
const stepAt = (plan, ...ticks) => {
  const p = new Plan(PLANS[plan].steps);
  for (const ms of ticks) p.tick(ms, true);
  return p.current();
};

// F-1 "Coached by heart rate, the strap went quiet mid-interval. What do I ride to now?"
// Key: the strap is gone, so ride by power: the step's own power, 212–240 W; no bpm target, no "All clear".
test('F-1: strap silent on a heart-rate workout: ride by power, the step\'s watts, and no bpm target left', () => {
  const { screen, heard } = liveScreen({ plan: 'vo2', mode: 'hr', at: 740, drop: { hr: 700 } });
  assert.match(screen, /Check: No heart rate signal: ride by power, 212–240 W/);
  assert.match(screen, /\[Workout panel\] Interval 1 of 5 {3}By power: 212–240 W/);
  assert.match(main(screen), /HEART RATE no heart rate signal\n212–240 W\n-- bpm ride by power/);
  assert.match(main(screen), /\d+ W ride by power now/);
  assert.match(screen, /\[Effort control\] −1% {3}no signal/);
  assert.doesNotMatch(screen, /\d+–\d+ bpm|under \d+ bpm/, 'no heart-rate target while the strap is gone');
  assert.doesNotMatch(screen, /All clear|follow HR|follow power|Drink: heart rate/);
  assert.match(said(heard), /Keep riding, heart rate signal lost\. Ride by power now: 212 to 240 watts\. Steps still change on time\./);
});

// F-1 "Steady heart-rate ride, the strap went quiet. What now?" Key: the power that held heart rate there, about N W.
// And with no power either: by feel, the same effort as before; in an interval, its feel out of 10.
test('F-1: strap silent on a steady ride: the minute-before power, else by feel with a feel cue', () => {
  const { screen, heard } = liveScreen({ plan: 'steady', mode: 'hr', at: 1500, drop: { hr: 1440 } });
  assert.match(screen, /Check: No heart rate signal: ride by power, about \d+ W/);
  assert.match(screen, /Steady ride {3}By power: about \d+ W/);
  assert.doesNotMatch(screen, /145–160 bpm|All clear|in your band/i);
  assert.match(said(heard), /No heart rate signal\. Ride by power now: about \d+ watts\./, 'the minute status line says it too');
  const both = liveScreen({ plan: 'steady', mode: 'hr', at: 1500, drop: { hr: 1440, power: 1400 } }).screen;
  assert.match(both, /Check: No heart rate signal: ride by feel, same effort as before/);
  const feel = fallbackTarget({ mode: 'hr', kind: 'hr', step: stepAt('vo2', 600000), ftp: 200, powerOk: false });
  assert.equal(feel.screen, 'ride by feel, 6–7 of 10 (10 = all out)');
  assert.equal(feel.say, 'Ride by feel now: 6 to 7 out of 10, where 10 is all out');
});

// F-2 "Coached by power, the pedals went quiet mid-interval. What do I do?"
// Key: keep the effort by feel, 6–7 of 10; no "follow power", no "All clear", steps still on time.
test('F-2: power silent mid-interval: keep the effort by feel, and nothing says follow power', () => {
  const { screen, heard } = liveScreen({ plan: 'vo2', mode: 'power', at: 700, drop: { power: 680 } });
  assert.match(screen, /Check: No power signal: keep the effort by feel, 6–7 of 10 \(10 = all out\)/);
  assert.match(screen, /Interval 1 of 5 {3}By feel: 6–7 of 10/);
  assert.match(main(screen), /POWER no power signal\n6–7 of 10 \(10 = all out\)\n-- W keep it by feel/);
  assert.doesNotMatch(screen, /follow power|All clear|212–240 W|▲|✓ on target/);
  assert.match(said(heard), /Keep riding, power signal lost\. Keep the effort by feel now: 6 to 7 out of 10, where 10 is all out\. Steps still change on time\./);
});

// F-2 "...and on a long steady block?" Key: by heart rate, the heart rate of the minute before (it settles in
// 3-4 min), unless that was near max: then by feel. A rest says spin easy.
test('F-2: power silent on a steady block: by heart rate when it can steer, never a near-max one', () => {
  const block = stepAt('threshold', 600000);
  const anchors = { hr: 190, lthr: 173, power: 200 };
  const hr = fallbackTarget({ mode: 'power', kind: 'power', step: block, ftp: 200, hrOk: true, recentHr: 164.6, anchors });
  assert.equal(hr.screen, 'keep the effort by heart rate, about 165 bpm');
  assert.equal(hr.say, 'Keep the effort by heart rate now: about 165 beats');
  assert.equal(fallbackTarget({ mode: 'power', kind: 'power', step: block, ftp: 200, hrOk: true, recentHr: 186, anchors }).by, 'feel');
  assert.equal(fallbackTarget({ mode: 'power', kind: 'power', step: stepAt('vo2', 600000), ftp: 200, hrOk: true, recentHr: 160, anchors }).by, 'feel', 'a 3 min effort is too short for heart rate');
  assert.equal(fallbackTarget({ mode: 'power', kind: 'power', step: stepAt('vo2', 600000, 200000), ftp: 200, anchors }).screen, 'keep the effort by feel, spin easy');
});

// F-29 "Coached by power, the heart-rate strap dropped. Does anything change?" Key: no: power still leads, ride on.
test('F-29: strap lost on a power ride: one plain line that power still leads', () => {
  const { screen, heard } = liveScreen({ plan: 'vo2', mode: 'power', at: 740, drop: { hr: 700 } });
  assert.match(screen, /Check: No heart rate signal: power still leads, ride on/);
  assert.match(main(screen), /HEART RATE no heart rate signal/);
  assert.match(screen, /Hold 212–240 W/, 'the power coaching is untouched');
  assert.doesNotMatch(screen, /All clear/);
  assert.match(said(heard), /Heart rate signal lost\. Power still leads; ride on\./);
});

// F-21 (live-06) "Fading in a threshold interval, heart rate 189 of 190: am I where I should be?"
// Key: don't push for the band: ease off. Never "follow power", "▲ 2 W more" or a push nudge.
test('F-21: heart rate near max on a threshold block: every surface says ease off, none says push', () => {
  const { screen, heard } = liveScreen({ plan: 'threshold', at: 1050, persona: 'fader', heart: { hrShift: 30, from: 980 } });
  // F-35: ease off to a number, on every surface, and nothing shows the interval's band
  assert.match(screen, /Check: Heart rate 181, near your max 190: ease to about 150 W/);
  assert.match(screen, /Interval 1 of 3 {3}Ease to about 150 W/);
  assert.match(main(screen), /▼ ease to 150 W \d+ W\nPOWER HR near max: ease off\nnow Z3 · easy Z2 · 0:30 left/);
  assert.match(main(screen), /181 bpm near your max/);
  assert.match(screen, /\[Effort control\] −1% {3}heart rate near max: ease to 150 W/);
  // F-46: the plan's band shows once, small and on hold ("Planned 190–210 W, on hold"), never as what to ride
  assert.match(screen, /\(small, under it\) Planned 190–210 W, on hold/);
  const rest = screen.replace(/.*Planned 190–210 W, on hold.*/, '');
  assert.doesNotMatch(rest, /follow power|▲|All clear|Hold 190–210 W|190–210|target Z4|W more/);
  assert.doesNotMatch(said(heard), /Push above/);
});

// F-21 "...and in a VO2 interval, 189 of 190?" Key: expected there, so power keeps coaching, but never "All clear".
test('F-21: a short hard interval near max keeps power coaching and says why, never all clear', () => {
  const { screen } = liveScreen({ plan: 'vo2', at: 700 });
  assert.match(screen, /Check: Heart rate 188, near your max 190: normal in a hard interval/);
  assert.match(main(screen), /POWER on target: hold it/);
  assert.match(main(screen), /188 bpm normal in hard efforts/);
  assert.doesNotMatch(screen, /All clear|follow power/);
  // the power row asking for more is kept in a hard interval (zone-bars)
  const svg = zoneBarsSvg({ live: { watts: 200, hr: 187 }, ftp: 200, maxHr: 190, band: { power: [212, 240], hr: [162, 181] }, lead: 'power', hot: hotHeart({ hr: 187, anchors: { hr: 190, lthr: 173 }, effort: 'hard' }) }).html;
  assert.match(svg, /▲ 12 W more/);
  assert.doesNotMatch(svg, /follow power/);
});

// F-3 "Steady power ride, an hour in, heart rate 186 from the start (so the first-half drift check sees
// nothing). Anything to watch?" Key: yes, near max: ease off. The voice says so again every few minutes and
// the minute status line never says "in your band".
test('F-3: an hour near max on a steady ride that started high: flagged without drift, and the voice keeps saying it', () => {
  const anchors = { hr: 190, lthr: 173, power: 200 };
  const live = { hr: 186, watts: 150, rpm: 88, leftPct: 50 };
  const items = watchItems({ live, snap: { driftPct: 0.4 }, mode: 'power', zone: 'in', phase: 'rolling', anchors, step: null });
  // already at the easy number (150 W on a 200 W FTP): hold it while heart rate catches up, not "ease" again
  assert.deepEqual(items.map((i) => [i.key, i.tone, i.text]), [['near-max', 'warn', 'Heart rate 186, near your max 190: stay under 150 W, let it drop']]);
  // a ride under the band too: the ease-off line stands alone, nothing asks for more
  assert.deepEqual(watchItems({ live, snap: {}, mode: 'power', zone: 'below', phase: 'rolling', anchors, step: null }).map((i) => i.key), ['near-max']);

  const coach = new Coach({ mode: 'power' });
  coach.anchors = anchors;
  coach.retarget(160, 180, 0);
  const lines = [];
  const mem = speechMemory();
  for (let s = 1; s <= 3600; s++) {
    const u = coach.update(s * 1000, { ...live, watts: 150 }); // under the 160-180 band all hour
    if (u.cue) lines.push(u.cue);
    spotlightSpeech(watchItems({ live, snap: {}, mode: 'power', zone: u.zone, phase: u.phase, anchors, step: null }), mem, s * 1000, live, {}, (w) => lines.push(w) > 0);
    if (s % 60 === 0) {
      const st = coach.statusLine();
      assert.equal(st, 'Heart rate 186, still near your max. Stay under 150 watts and let it come down.');
      assert.doesNotMatch(st, /in your band|in band/);
    }
  }
  assert.ok(!lines.some((l) => /Push above/.test(l)), 'never asked to push');
  // whole the first time, then the short repeat (F-49); already at the easy number, so every 3 minutes, not sooner
  const ease = lines.filter((l) => l === 'Heart rate 186, near your max of 190. Stay under 150 watts and let it come down.');
  const again = lines.filter((l) => l === 'Heart rate 186, still near your max. Stay under 150 watts and let it come down.');
  assert.deepEqual([ease.length, again.length], [1, 19], 'said at the start and every 3 minutes of the hour');
});

// The judgment both readers share: which steps count as steady.
test('heart guard: a steady step eases, a hard interval spikes, a rest or cool-down eases down', () => {
  assert.equal(effortKind(null), 'steady');
  assert.equal(effortKind(stepAt('threshold', 600000)), 'steady');
  assert.equal(effortKind(stepAt('vo2', 600000)), 'hard');
  assert.equal(effortKind(stepAt('vo2', 600000, 200000)), 'easing');
  assert.equal(hotHeart({ hr: 176, anchors: { hr: 190, lthr: 173 } }), null); // 101.7% of threshold: not near max
  assert.deepEqual(hotHeart({ hr: 177, anchors: { hr: 190, lthr: 173 } }), { kind: 'ease', hr: 177, max: 190, over: false, to: easeTarget() });
  assert.equal(hotHeart({ hr: 171, anchors: { hr: 190 } })?.kind, 'ease'); // no threshold: Garmin zone 5, 90% of max
  assert.equal(hotHeart({ hr: 170, anchors: { hr: 190 } }), null);
  assert.equal(hotHeart({ hr: 180, anchors: {} }), null, 'no max set: nothing to be near');
  assert.equal(hotHeart({ hr: null, anchors: { hr: 190 } }), null);
  assert.deepEqual(hotHeart({ hr: 190.6, anchors: { hr: 190.6, lthr: 173 } }), { kind: 'ease', hr: 191, max: 191, over: false, to: easeTarget() }); // at max is near, not over; both rounded
  assert.equal(hotHeart({ hr: 191, anchors: { hr: 190, lthr: 173 } }).over, true);
});
