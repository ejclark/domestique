/** The listener is told to listen anew: what it held is passed on, and the next session opens (deaf.ts asks for it when a microphone may be dead). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Listener } from '../src/talk-listen.ts';

test('listening anew: the old session ends once, its words are kept, one new one listens', () => {
  const recs = [], heard = [], timers = [];
  let t = 0;
  class Rec { declare onend: () => void; declare onstart: () => void;
  declare aborted: boolean; constructor() { recs.push(this); } start() { this.onstart?.(); } abort() { this.aborted = true; this.onend?.(); } }
  const l = new Listener({ Recognition: Rec, onHeard: (x) => heard.push(x), onState: () => {}, now: () => t, setTimer: (f, ms) => { const h = { f, at: t + ms }; timers.push(h); return h; }, clearTimer: (h) => { if (h) h.f = null; } });
  const go = (ms) => { t += ms; for (const h of [...timers]) if (h.f && h.at <= t) { const { f } = h; h.f = null; f(); } };
  l.anew();
  assert.equal(recs.length, 0, 'off: nothing to do');
  l.start();
  go(5000);
  recs[0].onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'done', confidence: 0 }], { isFinal: false })] });
  l.anew();
  go(1000);
  assert.deepEqual([recs.length, recs[0].aborted], [2, true]);
  assert.deepEqual(heard, ['done']);
  l.stop();
  l.anew();
  go(60000);
  assert.equal(recs.length, 2, 'and none once it is off');
});
