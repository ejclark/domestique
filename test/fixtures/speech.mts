/** A fake speech engine and clock for the voice queue tests (voice.ts createSpeaker). */
import { createSpeaker } from '../../src/voice.ts';

/** A fake speechSynthesis that plays one utterance at a time, as browsers do. */
export function fakeSynth() {
  const s = {
    log: [],
    queue: [],
    cancels: 0,
    get speaking() { return s.queue.length > 0; },
    get pending() { return s.queue.length > 1; },
    speak(u: Spoken) { s.log.push(u.text); s.queue.push(u); },
    cancel() {
      s.cancels += 1;
      const q = s.queue.splice(0);
      for (const u of q) u.onerror?.({ error: 'interrupted' });
    },
    resume() {},
    /** The browser starts the line at the head of its queue. */
    start() { s.queue[0]?.onstart?.(); },
    /** The head line finishes. */
    finish() { const u = s.queue.shift(); u?.onend?.(); s.queue[0]?.onstart?.(); },
    fail(error) { const u = s.queue.shift(); u?.onerror?.({ error }); },
  };
  return s;
}

/** A speaker on a fake clock, with the timers it set kept to run by hand. */
export function rig(o = {}) {
  const synth = fakeSynth();
  let t = 0;
  const timers = [];
  const health = [];
  const events = [];
  const speaker = createSpeaker({
    synth,
    Utterance: function Utterance(text) { this.text = text; },
    report: (type, d) => events.push({ type, ...d }),
    onHealth: (h) => health.push(h),
    now: () => t,
    setTimer: (fn, ms) => { const h = { fn, at: t + ms }; timers.push(h); return h; },
    clearTimer: (h) => { const i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1); },
    ...o,
  });
  const advance = (ms) => {
    t += ms;
    for (const h of timers.filter((x) => x.at <= t).sort((a, b) => a.at - b.at)) {
      timers.splice(timers.indexOf(h), 1);
      h.fn();
    }
  };
  return { synth, speaker, health, events, advance };
}
