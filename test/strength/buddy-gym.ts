/**
 * A made-up gym for the buddy's tests: a clock wound by hand, a voice that takes as long as real speech, a lifter
 * whose lines arrive word by word, and a stand-in for Claude. No network, no key, no real words from anyone.
 */
import { Buddy } from '../../src/strength/buddy.ts';
import { buddyRequest } from '../../src/strength/buddy-claude.ts';
import { BuddyLog } from '../../src/strength/buddy-log.ts';
import { Echo } from '../../src/strength/buddy-echo.ts';
import { Session } from '../../src/strength/session.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { memoryStorage } from '../../src/strength/store.ts';
import { finishLine } from '../../src/strength/words.ts';
import { Limits } from '../../src/strength/limits-live.ts';
import { speechMs } from '../../src/director.ts';

export const WORKOUT = { name: 'Day T', items: [
  { ex: 'goblet-squat', sets: 2, low: 8, high: 12, reps: 10, weight: 25, guess: true },
  { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 20, guess: true },
] };
/** A Claude answer with every field. */
export const says = (say, more = {}) => ({ text: JSON.stringify({ say, sets: [], weight: 'same', act: 'none', ...more }), usage: { input_tokens: 900, output_tokens: 60 } });

/** A buddy with what its other files put on it (the last line of buddy.ts). */
type Whole = Buddy & typeof import('../../src/strength/buddy-commands.ts').commands & typeof import('../../src/strength/buddy-asks.ts').asks & typeof import('../../src/strength/why.ts').why & typeof import('../../src/strength/room.ts').room;
export function gym({ technique = null, teach = () => false, fresh = () => false, turned = () => false, key = 'k', reply = () => says('Fair enough.'), replyMs = 1000, workout = WORKOUT, superset = false, warmup = false, mic = true, kit = DEFAULT_KIT, at = 1_000_000, history, hurt = null, room = false, check = null, afterGear = undefined, ears = undefined }: { technique?: any; teach?: (...a: any[]) => any; fresh?: (...a: any[]) => any; turned?: (...a: any[]) => any; key?: string; reply?: (...a: any[]) => any; replyMs?: number; workout?: any; superset?: boolean; warmup?: boolean; mic?: boolean; kit?: any; at?: number; history?: any; hurt?: any; room?: boolean; check?: any; afterGear?: any; ears?: any; named?: boolean } = {}) {
  let t = at;
  const now = () => t;
  const spoken = []; // { at, text, cut }
  let until = 0;
  const voice = {
    say: (text) => { spoken.push({ at: t, text, cut: false }); until = t + speechMs(text); },
    cut: () => { if (t < until) spoken.at(-1).cut = true; until = 0; },
    active: () => t < until,
  };
  const calls: { at: number, key: string|null, body: ReturnType<typeof buddyRequest> }[] = [];
  const due = [];
  const storage = memoryStorage();
  const log = new BuddyLog({ storage, now });
  const session = new Session(buildSteps(workout, { superset, kit, warmup }));
  const events = [];
  const play = (evs) => {
    events.push(...evs.map((e) => ({ at: t, ...e })));
    b.events(evs);
    if (evs.some((e) => e.type === 'finished')) b.closing(), b.finished(finishLine({ setsDone: session.log.length, minutes: 20, upCount: 0 }));
  };
  const g: { spoken: typeof spoken, calls: typeof calls, storage: typeof storage, log: BuddyLog, session: Session, events: typeof events, stopped: number, limits?: Limits, buddy?: Buddy } = { spoken, calls, storage, log, session, events, stopped: 0 };
  const limits = new Limits({ session, kit, workout, history, sore: hurt?.sore ?? [] });
  g.limits = limits;
  const b = new Buddy({ afterGear, ears,
    technique, teach, fresh, turned, limits, hurt, session, name: workout.name, kit, voice, echo: new Echo({ now }), log, now, room, check: check?.(session) ?? null, getKey: () => key, play,
    ask: (k, turn) => new Promise((ok) => { const body = buddyRequest(turn); calls.push({ at: t, key: k, body }); due.push({ at: t + replyMs, go: () => ok(reply(body, calls.length)) }); }),
    onStart: () => play(session.start(t)), onStop: () => { g.stopped += 1; },
  });
  g.buddy = b;
  log.begin({ name: workout.name, build: 'test' });
  if (mic) b.mic('listening');
  b.intro();
  const micro = () => new Promise((ok) => setImmediate(ok));
  /** Wind the clock on, a quarter second at a time, as the page does. */
  const wait = async (sec) => {
    for (const end = t + sec * 1000; t < end;) {
      t += 250;
      for (const d of due.splice(0).sort((a, b2) => a.at - b2.at)) { if (d.at <= t) { d.go(); await micro(); } else due.push(d); }
      b.tick();
      if (session.phase !== 'ready') play(session.tick(t));
      limits.tick();
    }
  };
  /** Say a line: words come in as they're spoken, then the whole line lands 0.6 s after the last word. */
  const say = async (text, { conf = 0.95, settle = 0.75 }: { conf?: number; settle?: number } = {}) => {
    const w = text.split(' ');
    let over = false;
    for (let i = 0; i < w.length; i += 2) {
      over ||= voice.active();
      b.words(w.slice(0, i + 2).join(' '));
      await wait(0.75);
    }
    await wait(settle);
    b.heard(text, conf, over);
  };
  /** A tap whose answer the buddy says. */
  const tap = (fn) => { const line = fn(); if (line) b.reply(line); };
  /** Reps left, tapped, as the page does it. */
  const left = (n) => { const row = session.log[session.pending]; play(session.rir(n, t)); tap(() => limits.follow(row)); };
  const since = (at) => spoken.filter((s) => s.at >= at).map((s) => s.text);
  return Object.assign(g, { b: b as Whole, buddy: b as Whole, limits, go: undefined as ((sec: number) => Promise<void>)|undefined, now, wait, say, play, tap, left, since, voice, last: () => spoken.at(-1)?.text ?? '', all: () => spoken.map((s) => s.text).join('\n') });
}
