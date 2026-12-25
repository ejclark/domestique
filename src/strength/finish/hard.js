/**
 * How hard the workouts were, and what follows: one answer is only kept. Two 9s or 10s in a row take one set off each lift the
 * next time, and they can keep it full. A pair counts once: a third hard one alone changes nothing, a fourth does. Our own rule,
 * not from a study. Pure; body-log.js keeps the answers, on this phone only.
 */
import { numberIn, plain } from '../../lap-rule.js';
import { BONUS, EASY, didDay, longAway } from '../program.js';

export const ASK_LINE = 'How hard was it, 1 to 10?';
/** From here on it was hard. */
export const VERY = 9;
export const LESS_LINE = 'Your last two were very hard, so one set less of each lift.';
export const NEXT_LESS = 'Two very hard ones in a row, so your next workout is one set less of each lift. Or say keep all sets.';
export const FULL_LINE = 'All your sets, then.';

/** What may stand around the number and mean nothing. Anything else ("rest two minutes longer") is not an answer to this. */
const FILL = /\b(um|uh|hmm|oh|well|so|yeah|yes|no|okay|ok|like|about|around|maybe|probably|pretty much|id|i would|ill|say|give it|call it|make it|lets|it was|that was|it felt|that felt|felt|was|i think|just|a|an|the|solid|strong|hard|good|easy|definitely|actually|buddy|coach)\b/g;
/** The number in an answer to it, out loud: "a seven", "eight out of ten", "like a 9". Null: something else was said. */
export function hardIn(text) {
  const t = plain(text).replace(/\bout of (10|ten)\b/g, ' ').replace(FILL, ' ').replace(/\s+/g, ' ').trim().replace(/^(ate)$/, 'eight').replace(/^(to|too)$/, 'two').replace(/^(for)$/, 'four').replace(/^(won)$/, 'one');
  if (!/^\w+(\.\d+)?$/.test(t) && !/^\w+ point \w+$/.test(t)) return null;
  const n = numberIn(t);
  return n !== null && n >= 1 && n <= 10 ? Math.round(n) : null;
}
/** "Keep it full", by voice, right after or before the next one. */
export const wantsFull = (text) => /\b(keep (it|them|my sets|all of (it|them)) full|keep (all|every) (the |my )?sets?|full (one|workout|day)|all (the |my )?sets|keep them all|full)\b/.test(plain(text)) && !/\b(not|dont|too)\b/.test(plain(text));

/** Workouts of the plan, newest first. An easy day or a bonus is neither hard nor a rest from it. */
const planned = (sessions) => sessions.filter((s) => s.dayId && ![EASY, BONUS].includes(s.dayId) && didDay(s)).toSorted((a, b) => b.at - a.at);

/**
 * Is the next workout one set less of each lift?
 * @param {{hard: {at: number, n: number}[], full?: number}} body readBody() @param {object[]} sessions store.sessions @param {number} now
 * @returns {{at: number, full: boolean}|null} at: the second hard one, which "keep it full" is kept by; full: they kept it
 */
export function twoHard({ hard, full }, sessions, now) {
  const done = planned(sessions), by = new Map(hard.map((e) => [e.at, e.n]));
  let run = 0;
  while (run < done.length && by.get(done[run].at) >= VERY) run += 1;
  return run && run % 2 === 0 && !longAway(sessions, now) ? { at: done[0].at, full: full === done[0].at } : null; // two weeks off is rest enough, and has its own lighter start
}
