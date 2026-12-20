/**
 * W4 voice coaching: the rider's questions about what the coach says, each
 * with its answer key, written before the change that answers it
 * (LESSONS.md). They ride the real coach through the replay harness
 * (tools/replay), which keeps the screen each line was heard against.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay, contradiction, readCue } from '../../tools/replay/replay.mjs';

/** Spoken lines that disagree with the screen, as "mm:ss why: text". */
const disagreeing = (r) => r.score.contradicting.map((c) => `${Math.round(c.t / 1000)}s ${c.why}: ${c.text}`);

test('the contradiction check reads a line against the screen it was heard with', () => {
  const at = (text, screen) => contradiction({ text, screen: { mode: 'power', low: 212, high: 240, zone: 'in', hot: false, ...screen } });
  assert.equal(at('Push 10 watts.', { zone: 'below' }), null);
  assert.match(at('Push 10 watts.', { zone: 'in' }), /push/);
  assert.match(at('Ease 6 beats.', { mode: 'hr', zone: 'settling' }), /ease.*settling/);
  assert.equal(at("It's a rest. Ease 25 watts so the next one counts.", { zone: 'in', hot: true }), null);
  assert.equal(at('Go. 212 to 240 watts.', {}), null);
  assert.match(at('Go. 214 to 242 watts.', {}), /214 to 242/);
  assert.equal(at('Interval 2 of 5 in 10 seconds, then build to 214 to 242 watts.', {}), null); // about the next step
  assert.match(at('Rest. Ease under 110 watts.', { high: 137, mode: 'hr' }), /watts/);
  assert.equal(readCue('It stayed under 212 watts, so it added little VO2 work.').ceiling, null); // the past, not an ask
});

test('Q: While my heart rate is already coming down (screen in blue), does the voice still tell me to ease?', () => {
  // the noisy rider, VO2 by heart rate: at 23:21 the coach said "Ease 6 beats" over a screen showing "Coming down"
  const r = replay({ persona: 'noisy', plan: 'vo2', mode: 'hr', seconds: 1420 });
  assert.deepEqual(disagreeing(r), []);
});

test('Q: If I ride a rest too hard right after the coach finishes a long line, do I still hear about it?', () => {
  // the ignorer rides rests hot; the warning came 8 s in, while the rest's own line still played, and was lost
  const r = replay({ persona: 'ignorer', plan: 'vo2', mode: 'power', seconds: 800 });
  assert.equal(r.score.droppedUrgent, 0, JSON.stringify(r.lines.filter((l) => !l.spoken)));
  assert.ok(r.lines.some((l) => l.spoken && /^It's a rest\. Ease/.test(l.text)));
});

test('Q: On a short interval coached by heart rate, does the voice ever push me harder? (severity 4, Dec 19)', () => {
  // heart rate can't reach a new band in a 35 s interval; a push there sent new riders over 174-183
  for (const persona of ['steady', 'lagger', 'fader']) {
    const r = replay({ persona, plan: 'vo2', mode: 'hr', quick: true });
    const pushes = r.lines.filter((l) => l.spoken && /^(Push \d+ beats?|Heart rate under \d+\. Pick it up)/.test(l.text));
    assert.deepEqual(pushes.map((l) => l.text), [], persona);
  }
});

test('Q: Coached by heart rate, I held my heart-rate band. Does the coach call me under target in watts, or ease my plan for it?', () => {
  // the screen coaches beats; a watts verdict said "under target" to a rider doing what was asked, and eased
  // every later interval 2%, which invites pushing harder near threshold (the Dec 19 severity 4)
  const r = replay({ persona: 'steady', plan: 'vo2', mode: 'hr' });
  const said = r.lines.filter((l) => l.spoken).map((l) => l.text);
  assert.deepEqual(said.filter((t) => /watts, (under|over|on) target|(Easing|Bumping) the rest of the ride/.test(t)), []);
  assert.deepEqual(disagreeing(r), []);
  // the VO2 credit still comes when earned (time over 106% of FTP with a power meter); a miss is told in beats,
  // the peak against the ceiling the screen showed, never "stayed under 212 watts" (arc eval W-2, Dec 20)
  assert.ok(said.some((t) => /That one (added \d+ seconds of VO2 work|peaked at \d+ beats)|Peaked at \d+, still under \d+/.test(t)));
  assert.deepEqual(r.lines.filter((l) => l.spoken && l.kind === 'step' && /\bwatts\b/.test(l.text)).map((l) => l.text), []);
  // by power the verdict stays, as TrainerRoad shows after each interval
  const p = replay({ persona: 'steady', plan: 'vo2', mode: 'power', seconds: 800 });
  assert.ok(p.lines.some((l) => l.spoken && /That one averaged \d+ watts, (on|under|over) target\./.test(l.text)));
});

test('Q: Over my heart-rate band, do the voice and the screen give me the same number? (task live-08)', () => {
  // "Ease 3 beats" went stale within seconds as heart rate kept moving: the screen then read "▼ 2 bpm less".
  // A heart-rate nudge names the band edge the screen shows, which doesn't move while heart rate catches up.
  const r = replay({ persona: 'eager', plan: 'steady', mode: 'hr', seconds: 1200, heart: { driftPct: 36 } });
  const nudges = r.lines.filter((l) => l.spoken && l.kind === 'nudge' && !/^Back in/.test(l.text));
  assert.ok(nudges.length > 0);
  for (const l of nudges) {
    assert.match(l.text, /^Heart rate (over|under) \d+\. (Ease off|Pick it up|Drop a gear|Add a gear)\.$/);
    assert.equal(Number(/\d+/.exec(l.text)[0]), /over/.test(l.text) ? l.screen.high : l.screen.low, l.text);
  }
  assert.deepEqual(disagreeing(r), []);
  assert.equal(contradiction({ text: 'Heart rate over 158. Ease off.', screen: { mode: 'hr', zone: 'above', low: 145, high: 160 } }), 'says over 158, screen shows 145 to 160');
});
