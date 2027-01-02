/**
 * The two ways out of a set, big on the one line of words in it, from its last planned rep until one is taken: “Done” and “Keep going” (Eric, Jan 1: the word that
 * ends a set was gone when he needed it, and nothing let him go on past the number). Each is the word to say and the button to press. Nothing of it stands there
 * while the reps still come.
 */
import { actionNode } from '../kit/press/button.ts';
import { normal } from '../talk.ts';
import type { RepCount } from './count.ts';
import type { Session } from './session.ts';

/** done: the set is over; on: more reps than planned; side: this arm or leg is through with its extra ones, now the other */
export type Way = 'done'|'on'|'side';
type View = ReturnType<RepCount['view']>;

const WORDS: Record<Way, string> = { done: 'Done', on: 'Keep going', side: 'Other side' };

/** @param v the count's view, null where nothing counts @param past its planned time is over, for a lift nothing counts */
export function waysOut(v: View|null, step: {kind: string}, past = false): Way[] {
  if (!v || ['off', 'own'].includes(v.state)) return past ? ['done'] : [];
  if (v.state === 'finished') return step.kind === 'work' ? ['done', 'on'] : ['done'];
  if (v.side > 1 && ['switch', 'lead'].includes(v.state)) return step.kind === 'work' && !v.n ? ['on'] : [];
  if (v.state !== 'follow' || v.n < v.of) return [];
  return v.side < v.sides ? ['side'] : ['done'];
}

const ON = /^(?:(?:no|nope|yeah|yes|ok|okay|im|ill|let me|going to|gonna) )*(?:keep(?:ing)? (?:it )?going|(?:still|not done|not yet) ?(?:going)?|go(?:ing)? on|continue|carry on|(?:a few|a couple|couple|few|one|two|three|some|a little|got|i got|i have|i can do)? ?more(?: reps?)?(?: in (?:me|the tank))?)$/;
const SIDE = /^(?:(?:ok|okay|now|and|the) )*(?:(?:other|next|second) (?:side|arm|leg)|switch(?: sides?)?|ready|done|next)$/;
/** Is this line one of the ways that are open now? "Done" ends a set in the coach's own way (buddy-commands.ts), so it is left alone. @param asked "Rest now?" was: a plain "no" is one too */
export function wayIn(text: string, ways: Way[], asked = false): 'on'|'side'|null {
  const t = normal(text);
  if (asked && ways.includes('on') && /^(?:no|nope|nah)$/.test(t)) return 'on';
  if (ways.includes('side') && SIDE.test(t)) return 'side';
  return ways.includes('on') && ON.test(t) ? 'on' : null;
}

/** The ways that go on with the set. */
export const WAYS: string[] = ['on', 'side'];
/** Take one of them: the count goes on, or to the other side, and the workout knows that its reps are to be asked. @returns false: it isn't open now */
export function goWay(way: string, { count, session }: {count?: RepCount|null, session: Session}, coach: {wentOn: () => void}, now: number): boolean {
  if (way === 'side') return count.otherSide(now);
  if (!count.keepOn(now)) return false;
  session.keepOn();
  coach.wentOn();
  return true;
}

/** Both as buttons, in the place of the line of words. @param hears then each stands in quotes, as every word that can be said does; their room is there either way, so nothing moves with the microphone (strength-set.css) */
export function drawEnds(host: HTMLElement, ways: Way[], hears: boolean, take: (way: Way) => void): void {
  host.dataset.hears = String(hears);
  const key = ways.join(' ');
  if (host.dataset.ways === key) return;
  host.dataset.ways = key;
  host.hidden = !ways.length;
  host.replaceChildren(...ways.map((way) => actionNode(WORDS[way], { does: way === 'done' ? 'save' : 'run', class: `st-end st-end-${way}`, type: 'button' }, () => take(way))));
}
