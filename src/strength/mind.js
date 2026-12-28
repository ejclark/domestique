/**
 * The one plug for the coach's thinking (ADR 0075). What goes in is always the same: what they said, the workout as lines
 * (situation() in buddy-claude.js) and the talk so far. What comes out is always the same: text that readBuddy() reads, or
 * an error. Who answers sits behind it, and the coach can't tell:
 *
 *   api     Anthropic's API with the lifter's own key: the public site, always
 *   laptop  Claude Code on the machine that serves the page (tools/local/), for the owner's own use while building
 *
 * The laptop answers only when the page itself says so, by a mark its own server writes into it. The public page has no
 * mark, so it never looks for a helper on anyone's machine.
 */
import { askClaude, loadClaude } from '../talk-claude.js';
import { buddyRequest } from './buddy-claude.js';
import { plainRequest } from './idea.js';
import { sortRequest } from './sort-talk.js';

/** Longest wait for the laptop: the API's own (talk-claude.js), and a little for the helper to say why. */
const LAPTOP_MS = 13000;
/** Nobody waits for this one: it comes after the workout. */
const SORT_MS = 60000;

/** What to do about it, for the troubles only the laptop has. The rest are the API's words (WHY in talk-claude.js). */
export const LAPTOP_WHY = {
  key: "Claude Code isn't signed in on the laptop. Run claude auth login there, then ask me again.",
  missing: "The laptop can't find Claude Code.",
  old: 'Claude Code on the laptop is too old. Run claude update there.',
  limit: 'Your Claude plan has reached its limit for now.',
};

/** The mark the laptop's server wrote into this page, or null. @param {Document} [doc] @param {Location} [loc] */
export function laptopMark(doc = globalThis.document, loc = globalThis.location) {
  return loc?.hostname === 'localhost' ? doc?.querySelector?.('meta[name="coach-laptop"]')?.content || null : null;
}

/**
 * @typedef {{said: string, situation: string, history: {said: string, reply: string}[]}} Turn
 * @typedef {{text?: string, error?: string, why?: string, status?: number, usage?: object, by?: string, parts?: object}} Answer
 * @param {{storage: Storage, mark?: string|null, fetchImpl?: typeof fetch}} o
 * @returns {{by: 'api'|'laptop', key: () => string|null, ask: (key: string, turn: Turn) => Promise<Answer>, plain: (key: string, said: string) => Promise<Answer>, sort: (key: string, lines: string) => Promise<Answer>}} key: something to think with, or null; plain: an idea as one clean line (idea.js); sort: which lines of a transcript stay (sort-talk.js)
 */
export function createMind({ storage, mark = laptopMark(), fetchImpl = (...a) => globalThis.fetch(...a) }) {
  if (!mark) return { by: 'api', key: () => loadClaude(storage), ask: (key, turn) => askClaude(key, buddyRequest(turn), { fetchImpl }), plain: (key, said) => askClaude(key, plainRequest(said), { fetchImpl }), sort: (key, lines) => askClaude(key, sortRequest(lines), { fetchImpl, timeoutMs: SORT_MS }) };
  return { by: 'laptop', key: () => mark, ask: (_, turn) => askLaptop(mark, turn, fetchImpl), plain: (_, said) => askLaptop(mark, { said }, fetchImpl, '/local/plain'), sort: (_, said) => askLaptop(mark, { said }, fetchImpl, '/local/sort', SORT_MS) };
}

/** One turn, to the server this page came from. @returns {Promise<Answer>} */
async function askLaptop(mark, turn, fetchImpl, path = '/local/coach', ms = LAPTOP_MS) {
  try {
    const res = await fetchImpl(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-coach-laptop': mark },
      body: JSON.stringify(turn),
      signal: AbortSignal.timeout(ms),
    });
    const { text, error, parts } = await res.json();
    return { by: 'laptop', parts, ...(text ? { text } : { error: error ?? 'busy', why: LAPTOP_WHY[error] }) };
  } catch (err) {
    return { by: 'laptop', error: err?.name === 'TimeoutError' ? 'slow' : 'offline' };
  }
}
