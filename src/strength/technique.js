/**
 * Lift technique pictures by lift id: the registry (moves/index.js) keyed
 * by each move's id, with the lift's name from the program's library, so a
 * picture is always titled the way the workout list names the lift.
 */
import * as ALL from './moves/index.js';
import { EXERCISES } from './library.js';

/** Every drawn move, by lift id. */
export const MOVES = Object.fromEntries(Object.values(ALL).map((m) => [m.id, { ...m, name: EXERCISES[m.id]?.name ?? m.id }]));

/** The move for a lift id, or null when its pictures aren't drawn yet. */
export const moveFor = (id) => MOVES[id] ?? null;

/** One side at a time, one Done for both: "10 right arm, then 10 left arm, then Done." '' when the move file names no sides. @param {{ex: string, reps: number, side?: boolean}} step */
export function sidesLine(step) {
  const [a, b] = (step.side && moveFor(step.ex)?.sides) || [];
  return a ? `${step.reps} ${a}, then ${step.reps} ${b}, then Done.` : '';
}

/** How the bench has to stand for this lift, when the one before left it another way. @param {object|null} from @param {object} next */
export function benchLine(from, next) {
  const want = moveFor(next.ex)?.bench ?? '';
  return from && moveFor(from.ex)?.bench === want ? '' : want;
}

const DIAL = /\bdials?\b|\bcradles?\b/i;
const noDial = (s) => String(s ?? '').split(/(?<=\.)\s+/).filter((x) => !DIAL.test(x)).join(' ');
/**
 * The move as its pictures and words read with a fixed pair in hand: no dial to test, turn or break, no cradle.
 * @param {object} move @param {string} get what to fetch: "Get the fixed pair of 8s."
 */
export function withFixed(move, get) {
  const frames = move.cards.setup?.frames?.map((f) => (DIAL.test(f.say ?? '') ? { ...f, say: 'Set the fixed pair beside your feet', kit: move.fixedKit ?? f.kit } : f));
  return {
    ...move,
    setup: `${get} ${noDial(move.setup)}`.trim(),
    finish: noDial(move.finish) || undefined,
    ...(move.tooHeavy && { tooHeavy: `${move.tooHeavy.split(/[:.(]/)[0].trim()}: go one pair lighter.` }),
    mistake: DIAL.test(move.mistake.fix) ? { ...move.mistake, fix: 'one pair lighter' } : move.mistake,
    cards: { ...move.cards, ...(frames && { setup: { ...move.cards.setup, frames } }) },
  };
}
