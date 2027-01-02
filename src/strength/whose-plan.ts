/**
 * Whose plan is this? A browser with nothing of its own shows the plan everybody starts with. Eric, Dec 29, signed in on the laptop: "a completely different
 * workout" than his phone had, and nothing said that it wasn't his. So it says so: signed out, with the way to his own; signed in, that his is on its way. Pure.
 */
import { DEFAULT_KIT } from './library.ts';
import { DEFAULT_DAYS } from './program.ts';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Has nobody lifted here, set a weight, or chosen anything about the plan? @param d the page's value (store.ts) */
export const isStarter = (d: Loose) => !d.sessions.length && !Object.keys(d.lifts).length && !d.usual && d.days === DEFAULT_DAYS && d.phase === 'build' && !d.short && d.superset !== false && d.ease == null && !d.effort && Object.keys(DEFAULT_KIT).every((k) => same(d.kit[k], DEFAULT_KIT[k]));

/** Whose plan this is, as the page says it: the words, and the way out of it. */
type Whose = {kind: 'whose', title: string, sub: string, way: string, short: string, at?: string, waits?: boolean};
/** The days are his and every weight is still the app's guess (Eric, Dec 29: a whole workout at 20 and 12.5 lb): said before the first set, with the way to his own in one tap. */
const guessed = (me): Whose => (me
  ? { kind: 'whose', title: 'Starter weights, not yours yet', sub: '', way: 'Set your own', at: '#usual', short: 'Starter weights. Set your own' }
  : { kind: 'whose', title: 'Starter weights, not yours yet', sub: '', way: 'Sign in for your own', short: 'Starter weights. Sign in' });

/**
 * What stands beside it, or null: it is theirs, or there is nowhere to keep one.
 * @param o guesses: every weight today is one; copies: this place takes plans from an account; did: how this page's last round ended (home/follow.ts), null before
 * @returns way: the words of a link to signing in; short: all of it in a line; waits: his own may be here in a moment
 */
export function whosePlan({ starter, guesses = false, copies, me, did }: {starter: boolean, guesses?: boolean, copies: boolean, me: Loose|null, did: string|null}): Whose|null {
  if (!copies) return null;
  if (!starter) return guesses ? guessed(me) : null;
  if (!me) return { kind: 'whose', title: 'This is a starter plan', sub: '', way: 'Sign in to see your own', short: 'Starter plan. Sign in' };
  if (did === null) return { kind: 'whose', title: 'Getting your plan', sub: '', way: '', short: 'Getting your plan', waits: true };
  if (['all', 'ask'].includes(did)) return guesses ? guessed(me) : null; // nothing online: it is theirs from here on
  return { kind: 'whose', title: 'This is a starter plan', sub: 'Your own didn’t come: no answer from your account. It tries again by itself.', way: '', short: 'Starter plan. Yours didn’t come yet' };
}
