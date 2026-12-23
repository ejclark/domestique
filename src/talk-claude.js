/**
 * Claude for the questions the ride can't answer by itself (ADR 0036). Optional: it runs only with the rider's own
 * API key, pasted in Settings or on the preflight row, kept only in this phone's storage under one name and sent only to
 * api.anthropic.com in a header. The key is never in the app's code, an address, the event log or diagnostics.
 *
 * Browser calls need the anthropic-dangerous-direct-browser-access header (platform.claude.com, Authentication,
 * "Requests sent from a browser"). The name is a fair warning: the docs advise against a key in a web page, so
 * Settings says to use a separate key with a spending limit. Plain fetch, not the SDK: the site has no build and
 * no dependencies (ADR 0008).
 */
import { POWER_ZONES } from './zones.js';
import { saidTime } from './talk.js';
import { notForClaude } from './key-kind.js';
import { K } from './saved.js';

export const CLAUDE_KEY = K.claude;
/** The medium model, Eric's pick (Dec 21). Prices per million tokens from the Claude models page, Dec 2026. */
export const MODEL = 'claude-sonnet-5-6';
export const PRICE = { in: 2, out: 10 };
const URL_ = 'https://api.anthropic.com/v1/messages';
const VERSION = '2026-10-21';
const TIMEOUT_MS = 12000;
/** Exchanges sent along: enough to hold a conversation and the numbers read out in it, without growing all ride. */
export const KEEP = 12;

/** @param {Storage} storage @returns {string|null} */
export const loadClaude = (storage) => storage.getItem(CLAUDE_KEY) || null;
/** @param {Storage} storage @param {string} key an empty key keeps nothing */
export function saveClaude(storage, key) {
  const k = String(key ?? '').trim();
  if (k) storage.setItem(CLAUDE_KEY, k);
  else storage.removeItem(CLAUDE_KEY);
}
/** @param {Storage} storage */
export const forgetClaude = (storage) => storage.removeItem(CLAUDE_KEY);

export const SYSTEM = `You are Domestique, a calm cycling coach talking out loud with a rider in the middle of an indoor ride. Your words are read by a phone's voice into a headset.

Be brief: the rider hears you over music and a class. An acknowledgement is two to four words, like "Loud and clear" or "Nice, fresh legs". A real answer is one short sentence, two at most, under 25 words. Don't repeat back what they said, add advice they didn't ask for, or apologise more than once. Never tell them how to talk to you. Plain words only: no lists, symbols or markdown. Say numbers the way a person would.

Each message gives the ride's live numbers, then what the rider said. The numbers are measured; "hold" is an estimate. When a sensor has no reading, the rider may read numbers out from the bike's own screen: use the latest ones they said in this conversation. Use only those two sources and never make up a reading. If you have neither, say you can't see it.

The words come from speech recognition, so some may be misheard, and a class instructor may be talking in the background. If you can't tell what the rider meant, ask them to say it again.

You can't write things down, file or remember them after this ride, so never promise to. The app does that by itself when the rider says "feedback".

You can't change settings, laps or the workout, so never say you did or will. The app changes laps by itself when the rider says it plainly: "lap every ten minutes", "lap every two miles", "turn laps off", or "lap" to mark one. If they want that and it hasn't happened, tell them those words.

Never tell the rider to go harder than their target. If they mention chest pain, faintness or trouble breathing beyond hard effort, tell them to stop and get help. You can ask a short question back when it helps.`;

/** Added when the words came from the open mic, where most of what is heard isn't for the coach. */
export const OPEN_MIC = `The microphone is open, so it also hears the class instructor, music and other people. If these words are not the rider talking to you, reply with exactly SKIP. The rider wants few interruptions, so when unsure, SKIP. If the rider is telling you a number or thinking out loud and an answer wouldn't add anything new, reply with exactly NOTED and you will still remember it. If the rider is telling you what they think of you or this app, what went wrong with it or what it should do, or wants something passed on to the people building it, reply with exactly FEEDBACK: the app then goes quiet and writes it down. Never say what they can already see. Now and then, when it would teach you both something, ask one short question.

You may have spoken first with a question. Their next words may answer it, even one word: react in a few words, and ask one natural follow-up only if they seem to want to talk. If they answer shortly, let it rest.`;

/** In place of what was heard, when the coach is to speak first. */
export const START_TALK = `The rider has been quiet for a while on an easy stretch. Speak first: one short, easy question, under 20 words, that picks up something they said earlier or helps the ride. Ask nothing they already answered. If nothing fits, reply with exactly SKIP.`;

/** The live numbers as one compact line. @param {ReturnType<import('./talk.js').talkFacts>} f */
export function factsLine(f) {
  const bits = [
    f.watts === null ? `power: no reading; FTP ${f.ftp} W, power zones 2 to 7 start at ${POWER_ZONES.slice(1).map((z) => Math.round(z.lo * f.ftp)).join(', ')} W` : `power ${f.watts} W${f.zone >= 0 ? `, zone ${f.zone + 1} ${POWER_ZONES[f.zone].name}, ${f.pct}% of FTP ${f.ftp} W` : ''}`,
    f.hold && f.hold.state !== 'rest' ? `hold ${f.hold.text} ${f.hold.unit}` : '',
    f.hr === null ? `heart rate: no reading; max ${f.maxHr}` : `heart rate ${f.hr}, zone ${f.hrZone + 1}, max ${f.maxHr}`,
    f.rpm === null ? '' : `cadence ${f.rpm}`,
    f.avgWatts === null ? '' : `average power ${f.avgWatts} W`,
    `ridden ${saidTime(f.elapsedMs)}`,
    f.step ? `now ${f.step.name}, ${saidTime(f.stepLeftMs)} left; workout ${saidTime(f.planLeftMs)} left` : 'no workout set',
    `target ${f.band.join(' to ')} ${f.mode === 'hr' ? 'bpm' : 'W'}`,
    f.next ? `next ${f.next.name}, ${saidTime(f.next.ms)}` : '',
    f.paused ? 'paused' : '',
  ];
  return bits.filter(Boolean).join('; ');
}

/**
 * The Messages API body. Thinking can't be turned off on this model, so effort is low and max_tokens leaves room
 * for it; past turns go as plain words, never thinking blocks.
 * @param {{said: string, facts: object, history: {said: string, reply: string}[], open?: boolean, starting?: boolean, aside?: string[]}} o aside: lines heard since
 *   the last reply that nobody answered; open: from the open mic; starting: the coach speaks first; unheard: the last reply was cut off before he heard it
 */
export function askRequest({ said, facts, history, open = false, starting = false, aside = [], unheard = null }) {
  const also = aside.length ? `Heard just before, and not answered (maybe not meant for you): ${aside.join('. ')}.\n` : '';
  const lost = unheard ? 'The rider never heard your last answer: you stopped when they went on talking. If it still matters, give it now with this one.\n' : '';
  const past = history.slice(-KEEP).flatMap((h) => [{ role: 'user', content: h.said ? `Heard: ${h.said}` : '(The rider was quiet, so you spoke first.)' }, { role: 'assistant', content: h.reply }]);
  return {
    model: MODEL,
    max_tokens: 1500,
    output_config: { effort: 'low' },
    system: open ? `${SYSTEM}\n\n${OPEN_MIC}` : SYSTEM,
    messages: [...past, { role: 'user', content: `Ride: ${factsLine(facts)}.\n${also}${lost}${starting ? START_TALK : `Heard: ${said}`}` }],
  };
}

/** Words a voice can read: no markdown, no dashes, units spelled out. @param {string} t */
const spoken = (t) => t.replace(/[*_`#]+/g, '').replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/(\d)\s?W\b/g, '$1 watts').replace(/\bbpm\b/g, 'beats').replace(/\s+/g, ' ').trim();

/** A 200 answer as words to say, or why there are none. @param {object} json */
export function readReply(json) {
  const usage = json?.usage;
  const text = spoken((json?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join(' '));
  if (json?.stop_reason === 'refusal') return { error: 'declined', usage };
  if (json?.stop_reason === 'max_tokens') return { error: 'cut', usage };
  return text ? { text, usage } : { error: 'empty', usage };
}

const STATUS = { 401: 'key', 403: 'key', 402: 'limit', 429: 'limit', 400: 'request', 404: 'request' };

/**
 * One call, never retried: a late answer is no use mid-ride.
 * @param {string} key @param {object} body @param {{fetchImpl?: typeof fetch, timeoutMs?: number}} [o]
 * @returns {Promise<{text?: string, error?: string, status?: number, usage?: object}>}
 */
export async function askClaude(key, body, { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {}) {
  try {
    const res = await fetchImpl(URL_, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': VERSION, 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const why = await res.json().catch(() => null);
      const said = why?.error?.message ?? '';
      // no credit left and the rider's own spending limit both arrive as a 400 (platform.claude.com, Rate limits), so the message is read for them
      return { error: /credit balance/i.test(said) ? 'limit' : /API usage limits/i.test(said) ? 'cap' : STATUS[res.status] ?? 'busy', status: res.status };
    }
    return readReply(await res.json());
  } catch (err) {
    return { error: err?.name === 'TimeoutError' ? 'slow' : 'offline' };
  }
}

/**
 * "Test the connection": one tiny question, and the result in words.
 * @param {string} key @param {{fetchImpl?: typeof fetch}} [o] @returns {Promise<{ok: boolean, text: string, usage?: object}>}
 */
export async function testClaude(key, o) {
  const r = await askClaude(key, { model: MODEL, max_tokens: 1000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with the one word: ready' }] }, o);
  return r.text ? { ok: true, text: 'Connected. Start a ride and just talk: the mic comes on by itself.', usage: r.usage } : { ok: false, error: r.error, text: WHY[r.error] ?? WHY.busy, usage: r.usage };
}

/**
 * A pasted key, from Settings or the preflight row: looked at, tested, then kept. One that Claude turns down isn't kept, so the key
 * before it stays; one with no credit left, or no signal to test it, is.
 * @param {Storage} storage @param {string} raw @param {{fetchImpl?: typeof fetch}} [o] @returns {Promise<{ok: boolean, kept: boolean, untested?: boolean, text: string}>}
 */
export async function tryClaude(storage, raw, o) {
  const key = String(raw ?? '').trim();
  const why = key ? notForClaude(key) : 'Paste your key first.';
  if (why) return { ok: false, kept: false, text: why };
  const r = await testClaude(key, o);
  if (r.error === 'key') return { ok: false, kept: false, text: `${r.text} It wasn't kept.` };
  saveClaude(storage, key);
  return { ok: r.ok, kept: true, untested: ['offline', 'slow', 'busy'].includes(r.error), text: r.ok ? `${r.text} That test cost ${costSaid(costUsd(r.usage))}.` : r.text };
}

/** Money in words: under a cent reads as that, not as $0.00. @param {number} usd */
export const costSaid = (usd) => (usd < 0.01 ? 'under 1 cent' : `about ${Math.round(usd * 100)} cents`);

/** What went wrong, and what to do, in words. */
export const WHY = {
  key: 'Claude turned this key down. Check that you copied all of it, or make a new one.',
  limit: 'The key works, but it has no credit left or has hit its limit. Check Billing and Limits in the Claude Console.',
  cap: 'This key has reached its spending limit for now. If someone gave it to you, ask them. If it is yours, raise it under Spend limits in the Claude Console.',
  offline: "Couldn't reach Claude. Check your signal and try again.",
  slow: 'Claude took too long to answer. Try again.',
  busy: 'Claude is busy right now. Try again in a minute.',
  request: 'Claude refused the request. That is ours to fix: use Copy diagnostics below.',
  declined: "Claude won't answer that one.",
  cut: "The answer didn't finish. Try again.",
  empty: 'Claude sent an empty answer. Try again.',
};

/** Dollars for one answer, from the tokens the API counted. @param {{input_tokens?: number, output_tokens?: number}} [u] */
export const costUsd = (u) => ((u?.input_tokens ?? 0) * PRICE.in + (u?.output_tokens ?? 0) * PRICE.out) / 1e6;
