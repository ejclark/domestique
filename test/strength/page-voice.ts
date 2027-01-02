/** The page with a made-up mic and voice, and a clock of its own: talk to it, and read what it says. Import it before main.ts. Made-up numbers. */
import { mock } from 'node:test';
import { byId, readyWhenTaught, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';

export const said: string[] = [];
const recs = [];
let current = null;
Object.assign(globalThis, {
  speechSynthesis: {
    speaking: false, pending: false, getVoices: () => [], resume() {},
    speak(u: Spoken) { said.push(u.text); current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
    cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
  },
  SpeechSynthesisUtterance: class { text: string; constructor(t: string) { this.text = t; } },
  SpeechRecognition: class extends EventTarget {
    room: ReturnType<typeof setInterval>; onstart?: () => void; onend?: () => void; onsoundstart?: () => void;
    constructor() { super(); recs.push(this); }
    start() { this.onstart?.(); this.room = setInterval(() => this.onsoundstart?.(), 5000); }
    abort() { clearInterval(this.room); this.onend?.(); }
  },
  fetch: async () => { throw new Error('offline'); },
});
/** A Monday at seven, and a bench they have done at 35. */
const MON = new Date(2030, 0, 7, 7).getTime();
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: MON });
storage.set(KEY, JSON.stringify({ startAt: MON - 20 * 86400000, planAt: MON, days: 4, buddy: true, gearSeen: true, usual: { at: 0, weights: {} }, superset: false, lifts: { 'db-bench': { weight: 35, reps: 10, guess: false, last: 'hold' } } }));
await import('../../src/strength/main.ts');

export const $ = (id: string) => byId[id];
export const advance = async (ms: number) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await new Promise((ok) => setImmediate(ok)); } };
export const say = async (words: string) => {
  for (const isFinal of [false, true]) {
    const r = recs.at(-1), e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] });
    r.onresult?.(e); r.dispatchEvent(e); await advance(1000);
  }
};
/** Every set done and every rest skipped, to the finish page. */
export async function toTheEnd() {
  for (let n = 0; n < 200 && $('summary').hidden; n += 1) {
    if (!$('ask').hidden) { $('rir-row').children[2]?.click(); await advance(750); }
    if ($('done').hidden) { $('skip').click(); await advance(1000); } else { await advance(40000); if (!$('done').hidden) $('done').click(); await advance(1000); }
    if (!$('ask-box').hidden) { $('ask-box').all().find((e) => e.tagName === 'BUTTON')?.click(); await advance(750); }
  }
  return $('summary').hidden ? `${$('label').textContent} ${$('exercise').textContent} ${$('ask-box').textContent}` : 'finished';
}
/** The bench as it is saved: its weight, and how that came about. */
export const bench = () => { const { weight, last } = JSON.parse(storage.get(KEY)).lifts['db-bench']; return [weight, last]; };
/** Start, by voice, to the question what they usually lift. */
export async function toUsual() {
  $('start').click(); await advance(1000);
  readyWhenTaught(mock); await advance(12000);
  await say('nothing hurts'); await advance(12000);
}
