/**
 * A trainer ride for the tests of the coach's questions (quiz.ts, checks.ts): the real workout, the real director, and a
 * rider who answers, over a clock the test winds.
 */
import { PLACE, ASKS } from '../../src/quiz.ts';
import { Checks } from '../../src/checks.ts';
import { Talk } from '../../src/talk-session.ts';
import { TalkLog } from '../../src/talk-log.ts';
import { talkFacts } from '../../src/talk.ts';
import { Director } from '../../src/director.ts';
import { Plan, PLANS, bandOf } from '../../src/plan.ts';
import { Reserve } from '../../src/zones.ts';

export const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
export const MIN = 60000;

/**
 * A made-up ride: the real workout, a heart that follows it, the page's loop, and a rider who answers.
 * features: the list of new features to ask about (ride-checks.ts); r.event(type, detail) is an event of the ride's log.
 * reply(text, r) is called as each question ends; what it returns is said, or tapped with { tap }.
 */
export function ride({ plan = 'threshold', reply = () => null, watts = null, storage = store(), quiz = true, cue = null, hot = () => null, features = null }: { plan?: string; reply?: (...a: any[]) => any; watts?: any; storage?: any; quiz?: boolean; cue?: any; hot?: (...a: any[]) => any; features?: any } = {}) {
  let t = 1e9; const t0 = t; let timers = []; let hr = 95;
  const p = PLANS[plan].steps.length ? new Plan(PLANS[plan].steps) : null;
  const spoken = []; const calls = []; const trace = []; const shows = []; const said = [];
  const log = new TalkLog({ storage, now: () => t }); log.begin('ride', { build: 'test', openMic: true });
  const r = { spoken, calls, trace, shows, said, storage, log, paused: false, plan: p, elapsed: 0, watts: 100 };
  const director = new Director({ speak: (text) => spoken.push({ at: t - t0, text, part: p?.current()?.kind, rep: p?.current()?.rep, left: p?.left() }), chime: () => {}, now: () => t });
  const facts = () => {
    const step = p && !p.done ? p.current() : null;
    return talkFacts({ live: { watts: r.watts, hr: Math.round(hr), rpm: 88 }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs: r.elapsed, avgWatts: null }, coach: { mode: 'power', low: 100, high: 400, hot: hot(r) }, plan: p && !p.done ? p : null, paused: r.paused, step });
  };
  const checks = features && new Checks({ storage, list: features, trace: (type, d) => { trace.push([type, d]); log.add(type, d); } }); // wired as talk-ui.ts does
  const talk = new Talk({ checks, director, facts, storage, getKey: () => 'k', now: () => t, ask: async (k, q) => { calls.push(q); return { text: 'SKIP', usage: {} }; }, trace: (type, d = {}) => { trace.push([type, d]); log.add(type, d); checks?.seen(`talk:${type}`, d, t); }, show: (...a) => shows.push(a), setTimer: (fn, ms) => timers.push([t + ms, fn]), clearTimer: () => {} });
  type Rides = typeof r & { talk: Talk, director: Director, checks: Checks|null, now: () => number, event: (type: string, d?: Loose) => void, of: (type: string) => Loose[], asked: () => Loose[], go: (min: number) => Promise<Rides> };
  const ride: Rides = Object.assign(r, {
    talk, director, checks, now: () => t, event: (type, d = {}) => checks.seen(type, d, t),
    of: (type) => trace.filter(([k]) => k === type).map(([, d]) => d),
    asked: () => spoken.filter((s) => s.text === PLACE || Object.values(ASKS).includes(s.text)),
    go: async (min) => {
      for (const end = t + min * MIN; t < end;) {
        t += 1000;
        const due = timers.filter(([at]) => at <= t); timers = timers.filter(([at]) => at > t); due.forEach(([, fn]) => fn());
        if (!r.paused) { r.elapsed += 1000; p?.tick(1000, true); }
        const step = p && !p.done ? p.current() : null;
        r.watts = watts ? watts(r.elapsed) : step ? bandOf(step, 'power', 200).reduce((a, b) => a + b) / 2 : 100;
        hr += (70 + r.watts * 0.5 - hr) / 60;
        cue?.(r);
        talk.watch();
        if (((t - t0) / 1000) % 2 === 0) await talk.tick();
        const o = talk.quiz.open;
        if (o && o.ended === null && t >= o.until) {
          talk.quiz.voiceEnded(o.until);
          const a = reply(o.text, r);
          if (a) said.push([t + (a.after ?? 1500), a]);
        }
        for (const s of said.filter(([at]) => at <= t)) {
          said.splice(said.indexOf(s), 1);
          const a = s[1];
          if (a.tap) await talk.tapped(typeof a.tap === 'function' ? a.tap(talk.quiz.open) : a.tap);
          else for (const line of [a.say ?? a].flat()) { talk.words(line); talk.heard(line, 0.9); await new Promise((r) => { setImmediate(r); }); } // not waited for: the answer comes when they have finished
        }
      }
      return ride;
    },
  });
  talk.start({ quiz });
  checks?.seen('ride-on', {}, t);
  return ride;
}
export const onTrainer = (rest = {}) => (text) => (text === PLACE ? 'the trainer' : rest[text] ?? null);
/** Answers everything there is to answer about effort. */
export const all = onTrainer({ [ASKS.left]: 'about three minutes', [ASKS.effort]: 'seven', [ASKS.open]: 'my legs are burning' });
