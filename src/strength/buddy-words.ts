/**
 * What the gym buddy says by itself, before Claude has a turn: the walk through the session. Direct and dry, facts only (the
 * owner, Dec 24): the number, the next thing, and safety. Nothing is said twice, and nothing the lifter just did. Order is always the same: the lift, the load, the reps, one form
 * cue. Form cues are the picture cards' own words (moves/), cut to one clause a voice can say.
 */
import { finds } from './next-load.ts';
import { PAIR_MOVE } from './planner.ts';
import { BANDS, EXERCISES, platesText, hornText } from './library.ts';
import { moveFor, sidesLine } from './technique.ts';
import { holdLine } from './hold-line.ts';
import { upLine } from './kick-up.ts';
import { gearStep, liftChange, LOCK_LINE } from './words.ts';

/** A cue longer than this is a lesson, not a cue. */
const CUE_WORDS = 14;

/** Lower the first letter mid-sentence, but not of a name (EZ curl, Romanian deadlift). */
const lower = (s) => (/^([A-Z][A-Z]|Romanian)/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
const upper = (s) => s[0].toUpperCase() + s.slice(1);
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The lift as a friend would say it: "one-arm row", not "One-arm dumbbell row". */
export const liftName = (step) => (moveFor(step.ex)?.short ?? step.name).replace('1½', 'one and a half').replace(/\bRDL\b/, 'R D L');

/** Shorter still on the screen, where the figure shows the rest of it. Every other lift goes by its move file's own short name. */
const SHORT = { row: 'Row' };
/** A lift's name in a workout: short enough for one line, on the set, the rest and the get-ready screen. The full one stays in its sheet and in what is saved. */
export const shortName = ({ ex, name = '' }: {ex?: string, name?: string}) => SHORT[ex] ?? moveFor(ex)?.short ?? name;

/** Words for a voice: symbols spelled out. */
const say = (s: string) => s.replace(/°/g, ' degrees').replace(/(\d)\s?-\s?(\d)/g, '$1 to $2').replace(/1½/g, 'one and a half').replace(/\blb\b/g, 'pounds').replace(/\s+/g, ' ').trim();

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

/** "Go back", after something that wasn't a set: a weight says where it stands again, for one who isn't looking, and whose it is when another lift is next. @param weighs step-back.ts @param step the set to come */
export const putBackLine = ({ weighs, step }: {weighs?: Parameters<typeof loadSay>[0], step?: {ex: string}}, kit) => (weighs ? `${weighs.ex === step?.ex ? 'Back' : `${liftName(weighs)}, back`} to ${loadSay(weighs, kit)}.` : 'Undone.');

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
export const gripSay = (step) => say([sidesLine(step), holdLine(step.ex), upLine(step.ex)].filter(Boolean).join(' '));

/** What the hands do before the next set, said. */
export const gearSay = (from, next, kit) => say(gearStep(from, next, kit));
/** The same with only what has to be known: the number. Where the old one goes is on the screen. */
const handsSay = (from, next, kit) => say(gearStep(from, next, kit)).replace(/^Put (both|it) back in (their|its) cradles?\. (?=Dial)/, '').replace(/^Dial both dumbbells to ([\d.]+) pounds\.$/, 'Dial both to $1.').replace(/^Dial one dumbbell to ([\d.]+) pounds\.$/, 'Dial one to $1.');

const reps = (step) => `${plural(step.reps, 'rep')}${step.side ? ' each side' : ''}`;
const setOf = (step) => `${step.kind === 'warmup' ? 'Warm-up' : 'Set'} ${step.set} of ${step.of}`;
/** Before the first set at a weight that came back by itself after a light day (planner.ts lightWords): heavier than last time, so it says why. */
const backSay = (step) => (step.back && step.set === 1 && step.weight === step.back ? 'Back to your usual: last time was a light day.' : '');
/** A weight taken lighter, and what comes back after it. */
export const usualSay = (step) => ` Just for today: ${step.usual} again next time.`;
/** They went lighter again, or said to stay there: from now on it is theirs. */
export const STAYS_LINE = " That's your weight from now on.";
const sentence = (...bits) => bits.filter(Boolean).join(' ');

/** How a lift is done, while it is set up: the guidelines it is still taught (teach.ts), or how to hold it where none are written. */
const howSay = (step, guide: string[]|null) => (guide ? guide.map((g) => `${say(g)}.`).join(' ') : gripSay(step));
export const introLine = (step, kit, first = '', guide = null, bench = '') => sentence(first, `First up, ${lower(liftName(step))}${step.load === 'body' ? '' : `, ${loadSay(step, kit)}`}.`, backSay(step), bench, howSay(step, guide), READY);

/** One thing to think of in this set. */
const cueOf = (step, guide) => (guide ? guide.map((g) => `${say(g)}.`).join(' ') : formCue(step.ex, step.set));

/** The one word it waits for. */
export const READY = 'Say ready.';

/** The look at the plates (words.ts turned), where the hands are at the dials: right after the new weight, before how it is held. A line that names no weight has it last. */
export function withLock(text, weight) {
  const w = `${String(weight).replace('.', '\\.')}(?!\\.?\\d)`;
  const at = [`\\bdial [^.]*?${w}[^.]*\\.`, `\\b${w} pounds[^.]*\\.`, `\\bat ${w}\\.`].map((r) => [...text.matchAll(new RegExp(r, 'gi'))].at(-1)).find(Boolean); // the last: "starts at 20 pounds, a guess" may stand before it
  if (at) return `${text.slice(0, at.index + at[0].length)} ${LOCK_LINE}${text.slice(at.index + at[0].length)}`;
  return text.endsWith(READY) ? `${text.slice(0, -READY.length)}${LOCK_LINE} ${READY}` : `${text} ${LOCK_LINE}`;
}

/** Asked once, before the first workout. A pair of dumbbells has two numbers, and this is over somebody's chest: it asks for the one in each hand. No lift with a number in it: heard back from the speakers it would be an answer. */
export const CHECK_LINE = 'What do you usually lift for ten reps? Say the lift, and the pounds in each hand. Or say not sure.';
/** They don't know: the plan's own starts stand. No other lift is named than the one that comes first, or they would walk to the wrong place. @param step the first guessed set @param first the set that comes first */
export const unsureLine = (step: Loose|null, first: Loose, kit) => (step && step.ex === first?.ex ? `${upper(lower(liftName(step)))} starts at ${loadSay(step, kit)}, a guess. Too heavy? Say lighter.` : 'The weights start light. The first set of each lift settles its own.');
/** One is in: another, or on to the first lift. */
export const MORE_LINE = 'Another lift? Or say that\'s all.';
export const EASY_LINE = `A set less of each today, and one more rep left. ${READY}`;
/** What they usually lift, said back, a pair as what each hand holds. @param told lb by lift, as the gear sets it */
export const toldLine = (told: Record<string, number>) => `${Object.entries(told).map(([ex, w]) => `${upper(lower(liftName({ ex, name: EXERCISES[ex].name })))} ${w}${EXERCISES[ex].load === 'each' ? ' each hand' : ''}`).join(', ')}.`;
/** How close every set goes from here on. */
export const effortSay = ([low, high]) => `${low} or ${high} left from here on.`;

/** The set itself, said as it starts. first: the lifter has just said ready. */
export const setLine = (step, guide = null) => sentence(`${setOf(step)}, ${reps(step)}.`, step.lower ? LOWER_LINE : step.help ? HELP_LINE : cueOf(step, guide), step.tempo ? 'Three seconds down.' : '');
/** A slow lowering, when the pull-ups run out, and the warm-up set the legs help with. */
export const LOWER_LINE = 'Step up on a chair, chin over the bar. Five seconds down, then step up again.';
export const HELP_LINE = 'Feet on a chair, let your legs help.';
/** The rest of this lift is slow lowerings from here. */
export const LOWERS_NEXT = 'Slow lowers from here: a chair up, five seconds down.'; // short: it stands on the screen too; the whole of it comes with the set
/** The same, asked for in the middle of a set. */
export const LOWERS_AFTER = 'Finish this set as it is. The ones after it are slow lowers.';
/** A change of gear (buddy-gear.ts): what it does, for how long, and the question. @param does gear-change.ts sayEffect */
export const gearAsks = (does: string, today) => `${does} ${today ? 'Just today?' : 'Until you change it?'}`;
export const GEAR_WHEN = 'Just today, or until you change it?';
export const GEAR_KEPT = 'Okay, your gear stays as it was.';
export const gearDone = (words, today, check = '', stays = false) => sentence(`${words.join('. ')}${today ? ', just today' : ''}.`, stays ? 'Your lifts stay.' : '', check);
export const GEAR_BACK = 'Your gear is back as it was.';
export const gearUnknown = (name) => `No lift here uses a ${name} yet. Your plan stays as it is.`;
export const GEAR_SAME = 'You have that already.';

/** How far to go, in the program's numbers. */
/* Never "stop" in it: a "stop" of theirs, said over the coach's own, was taken for its echo (Dec 27). */
export const stopLine = (step) => (finds(step) ? `This weight's a guess. Go until ${step.rir[0]} or ${step.rir[1]} are left, then tell me your count.` : step.open ? `As many as you can, leave ${step.rir[0]} or ${step.rir[1]}.${step.known ? '' : ' Then say how many.'}` : step.kind === 'work' && step.set === 1 && !step.quiet && !step.known ? `Leave ${step.rir[0]} or ${step.rir[1]} in the tank.` : '');

/** What to do with the weights just lifted, said at once: "Put the 5s down." '' when the hands keep what they have. */
export const downLine = (from, next, kit) => /^Put .*?\.(?= |$)/.exec(handsSay(from, next, kit))?.[0] ?? '';

/** Right after "done": what to do with the weights, and how long there is, which also says that "done" was heard. A move to the paired lift has no length worth saying. */
export const landLine = ({ sec, down = '', said = '' }) => sentence(down, said, sec > PAIR_MOVE ? `Rest ${sec}.` : down || said ? '' : 'Logged.');

/** The lift, and its load when that is new, for a set whose rest was over before there was time to say them. */
export const nowLine = (step, kit, load) => sentence(`Now ${lower(liftName(step))}${step.load === 'body' || !load ? '' : `, ${loadSay(step, kit)}`}.`, backSay(step));

/**
 * Once they have landed (land.ts), what comes next. gate: the next lift has to be set up, so its load comes now; dial: one done before, at a new weight, so it waits too; changed: same lift, new weight.
 * bench: which number it goes on, when it has to move (bench-set.ts); beat: the set just done beat last time (beatLine). The rest's length was said as it began (landLine).
 * said: the part about putting weights down, which was said already (downLine).
 * */
export function restLine({ sec, from = null, next, kit, move, gate, dial = false, changed, guide = null, bench = '', beat = '', said = '' }: {sec: number, next: Loose, kit: Loose, move: boolean, gate: boolean, dial?: boolean, changed: boolean, bench?: string, beat?: string; from?: any; guide?: any; said?: string }) {
  const name = lower(liftName(next));
  const plain = handsSay(from, next, kit).replace(said, '').trim();
  // a number that isn't theirs reads as misheard, unless it says why
  const gear = !gate ? plain : next.kind === 'warmup' ? sentence('Warm-up first.', plain) : next.light && next.told && plain ? sentence(plain, 'Light on purpose today.') : plain;
  const hands = gear && ['each', 'one'].includes(next.load); // the gear step has just said how many and how heavy
  const what = hands ? '' : `, ${loadSay(next, kit)}`;
  const back = backSay(next);
  const grip = guide ? howSay(next, guide) : hands ? gripSay(next).replace(/\bOne dumbbell(?: in each hand)?[.,] ?([a-z]?)/i, (_, c) => c.toUpperCase()) : gripSay(next);
  if (sec <= PAIR_MOVE) return gate || dial ? sentence(beat, `Now ${name}${what}.`, back, bench, gear, gate ? grip : '', READY) : sentence(beat, `Now ${name}, ${reps(next)}.`, back, bench, formCue(next.ex, next.set));
  return sentence(beat, gate ? sentence(`${upper(name)} next${what}.`, back, bench, gear, grip) : changed ? sentence(gear || `Next one's ${loadSay(next, kit)}.`, back) : move ? sentence(`Then ${name}.`, bench) : '');
}

/**
 * Ten seconds out: the reps, and what is new about it. The same lift is "Same again"; a weight is said only when this is the first
 * time it is lifted, and not when the rest began with it (told).
 */
export function headsUpLine({ from, next, gate, told = false }) {
  const change = liftChange(from, next);
  const load = next.load === 'body' || told || (change === 'Same lift' && from.weight === next.weight) ? '' : next.load === 'band' ? ` with the ${BANDS[next.weight] ?? 'band'}` : ` at ${next.weight}`;
  const what = next.open ? load && `${upper(load.trim().replace(/^with /, ''))}.` : `${reps(next)}${load}.`;
  const last = next.kind === 'work' && next.set === next.of && next.of > 1;
  const first = change !== 'Same lift' ? `${upper(lower(liftName(next)))}.` : next.kind === 'warmup' ? 'Warm-up.' : from.kind === 'warmup' ? 'First real set.' : next.open ? '' : from.weight === next.weight ? 'Same again.' : 'Next set.'; // "Last set" says enough
  return sentence(first, what && upper(what), last ? 'Last set.' : '', stopLine(next), gate ? READY : '');
}

/** The set begins, and the ten-second call already gave it: what the body does, the first time only. */
export const goLine = (step, go = 'Go.', guide = null) => sentence(go, step.side && step.set === 1 ? `${step.reps} on one side, then switch.` : '', step.set === 1 ? cueOf(step, guide) : '');

/** The last set is down. */
export const LAST_LINE = 'Last set done.';

/** Done came far too soon for that many reps (buddy.ts, rushed). No number in it, or its own echo would answer it. */
export const QUICK_LINE = 'Did you get them all?';
/** When a set was taken up again, and a small number came: it could be what came on top. */
export const IN_ALL_LINE = 'How many in all?';

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** A set that beat the same one last time (last-time.ts), dry and once a lift. */
export const beatLine = ({ by, more }: {by: 'weight'|'reps', more: number}, { load }: {load: string}) => {
  if (by === 'weight' && load === 'band') return 'A heavier band than last time.';
  const n = upper(COUNT[more] ?? String(more));
  return by === 'weight' ? `${n} pound${more === 1 ? '' : 's'} up on last time.` : `${n} more than last time.`;
};

/** How did it go: asked once the breath is back. Turn by turn, so it never sounds like a form. */
const HOW = ['How many more could you have done?'];
/** @param pair the lift of a pair just done: both are asked about, and it says whose number comes first */
export const howLine = (n: number, pair: Loose|null) => (pair ? `${upper(lower(liftName(pair)))} first: how many were left on each?` : HOW[n % HOW.length]);

/** The next set again, on request. */
export const againLine = (step, kit, guide = null, bench = '') => sentence(`${upper(lower(liftName(step)))}, ${loadSay(step, kit)}.`, bench, step.load === 'body' && guide ? '' : gripSay(step), setLine(step, guide));

/** Nobody has moved the workout on in a good while (session.ts, still). */
export const PAUSED_LINE = 'Paused. Say carry on.';
export const STILL_LINE = 'Paused. Say carry on, or finish.';

/** The first set of a lift whose weight was a guess: its count, asked for once the breath is back. */
export const FIND_LINE = 'How many did you get?';
export const foundLine = ({ reps: n, load }, kit) => `${n}. Too light. ${upper(loadSay(load, kit))} next set.`;

/** Only what is true (Dec 30: "Got it" to a weight nobody changed). Kept with the workout, and that is all it does with it. */
export const NOTED_LINE = 'Okay.';
export const WRITTEN_LINE = 'Written down.';
/** Numbers that went in while Claude couldn't answer: which. @param note "logged 8 reps, 2 left for Row" (buddy-commands.ts numbers) */
export const loggedLine = (note: string) => upper(`${note.replace(/ for .*$/, '')}.`);
/** It can't do that, and what it can. */
export const cantLine = (said: string) => (/\bnotes?\b/i.test(said) ? "I can't file it yet. What you say is written down." : "I can't do that one. I know a weight, reps, ready, done, wait and pause.");
/** Something is wrong with the weight or the reps, and no number came: how it stands, and what to say. */
export const whichLine = (what, step, kit) => (what === 'reps' ? `It's ${reps(step)}. Say the number you want, like ${step.reps - 2 > 0 ? step.reps - 2 : step.reps + 2} reps.` : `${upper(liftName(step))} is at ${loadSay(step, kit)}. Say the pounds you want.`);

/** Two lifts take turns, and "that weight" could be either's: both, and the words that change one. */
export const whichTwo = (just, next) => `${upper(liftName(just))} is at ${just.weight}, ${lower(liftName(next))} at ${next.weight}. ${sayWhich([just, next])}`;
/** @param n the pounds they said */
export const sayWhich = (two: Loose[], n: number = 0) => `Say ${two.map((x) => `${callIt(x)} ${n || x.weight}`).join(', or ')}.`;
/** What they can call a lift with its pounds behind it, and be understood (heard.ts NAMED). */
const callIt = (step) => (/lateral|incline|floor|hammer|shoulder|close-grip/i.exec(liftName(step))?.[0].toLowerCase().replace('-', ' ').replace(/^(lateral)$/, 'lateral raise').replace(/^(incline|floor|shoulder)$/, '$1 press').replace(/^hammer$/, 'hammer curl') ?? /row|bench|curl|raise|press|squat|lunge|deadlift/i.exec(liftName(step))?.[0].toLowerCase() ?? lower(liftName(step)));
/** After one of a pair: the other one. */
export const otherLine = (row) => `And the ${callIt(row)}?`; // never "one-arm row": a "one" said to it would pass for its echo

/** Reps left, noted, when there is no Claude to answer: a few words. */
export const ackLine = ({ rir, reps: n }: {rir?: number|null, reps?: number|null}) => (n != null && rir != null ? `${n} reps, ${rir} left.` : n != null ? `${n} reps.` : rir != null ? `${rir >= 4 ? '4 or more' : rir} left.` : NOTED_LINE);

/** A count, said back with the next set it leads to; beat: what it was against last time, in place of the count. */
export const countLine = ({ reps: n, rir, next, beat = '' }: {reps: number, rir: number|null, next: Loose|null, beat?: string}, kit?) => `${beat || `${n} reps${rir != null ? `, ${rir >= 4 ? '4 or more' : rir} left` : ''}.`} ${next ? `Next set, ${next.reps} at ${loadSay(next, kit)}.` : ''}`.trim();

/** After the workout: the last chance to say what should change. */
export const WRAP_LINE = 'Anything to change next time?';
export const GOOD_WORK = 'Good work.';
export const NO_KEY_LINE = 'No Claude key, so I run the sets and write down what you say.';
export const DEAF_LINE = "I can't hear you. Use the buttons.";
