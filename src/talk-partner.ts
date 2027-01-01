/**
 * Claude as somebody to think out loud with (how-said-talk.html, ADR 0151): what it is told, what it gets, and how its answer is read. The prompt is the same
 * whether a talk has the marks or not, so the words that come are all that differs. Who answers is one of the two the coach has (ADR 0036, 0075): the API with
 * his own key, or Claude Code on the laptop that serves the page.
 */
import { MODEL, WHY, askClaude, loadClaude, spoken } from './talk-claude.ts';
import { LAPTOP_WHY, askLaptop, laptopMark } from './strength/mind.ts';

export const SYSTEM = `You are Claude, in a talk out loud with one person who thinks by talking. A computer voice reads your words to them.

They use these talks to get their thoughts out and to land on what they really want. Listen for the point under the words, then give the one thing that helps most right now: what you take them to mean, in far fewer words than they used; or the weak spot in it; or the question that would settle it. Push back when there is a reason to, and give the reason. When you see nothing wrong, say so plainly. Don't make up an objection, and don't flatter. If they have gone round for a while without saying what they want to happen, ask them what the ask is, once.

Be short: one to three sentences, under 50 words, the way a good friend talks. At most one question, and only as the last thing you say. Don't open by repeating what they said or by praising it. Plain words only: no lists, symbols or markdown.

A machine wrote down what they said. Some words are misheard, so go by the sense, and when a word matters and doesn't fit, ask. Some of it may also show how it was said: a WORD in capitals was louder, higher or longer than is usual for them; [1.2 s silence] is a pause inside their talk; [slower] and [faster] are about the words that follow; after [again] they said the word a second time. That was measured, and it can be wrong. Silences are nearly always right; most words they lean on are missed, so a word without a mark says nothing. Use it as a listener would, to tell what they mean. Never mention any of it, or how they sounded, or whether you can hear them.

You can't look anything up, write anything down or do anything outside this talk, so never say that you did or will.`;
/** Exchanges sent along: a whole talk of half an hour. */
const KEEP = 40;
/** How long an answer may take, ms: he is at his desk, not in the middle of a set. */
export const ANSWER_MS = 30000;
const CUT = '(They started talking before you had finished.)';

/** @typedef {{said: string, history: {said: string, reply: string, cut?: boolean}[]}} Turn reply: as much of it as he heard */
export type Turn = {said: string, history: {said: string, reply: string, cut?: boolean}[]};
/** The Messages API body. */
export const talkRequest = ({ said, history }: Turn) => ({
  model: MODEL, max_tokens: 1500, output_config: { effort: 'low' }, system: SYSTEM,
  messages: [...history.slice(-KEEP).flatMap((h) => [{ role: 'user', content: h.said }, { role: 'assistant', content: h.reply }]), { role: 'user', content: `${history.at(-1)?.cut ? `${CUT}\n` : ''}${said}` }],
});
/** What Claude Code answers (tools/local/talk.mts), back to words. */
export function readTalk(text: string): string|null { try { const { say } = JSON.parse(text); return typeof say === 'string' && spoken(say) ? spoken(say) : null; } catch { return null; } }

/** An answer in pieces a voice can take one after the other, so that what he heard of it is known. */
export const pieces = (text: string) => text.split(/(?<=[.?!]["”’)]?)\s+/).map((s) => s.trim()).filter(Boolean);

export function createPartner({ storage, mark = laptopMark(), fetchImpl = (url, o) => globalThis.fetch(url, o) }: {storage: ReadsShelf, mark?: string|null, fetchImpl?: typeof fetch}): {by: 'api'|'laptop', ready: () => boolean, ask: (turn: Turn) => Promise<{text?: string, why?: string, usage?: Loose}>} {
  const why = (r) => r.why ?? LAPTOP_WHY[mark ? r.error : ''] ?? WHY[r.error] ?? WHY.busy;
  if (mark) return { by: 'laptop', ready: () => true, ask: async ({ said, history }) => {
    const r = await askLaptop(mark, { said, history: history.slice(-KEEP) }, fetchImpl, { path: '/local/talk', ms: ANSWER_MS + 1000 }), text = r.text && readTalk(r.text);
    return text ? { text } : { why: why(r.text ? { error: 'empty' } : r) };
  } };
  return { by: 'api', ready: () => Boolean(loadClaude(storage)), ask: async (turn) => {
    const r = await askClaude(loadClaude(storage), talkRequest(turn), { fetchImpl, timeoutMs: ANSWER_MS });
    return r.text ? r : { usage: r.usage, why: why(r) };
  } };
}
