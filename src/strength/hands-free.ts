/**
 * While the microphone works, the lift has the screen: a rest and a set show no buttons (Eric, Dec 25: "if we're going mostly
 * for voice command, it's kind of strange"), but the way to end it (strength-places.css). The moment it can't hear, they are there, and stay. A touch, a mouse or a key
 * brings them back for a while, over the picture and never moving it. "Options" lists what can be said, and goes by itself.
 */

/** How long buttons stay after a touch, and the list after "options", ms. Our own numbers. */
export const NEAR_MS = 6000;
/** With the options open they are reading, so longer. */
export const READ_MS = 20000;
export const LIST_MS = 9000;

/** @param o open: are the options unfolded; asks: the coach asks whether this set is over, or twice for "ready" with not a sound back, and the button is the answer by tap @returns free: the picture may use their room; buttons: are they drawn */
export function handsFree({ phase, hears, touchedAt, now, open = false, asks = false }: {phase: string, hears: boolean, touchedAt: number|null, now: number, open?: boolean; asks?: boolean }): {free: boolean, buttons: boolean} {
  const free = hears && (phase === 'set' || phase === 'rest');
  return { free, buttons: !free || (asks && free) || (touchedAt !== null && now - touchedAt < (open ? READ_MS : NEAR_MS)) };
}

/** What can be said now, a few words each; every one of them is a button's name or does what that button does. @returns a pair: the word, and what it does */
export function canSay({ phase, counting = false, canFix = false, weight = 0, move = false }: {phase: string, counting?: boolean, canFix?: boolean; weight?: number; move?: boolean }): (string|[string, string])[] {
  const always: [string, string][] = [['ready', { ready: 'start', rest: 'go now' }[phase] ?? 'count me in again'], ['wait', 'stop the clock'], ['back', 'undo the last thing']]; // the ones that always work, and what each does
  const other: [string, string][] = weight > 5 ? [[`make it ${weight - 5}`, 'another weight']] : []; // with a number in it: that is how it is said
  if (move) return [['skip', 'this move'], ...always, 'no more stretching', 'end workout'];
  if (phase === 'ready') return [...always, ...other, 'swap', 'skip this lift', 'go easy'];
  if (phase === 'rest') return [...always, 'more time', ...other, 'side view', 'what should I avoid', 'skip this lift', ...(canFix ? ['fix last set'] : []), 'stop', 'end workout'];
  return [['done', 'set over'], ...always, 'stop', 'show me again', 'side view', ...(counting ? ['start over', 'stop counting'] : ['count']), 'skip this lift', 'end workout'];
}
