/**
 * The one plug for the coach's thinking (ADR 0075). What goes in is always the same: what they said, the workout as lines
 * (situation() in buddy-claude.ts) and the talk so far. What comes out is always the same: text that readBuddy() reads, or
 * an error. Who answers sits behind it, and the coach can't tell:
 *
 *   api     Anthropic's API with the lifter's own key: the public site, always
 *   laptop  Claude Code on the machine that serves the page (tools/local/), for the owner's own use while building
 *
 * The laptop answers only when the page itself says so, by a mark its own server writes into it. The public page has no
 * mark, so it never looks for a helper on anyone's machine.
 */
import { askClaude, loadClaude } from '../talk-claude.ts';
import { buddyRequest } from './buddy-claude.ts';

/** Longest wait for the laptop: the API's own (talk-claude.ts), and a little for the helper to say why. */
const LAPTOP_MS = 13000;

/** What to do about it, for the troubles only the laptop has. The rest are the API's words (WHY in talk-claude.ts). */
export const LAPTOP_WHY = {
  key: "Claude Code isn't signed in on the laptop. Run claude auth login there, then ask me again.",
  missing: "The laptop can't find Claude Code.",
  old: 'Claude Code on the laptop is too old. Run claude update there.',
  limit: 'Your Claude plan has reached its limit for now.',
};

/** The mark the laptop's server wrote into this page, or null. */
export function laptopMark(doc: Document = globalThis.document, loc: Location = globalThis.location) {
  return loc?.hostname === 'localhost' ? doc?.querySelector?.('meta[name="coach-laptop"]')?.content || null : null;
}

/**
 *
 *
 * @returns key: something to think with, or null
 */
export type Turn = {said: string, situation: string, history: {said: string, reply: string}[]};
export type Answer = {text?: string, error?: string, why?: string, status?: number, usage?: Loose, by?: string, parts?: Loose};
export function createMind({ storage, mark = laptopMark(), fetchImpl = (...a: Parameters<typeof fetch>) => globalThis.fetch(...a) }: {storage: KeepsShelf, mark?: string|null, fetchImpl?: typeof fetch}): {by: 'api'|'laptop', key: () => string|null, ask: (key: string, turn: Turn) => Promise<Answer>} {
  if (!mark) return { by: 'api', key: () => loadClaude(storage), ask: (key, turn) => askClaude(key, buddyRequest(turn), { fetchImpl }) };
  return { by: 'laptop', key: () => mark, ask: (_, turn) => askLaptop(mark, turn, fetchImpl) };
}

/** One turn, to the server this page came from. @param {{path?: string, ms?: number}} [o] another door of the same server, for how-said-talk.html (ADR 0151) */
export async function askLaptop(mark, turn, fetchImpl, { path = '/local/coach', ms = LAPTOP_MS }: { path?: string; ms?: any } = {}): Promise<Answer> {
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
