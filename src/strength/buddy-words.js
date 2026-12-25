/**
 * What the gym buddy says by itself, before Claude has a turn: the walk through the session. Short, because every
 * second it talks is a second the lifter can't. Order is always the same: the lift, the load, the reps, one form
 * cue. Form cues are the picture cards' own words (moves/), cut to one clause a voice can say.
 */
import { finds } from './next-load.js';
import { PAIR_MOVE } from './planner.js';
import { BANDS, EXERCISES, platesText, hornText } from './library.js';
import { benchLine, moveFor, sidesLine } from './technique.js';
import { holdLine } from './hold-line.js';
import { gearStep, liftChange } from './words.js';

/** A cue longer than this is a lesson, not a cue. */
const CUE_WORDS = 14;

/** Lower the first letter mid-sentence, but not of a name (EZ curl, Romanian deadlift). */
const lower = (s) => (/^([A-Z][A-Z]|Romanian)/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
const upper = (s) => s[0].toUpperCase() + s.slice(1);
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The lift as a friend would say it: "one-arm row", not "One-arm dumbbell row". */
export const liftName = (step) => (moveFor(step.ex)?.short ?? step.name).replace('1½', 'one and a half').replace(/\bRDL\b/, 'R D L');

/** Words for a voice: symbols spelled out. @param {string} s */
const say = (s) => s.replace(/°/g, ' degrees').replace(/(\d)\s?-\s?(\d)/g, '$1 to $2').replace(/1½/g, 'one and a half').replace(/\blb\b/g, 'pounds').replace(/\s+/g, ' ').trim();

/**
 * One form cue for a set: where the rep ends on odd sets, how to get there on even ones. Never the card's fix for a
 * mistake ("feet closer") unless nothing else fits: the buddy can't see a fault, so it doesn't correct one.
 */
export function formCue(ex, set = 1) {
  const m = moveFor(ex);
  if (!m) return '';
  const clause = (s) => say(String(s ?? '').split(/[;.(:]|, or |\?/)[0]);
  const all = (set % 2 ? [m.depth, m.up, m.mistake?.fix] : [m.up, m.depth, m.mistake?.fix]).map(clause);
  const cue = all.find((c) => c && !/^(until|once)\b/.test(c) && c.split(' ').length <= CUE_WORDS);
  return cue ? `${upper(cue)}.` : '';
}

/** The load, with how to build it: "20 pounds each hand", "40 pounds total, a 10 on each side". */
export function loadSay(step, kit) {
  const w = plural(step.weight, 'pound');
  if (step.load === 'body') return 'no weight';
  if (step.load === 'band') return `the ${BANDS[step.weight] ?? 'band'}`;
  if (step.load === 'each') return `${w} each hand`;
  if (step.load === 'one') return `one dumbbell, ${w}`;
  const on = step.load === 'ez' ? platesText(step.weight, kit) : hornText(step.weight, kit);
  return `${w}${step.load === 'ez' ? ' total' : ''}${on ? `, ${say(on)}` : ''}`;
}

/** How to hold it, said once, before the lift's first set. */
export const gripSay = (step) => say([sidesLine(step), holdLine(step.ex)].filter(Boolean).join(' '));

/** What the hands do before the next set, said. */
export const gearSay = (from, next, kit) => say(gearStep(from, next, kit));

const reps = (step) => `${plural(step.reps, 'rep')}${step.side ? ' each side' : ''}`;
const setOf = (step) => `${step.kind === 'warmup' ? 'Warm-up' : 'Set'} ${step.set} of ${step.of}`;
const sentence = (...bits) => bits.filter(Boolean).join(' ');

/** Before the first set; the Start tap has just said the day's name. */
/** How a lift is done, while it is set up: the guidelines it is still taught (teach.js), or how to hold it where none are written. @param {string[]|null} guide */
const howSay = (step, guide) => (guide ? guide.map((g) => `${say(g)}.`).join(' ') : gripSay(step));
export const introLine = (step, kit, first = '', guide = null) => sentence(first, `First up, ${lower(liftName(step))}, ${loadSay(step, kit)}.`, howSay(step, guide), "Say ready when you're set.");

/** One thing to think of in this set. */
const cueOf = (step, guide) => (guide ? guide.map((g) => `${say(g)}.`).join(' ') : formCue(step.ex, step.set));

/** Asked once, before the first workout. No lift with a number in it: heard back from the speakers it would be an answer. */
export const CHECK_LINE = 'Quick check first. What do you usually lift for ten good reps? Say the lift and the pounds, as many as you know. Or say start light.';
/** Nothing to do unless today is off. */
export const FEEL_LINE = 'Not your day? Say go easy.';
export const EASY_LINE = "Going easy: a set less of each, and a rep further from failure. Say ready when you're set.";
/** What they usually lift, said back. @param {Record<string, number>} told lb by lift, as the gear sets it */
export const toldLine = (told) => `${Object.entries(told).map(([ex, w]) => `${upper(lower(liftName(EXERCISES[ex])))} ${w}`).join(', ')}. Your warm-ups and the lifts near ${Object.keys(told).length > 1 ? 'them' : 'it'} follow.`;
/** How close every set goes from here on. */
export const effortSay = ([low, high]) => `Stopping with ${low} or ${high} left from here on.`;

/** The set itself, said as it starts. first: the lifter has just said ready. */
export const setLine = (step, guide = null) => sentence(`${setOf(step)}, ${reps(step)}.`, cueOf(step, guide), step.tempo ? 'Three seconds down.' : '');

/** How far to go, in the program's numbers. */
export const stopLine = (step) => (finds(step) ? `This weight's a guess, so keep going until ${step.rir[0]} or ${step.rir[1]} are left, and tell me how many you got.` : step.kind === 'work' && step.set === 1 ? `Stop with ${step.rir[0]} or ${step.rir[1]} left.` : '');


/**
 * As a rest starts. gate: the next lift has to be set up, so its load comes now; dial: one done before, at a new weight, so it waits too; changed: same lift, new weight.
 * @param {{sec: number, next: object, kit: object, move: boolean, gate: boolean, dial?: boolean, changed: boolean}} o
 */
export function restLine({ sec, from = null, next, kit, move, gate, dial = false, changed, guide = null }) {
  const name = lower(liftName(next));
  const gear = say(gearStep(from, next, kit));
  const hands = gear && ['each', 'one'].includes(next.load); // the gear step has just said how many and how heavy
  const what = hands ? '' : `, ${loadSay(next, kit)}`;
  const grip = guide ? howSay(next, guide) : hands ? gripSay(next).replace(/\bOne dumbbell(?: in each hand)?[.,] ?([a-z]?)/i, (_, c) => c.toUpperCase()) : gripSay(next);
  if (sec <= PAIR_MOVE) return gate || dial ? sentence(`Now ${name}${what}.`, gear, gate ? grip : '', "Say ready when you're set.") : sentence(`Now ${name}, ${reps(next)}.`, formCue(next.ex, next.set));
  const bench = move && next.set === 1 ? say(benchLine(from, next)) : '';
  return sentence(`Rest ${sec}.`, gate ? sentence(`${upper(name)} next${what}.`, bench, gear, grip) : changed ? sentence(gear || `Next one's ${loadSay(next, kit)}.`) : move ? `Then ${name}.` : '');
}

/** Ten seconds out: the same lift or a new one, then its numbers, in one sentence. */
export function headsUpLine({ from, next, gate, kit }) {
  const change = liftChange(from, next);
  const set = next.kind === 'warmup' ? 'warm-up' : next.set === next.of && next.of > 1 ? 'last set' : `set ${next.set} of ${next.of}`;
  const what = [change === 'Same lift' ? set : lower(liftName(next)), reps(next), next.load === 'body' ? '' : loadSay(next, kit)].filter(Boolean).join(', ');
  return sentence(`${change}${change === 'Same lift' ? ', ' : ': '}${what}.`, gate ? "Say ready when you're set." : '', stopLine(next));
}

/** The set begins, and the ten-second call already gave it: what the body does, the first time only. */
export const goLine = (step, go = 'Go.', guide = null) => sentence(go, step.side && step.set === 1 ? `${step.reps} on one side, then switch.` : '', step.set === 1 ? cueOf(step, guide) : '');

/** The last set is down. */
export const LAST_LINE = "That's the last set. You're done.";

/** Done came far too soon for that many reps (buddy.js, rushed). No number in it, or its own echo would answer it. */
export const QUICK_LINE = 'That was quick. Did you get them all?';

/** How did it go: asked once the breath is back. Turn by turn, so it never sounds like a form. */
const HOW = ['How many were left in the tank?'];
const HOW_TWO = ['How many were left on each?'];
export const howLine = (n, two) => (two ? HOW_TWO : HOW)[n % (two ? HOW_TWO : HOW).length];

/** Openers for a quiet rest: easy to answer, nothing to prove. Each is used once a workout. */
export const OPENERS = [
  'Which lift today are you dreading?',
  "What's one thing about this you'd change? I'll write it down.",
  'Anything in the pictures look off to you?',
  'Is my timing right, or am I rushing you?',
  'What did you train last, bike or weights?',
  'Better with music, or with me talking?',
];

/** The next set again, on request. */
export const againLine = (step, kit, guide = null) => sentence(`${upper(lower(liftName(step)))}, ${loadSay(step, kit)}.`, step.load === 'body' && guide ? '' : gripSay(step), setLine(step, guide));

/** Nobody has moved the workout on in a good while (session.js, still). */
export const STILL_LINE = "Paused. Your sets are kept. Say carry on when you're back, or finish.";

/** The first set of a lift whose weight was a guess: its count, asked for once the breath is back. */
export const FIND_LINE = 'How many did you get?';
export const foundLine = ({ reps: n, load }, kit) => `${n}, so that was too light. ${upper(loadSay(load, kit))} from the next set.`;

/** Reps left, noted, when there is no Claude to answer: a few words. */
export const ackLine = ({ rir, reps: n }) => (n != null && rir != null ? `${n} reps, ${rir} left. Got it.` : n != null ? `${n} reps. Got it.` : rir != null ? `${rir >= 4 ? '4 or more' : rir} left. Got it.` : 'Got it.');

/** A count, said back with the next set it leads to. @param {{reps: number, rir: number|null, next: object|null}} o */
export const countLine = ({ reps: n, rir, next }, kit) => `${n} reps${rir != null ? `, ${rir >= 4 ? '4 or more' : rir} left` : ''}. ${next ? `Next set, ${next.reps} at ${loadSay(next, kit)}.` : 'Got it.'}`;

/** After the workout: the last chance to say what should change. */
export const WRAP_LINE = "Anything you'd change for next time? Say it now and it goes in the report. Otherwise we're done.";
export const NO_KEY_LINE = "There's no Claude key on this phone, so I can't chat back. I'll still run the sets and write down what you say.";
export const DEAF_LINE = "I can't hear you, so use the buttons.";
