/**
 * A talk out loud for Claude Code on the laptop (how-said-talk.html, ADR 0146): the same prompt as the API gets (src/talk-partner.js), a turn as one message, and an
 * answer in one field.
 */
export { ANSWER_MS, SYSTEM } from '../../src/talk-partner.js';

export const SCHEMA = { type: 'object', additionalProperties: false, required: ['say'], properties: { say: { type: 'string' } } };
/** As many exchanges as the page sends. */
const KEEP = 40;

/** @param {import('../../src/talk-partner.js').Turn} turn */
export const talkText = ({ said, history }) => `${history.length ? `The talk so far:\n${history.slice(-KEEP).map((h) => `They said: ${h.said}\nYou said: ${h.reply}${h.cut ? ' (They started talking before you had finished.)' : ''}`).join('\n')}\n\n` : ''}They said: ${said}`;

/** What the server takes in from the page, and nothing else. @returns {import('../../src/talk-partner.js').Turn|null} */
export function readTurn(j) {
  const text = (v, max) => typeof v === 'string' && v.length <= max;
  if (!text(j?.said, 60000) || !j.said.trim() || !Array.isArray(j.history) || j.history.length > KEEP || !j.history.every((h) => text(h?.said, 60000) && text(h.reply, 4000))) return null;
  return { said: j.said, history: j.history.map(({ said, reply, cut }) => ({ said, reply, cut: Boolean(cut) })) };
}
