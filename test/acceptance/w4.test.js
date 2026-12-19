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

test('Q: On a short interval coached by heart rate, does the voice ever push me harder? (severity 4, Dec 19)', () => {
  // heart rate can't reach a new band in a 35 s interval; a push there sent new riders over 174-183
  for (const persona of ['steady', 'lagger', 'fader']) {
    const r = replay({ persona, plan: 'vo2', mode: 'hr', quick: true });
    const pushes = r.lines.filter((l) => l.spoken && /^Push \d+ beats?/.test(l.text));
    assert.deepEqual(pushes.map((l) => l.text), [], persona);
  }
});
