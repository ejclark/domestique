/**
 * A ride's talk with everything wired as the page wires it, over a clock the test winds: a microphone that hears words as
 * they are said, the phone's voice with real line lengths, the coach's cues, the ride's log, and Claude played by the
 * test. Used by the acceptance tests of the voice coach.
 */
import { Talk } from '../../src/talk-session.ts';
import { Listener } from '../../src/talk-listen.ts';
import { TalkLog } from '../../src/talk-log.ts';
import { talkFacts, understand } from '../../src/talk.ts';
import { coachVoice, freshLine } from '../../src/talk-ui.ts';
import { Director, speechMs } from '../../src/director.ts';
import { Hush, BACK } from '../../src/hush.ts';
import { Reserve } from '../../src/zones.ts';

export const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
export const facts = (hot = null) => talkFacts({ live: { watts: 96, hr: 124, rpm: 61 }, ftp: 174, maxHr: 190, reserve: new Reserve(174), snap: { elapsedMs: 9e4, avgWatts: 90 }, coach: { mode: 'power', low: 90, high: 130, hot }, plan: null });

/**
 * The page's own wiring over a clock: a microphone that hears words as they are said, the phone's voice with real line
 * lengths, the coach's cues, the ride's log, and Claude played by the test.
 */
export function wired({ reply = () => 'Nice.', ms = 1000 }: { reply?: (...a: any[]) => any; ms?: number } = {}) {
  let t = 0; let id = 0; let q = []; let rec = null;
  const now = () => t;
  const setTimer = (fn, d) => { q.push({ id: ++id, at: t + d, fn }); return id; };
  const clearTimer = (h) => { q = q.filter((x) => x.id !== h); };
  const s: { hot: { kind: string, hr: number, over: boolean }|null, reply: typeof reply, usage?: object } = { hot: null, reply }; const spoken = []; const asked = []; const tones = [];
  let line = null; // what the phone is saying: { text, from, to }
  const speaking = () => Boolean(line) && t < line.to;
  const director = new Director({
    now, chime: (k) => tones.push(k), hush: () => { if (speaking()) { line.to = t; spoken.at(-1).to = t; spoken.at(-1).cut = true; } },
    speak: (text) => { if (speaking()) spoken.at(-1).to = t; line = { text, from: t, to: t + speechMs(text) * 0.8 }; spoken.push({ text, from: t, to: line.to, end: line.to }); talk.echo.said(text, { cue: true }); const said = line; setTimer(() => talk.started(text), 100); setTimer(() => { if (line === said) director.ended(text); }, line.to - t); },
  });
  const log = new TalkLog({ storage: store(), now });
  const hush = new Hush(); const shown = []; // what the strip shows, and the rider's hush, as talk-ui.ts wires them
  const setHush = (on, by = 'voice') => { director.hushed = hush.on = on; talk.unsaid('hush'); director.drop(); log.add('hush', { act: on ? 'hushed' : 'back', by }); if (!on) talk.say(() => BACK); };
  director.muted = (text, o) => hush.holds(text, { ...o, hot: Boolean(s.hot) });
  const talk = new Talk({
    onHush: (on) => setHush(on), show: (x) => { if (x) shown.push(x); }, director, facts: () => facts(s.hot), getKey: () => 'k', now, setTimer, clearTimer, busy: speaking, playing: speaking, trace: (type, d) => log.add(type, d),
    ask: (k, r) => new Promise((done) => { asked.push(r); const text = s.reply(r); setTimer(() => done({ text, usage: s.usage ?? {} }), ms); }),
  });
  director.yielding = () => talk.riderTalking();
  class R { declare onend: () => void; declare onstart: () => void; constructor() { rec = this; } start() { this.onstart?.(); } abort() { this.onend?.(); } }
  const mic = new Listener({ Recognition: R, now, setTimer, clearTimer, coachTalking: coachVoice({ director, speaking, now }), onWords: (w) => talk.words(w), onSame: () => talk.same(), urgent: (x) => understand(x) === 'unwell', soon: (x) => talk.soon(x), onHeard: (...a) => talk.heard(...a), onState: () => {} });
  const signs = []; // what his icon shows, each change of it
  const flush = () => new Promise((r) => setImmediate(r));
  const step = async () => {
    t += 100;
    for (const x of q.filter((y) => y.at <= t).sort((a, b) => a.at - b.at)) { q = q.filter((y) => y !== x); x.fn(); }
    await flush();
    mic.coachTalking();
    const { sign, by } = talk.signal(); if (sign !== signs.at(-1)?.sign) signs.push({ at: t, sign, by });
    if (!speaking()) director.release((h) => freshLine(h, facts(s.hot)));
  };
  const hears = (text, isFinal) => rec.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: 0.95 }], { isFinal })] });
  const wait = async (d) => { for (const end = t + d; t < end;) await step(); };
  /** Someone says this, a word every 350 ms; the phone marks it finished at the end. */
  const talks = async (text, { finish = true }: { finish?: boolean } = {}) => {
    const words = text.split(' ');
    for (let i = 1; i <= words.length; i++) { hears(words.slice(0, i).join(' '), false); await wait(350); }
    if (finish) hears(text, true);
  };
  log.begin('ride', { build: 'x', openMic: true }); talk.start(); mic.start();
  return { hears, hush, setHush, shown, talk, mic, director, log, spoken, asked, tones, signs, s, wait, talks, now, end: () => rec.onend?.(), lines: (type) => log.sessions.at(-1)?.lines.filter((l) => l[1] === type).map((l) => l[2]) ?? [], said: () => spoken.map((x) => x.text) };
}
