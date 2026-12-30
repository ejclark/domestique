/**
 * Whose plan is this? A browser with nothing of its own shows the plan everybody starts with. Eric, Dec 29, signed in on the laptop: "a completely different
 * workout" than his phone had, and nothing said that it wasn't his. So it says so: signed out, with the way to his own; signed in, that his is on its way. Pure.
 */
import { DEFAULT_KIT } from './library.js';
import { DEFAULT_DAYS } from './program.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Has nobody lifted here, set a weight, or chosen anything about the plan? @param {object} d the page's value (store.js) */
export const isStarter = (d) => !d.sessions.length && !Object.keys(d.lifts).length && !d.usual && d.days === DEFAULT_DAYS && d.phase === 'build' && !d.short && d.superset !== false && d.ease == null && !d.effort && Object.keys(DEFAULT_KIT).every((k) => same(d.kit[k], DEFAULT_KIT[k]));

/**
 * What stands beside it, or null: it is theirs, or there is nowhere to keep one.
 * @param {{starter: boolean, copies: boolean, me: object|null, did: string|null}} o copies: this place takes plans from an account; did: how this page's last round ended (home/follow.js), null before
 * @returns {{kind: 'whose', title: string, sub: string, way: string, short: string, waits?: boolean}|null} way: the words of a link to signing in; short: all of it in a line; waits: his own may be here in a moment
 */
export function whosePlan({ starter, copies, me, did }) {
  if (!starter || !copies) return null;
  if (!me) return { kind: 'whose', title: 'This is a starter plan', sub: 'Lifted with Domestique on another device?', way: 'Sign in to see your own', short: 'Starter plan. Sign in for your own' };
  if (did === null) return { kind: 'whose', title: 'Getting your plan', sub: '', way: '', short: 'Getting your plan', waits: true };
  if (['all', 'ask'].includes(did)) return null; // nothing online: it is theirs from here on
  return { kind: 'whose', title: 'This is a starter plan', sub: 'Your own didn’t come: no answer from your account. It tries again by itself.', way: '', short: 'Starter plan. Yours didn’t come yet' };
}
