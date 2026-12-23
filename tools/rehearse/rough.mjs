/**
 * The coach on a phone as bad as a real one (ADR 0036, "What a real ride showed"): words reach the page late, a line stays open while a class or music
 * plays on, the rider goes on just as the answer starts, a cue is in the way. The real talk code over a pretend phone and a
 * pretend Claude (test/fixtures/wired.mjs); every word is made up. No call leaves the machine.
 *
 *   node tools/rehearse/rough.mjs [--json]
 *
 * It times what a rider feels, not what the code did: from the last word leaving his mouth to an answer he can really hear,
 * one that plays to its end or for HEARD_MS. An answer cut off as it starts is no answer. NEVER: none within half a minute.
 * The first try at this (lag.mjs) timed the first sound from a tidy phone, said 2 seconds, and a real ride felt like 10 to 30.
 */
import { wired, store } from '../../test/fixtures/wired.mjs';
import { Outbox } from '../../src/send-note.js';

/** Long enough to have got something out of it. */
export const HEARD_MS = 1500;
export const NEVER = 30000;
const WORD = 350;
const ANSWER = 'You are doing well so hold it there and let your heart rate settle.';
/** How late words reach the page. A guess: Chrome doesn't say, and the ride report is what will tell. */
export const LATE = [200, 900];
/** How long after the last word the phone calls a line finished, in a room that lets it. */
const FINAL = 700;

const TAP = 'Coach, how is my ride going so far?';
const ASK = 'should I ease off a little now';
/** What the pretend Claude makes of a line. */
const reply = (q) => {
  const said = String(q.messages.at(-1).content);
  if (/^(They have|Feedback:)/.test(said)) return 'SHORT: Wants bigger numbers.\nASK: none';
  const heard = said.split('Heard: ').at(-1);
  if (/dial/.test(heard)) return 'FEEDBACK';
  if (/ease off|how is my ride/.test(heard)) return ANSWER;
  return /strange/.test(heard) ? 'NOTED' : 'SKIP';
};

/** @param {number} late ms from the mouth to the page */
function phone(late) {
  const r = wired({ ms: 1100, reply, outbox: (o) => new Outbox({ ...o, build: () => 'x' }) });
  let due = [];
  const wait = async (ms) => {
    for (const end = r.now() + ms; r.now() < end;) {
      await r.wait(100);
      for (const d of due.filter((x) => x.at <= r.now())) r.hears(d.text, d.final);
      due = due.filter((x) => x.at > r.now());
    }
  };
  const hears = (text, final, inMs = 0) => due.push({ at: r.now() + late + inMs, text, final });
  /** He says this; resolves as the last word is out. @param {{final?: number|null, before?: string}} [o] final: the phone finishes the line this much later, null: never; before: words of the same line, already said */
  const says = async (text, { final = FINAL, before = '' } = {}) => {
    const w = text.split(' ');
    for (let i = 1; i <= w.length; i++) { hears([before, ...w.slice(0, i)].join(' ').trim(), false); await wait(WORD); }
    if (final !== null) hears(`${before} ${text}`.trim(), true, final - WORD);
    return r.now() - WORD;
  };
  return { r, wait, says };
}
/** An exchange a moment ago, so a plain line is taken as the rider's. */
const chat = async (p) => { await p.says('how is my ride going then'); await p.wait(14000); };
const started = async (p, n = 1) => { for (let i = 0; i < 200 && p.r.spoken.length < n; i++) await p.wait(100); };

/** Each: what happens, and when the wait began. */
export const CASES = {
  'a question, quiet room': async (p) => p.says(ASK),
  'goes on just as the answer starts': async (p) => { await p.says(ASK); await started(p); return p.says('my legs feel kind of strange today'); },
  'a word or two as it starts, and no more': async (p) => { await p.says(ASK); await started(p); return p.says('phew right', { final: null }); },
  'the line stays open, music playing': async (p) => p.says(ASK, { final: 6000 }),
  'feedback, plainly said': async (p) => { await chat(p); return p.says('I would like the numbers on the dial to be bigger'); },
  'feedback in two halves': async (p) => { await chat(p); await p.says('I want something on the dial to be'); await p.wait(1800); return p.says('bigger and a bit bolder'); },
  'a tap, a class talking on': async (p) => { const t = p.r.now(); p.r.talk.said(TAP, 'tap'); await started(p); await p.says('three more breaths and then we climb'); return t; },
  'a cue gets there first': async (p) => { const t = await p.says(ASK); await p.wait(1700); p.r.director.say('Pick it up a little, twelve watts more will do it nicely.', 'step'); return t; },
  'is anybody there': async (p) => { await chat(p); await p.says('phew'); await p.wait(3000); return p.says('hello'); },
};

/** How long until his icon says the coach has it (gear.js); on already, no time at all. */
const signOf = (signs, from) => {
  const on = signs.findLast((s) => s.at <= from)?.sign ? 0 : (signs.find((s) => s.at >= from && s.sign)?.at ?? Infinity) - from;
  return Math.min(NEVER, on);
};

/** One case on one phone: how long until he hears an answer, and how many were cut off on the way. */
export async function once(run, late) {
  const p = phone(late);
  await p.wait(12000);
  const from = await run(p);
  await p.wait(NEVER + 2000);
  const mine = p.r.spoken.filter((s) => s.from >= from && !/^Pick it up/.test(s.text));
  const hit = mine.find((s) => !s.cut || s.to - s.from >= HEARD_MS);
  return { felt: hit ? Math.min(NEVER, hit.from - from) : NEVER, first: mine.length ? mine[0].from - from : NEVER, cut: p.r.spoken.filter((s) => s.cut && s.to - s.from < HEARD_MS).length, sign: signOf(p.r.signs, from), report: p.r.log.sessions.at(-1) };
}

/** Every case on every phone; the worst of them counts. @returns {Promise<{name: string, felt: number, first: number, cut: number}[]>} */
export async function rough() {
  const rows = [];
  for (const [name, run] of Object.entries(CASES)) {
    const all = await Promise.all(LATE.map((late) => once(run, late)));
    rows.push({ name, ...Object.fromEntries(['felt', 'first', 'cut', 'sign'].map((k) => [k, Math.max(...all.map((x) => x[k] ?? NaN))])) });
  }
  return rows;
}

if (process.argv[1]?.endsWith('rough.mjs')) {
  const rows = await rough();
  const s = (ms) => (ms >= NEVER ? 'never' : Number.isNaN(ms) ? '-' : `${(ms / 1000).toFixed(1)} s`).padStart(7);
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(`${r.name.padEnd(42)} an answer he hears ${s(r.felt)}, first sound ${s(r.first)}, cut off ${r.cut}, a sign on screen ${s(r.sign)}`);
}
