/**
 * How hard the workout was, asked at its end and only kept: nothing about the next one follows from it. Pure; body-log.js keeps
 * the answers, on this phone only.
 */
import { numberIn, plain } from '../../lap-rule.js';

export const ASK_LINE = 'How hard was it, 1 to 10?';

/** What may stand around the number and mean nothing. Anything else ("rest two minutes longer") is not an answer to this. */
const FILL = /\b(um|uh|hmm|oh|well|so|yeah|yes|no|okay|ok|like|about|around|maybe|probably|pretty much|id|i would|ill|say|give it|call it|make it|lets|it was|that was|it felt|that felt|felt|was|i think|just|a|an|the|solid|strong|hard|good|easy|definitely|actually|buddy|coach)\b/g;
/** The number in an answer to it, out loud: "a seven", "eight out of ten", "like a 9". Null: something else was said. */
export function hardIn(text) {
  const t = plain(text).replace(/\bout of (10|ten)\b/g, ' ').replace(FILL, ' ').replace(/\s+/g, ' ').trim().replace(/^(ate)$/, 'eight').replace(/^(to|too)$/, 'two').replace(/^(for)$/, 'four').replace(/^(won)$/, 'one');
  if (!/^\w+(\.\d+)?$/.test(t) && !/^\w+ point \w+$/.test(t)) return null;
  const n = numberIn(t);
  return n !== null && n >= 1 && n <= 10 ? Math.round(n) : null;
}
