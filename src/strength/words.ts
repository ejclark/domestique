/**
 * What the strength coach says and shows, as pure functions. Voice: calm,
 * exact, brief. The spoken target always reads in the same order:
 * "Set 2 of 3, 8 reps at 25 pounds".
 */

import { PAIR_MOVE } from './planner.ts';
import { moveLine } from './between.ts';
import { clockLabel } from '../format.ts';
import type { Kind } from '../director.ts';
import type { Chime } from '../voice.ts';
import type { Buzz } from '../haptics.ts';
import { ON_PACE_MIN } from './pace.ts';
import { BANDS, DEFAULT_KIT, LIGHT_DB, PLATES, perSide } from './library.ts';
import { gone } from '../kit/time/clock.ts';

/** Weight as the screen shows it. */
export function weightText(step) {
  if (step.load === 'body') return 'bodyweight';
  if (step.load === 'band') return BANDS[step.weight] ?? 'band';
  if (step.load === 'each') return `${step.weight} lb each hand`;
  if (step.load === 'one') return `${step.weight} lb dumbbell`;
  if (step.load === 'ez') return `${step.weight} lb total on the EZ bar`;
  if (step.load === 'plates') return `${step.weight} lb of plates`;
  return `${step.weight} lb on the bar`;
}

/**
 * The weight to start a lift at, as its Set up picture and the set
 * screen's demo say it: "Start: 25 lb each hand", "Start: medium band"
 * (bands by name, in plain words), "Start: bodyweight".
 */
export function startText(step, kit = DEFAULT_KIT) {
  // r7: the bar's weight is an estimate until weighed, so the total is "about"
  if (step.load === 'ez') return `Start: about ${step.weight} lb total (${barPlates(step.weight, kit)})`;
  if (step.load === 'plates') {
    const used = step.weight ? perSide(step.weight / 2, kit.plates ?? PLATES) : [];
    return used?.length ? `Start: ${used.join(' + ')} lb on each peg` : `Start: ${weightText(step)}`;
  }
  return `Start: ${weightText(step)}`;
}

/**
 * An EZ-bar total as the bar and the plates on each side, short enough for a
 * picture's start line (P-197): "20 lb bar + 5 each side", "20 lb bar + 10+5 each side", "empty 20 lb bar".
 * Round 4: "bar + 10, 5 a side" was read as bar + 10 lb in all, so the bar's
 * weight and the per-side plates are both spelled out.
 * The beginners read "30 lb on the EZ bar" as 30 lb of plates on top of the bar.
 */
function barPlates(total, kit) {
  const bar = kit.ezBar ?? 20;
  const side = (total - bar) / 2;
  if (side <= 0) return `empty ${bar} lb bar`;
  const used = perSide(side, kit.plates ?? PLATES);
  return used ? `${bar} lb bar + ${used.join('+')} each side` : `${bar} lb bar + plates`;
}

/** Weight as the voice says it. */
function spokenWeight(step) {
  if (step.load === 'body') return ', bodyweight';
  if (step.load === 'band') return ` with the ${BANDS[step.weight] ?? 'band'}`;
  return ` at ${step.weight} pounds`;
}

/** "10 reps" or "10 reps each side". */
const repsWord = (step) => `${step.reps} ${step.open ? 'or more ' : ''}reps${step.side ? ' each side' : ''}`;

/** "Set 2 of 3, 8 reps at 25 pounds" (warm-ups say so; slow lowering said last). */
export function setLine(step) {
  const set = step.kind === 'warmup' ? `Warm-up ${step.set} of ${step.of}` : `Set ${step.set} of ${step.of}`;
  return `${set}, ${repsWord(step)}${spokenWeight(step)}${step.lower ? ', slow lowers: up on a chair, 5 seconds down' : step.help ? ', feet on a chair to help' : step.tempo ? ', 3 seconds down' : ''}`;
}

/**
 * The target in pieces, so the screen can draw its two numbers big and the rest small (live-ui.ts).
 * n: the number, u: its unit, sub: what it is counted for; word: a load with no number (a band, bodyweight).
 * Read in a row the pieces are targetText, word for word.
 * */
export function targetParts(step): {reps: {n: string, u: string, sub: string}, load: {n?: string, u?: string, sub?: string, word?: string}, tempo: string} {
  const load = /^([\d.]+)( lb)( .*)?$/.exec(weightText(step));
  return {
    reps: { n: `${step.reps}${step.open ? '+' : ''}`, u: ' reps', sub: step.side ? ' each side' : '' },
    load: load ? { n: load[1], u: load[2], sub: load[3] ?? '' } : { word: weightText(step) },
    tempo: step.lower ? ' · up on a chair, 5 s down' : step.help ? ' · feet on a chair to help' : step.tempo ? ' · lower over 3 s' : '',
  };
}

/** The target as the screen shows it: "10 reps × 35 lb dumbbell" (· 3 s down). */
export function targetText(step) {
  const { reps, load, tempo } = targetParts(step);
  return `${reps.n}${reps.u}${reps.sub} × ${load.word ?? `${load.n}${load.u}${load.sub}`}${tempo}`;
}

/** Which plates make that weight, when the number alone doesn't say: "20 lb bar + 5 each side", "5 lb on each peg", or that no dial needs turning; else ''. */
export function loadHow(step, kit = DEFAULT_KIT) {
  if (step.load === 'ez') return barPlates(step.weight, kit);
  if (['each', 'one'].includes(step.load) && kit.lightdb && LIGHT_DB.includes(step.weight)) return `fixed ${step.load === 'each' ? 'pair' : 'one'}: no dial`;
  return step.load === 'plates' && step.weight ? startText(step, kit).replace(/^Start: /, '') : '';
}

/** Is a weight one of the fixed pair, with no dial to turn? */
const fixed = (step, kit) => Boolean(kit.lightdb) && LIGHT_DB.includes(step.weight);
const get = (step) => (step.load === 'each' ? `Get the fixed pair of ${step.weight}s.` : `Get one fixed ${step.weight}.`);
/** The words for a set done with a fixed weight, for the How to do it sheet; '' for any other. */
export const fixedLine = (step, kit = DEFAULT_KIT) => (inHands(step) && fixed(step, kit) ? get(step) : '');
const inHands = (step) => ['each', 'one'].includes(step?.load);

/**
 * What to do with the gear before the next set, as a step for the hands: "Put the 8s down. Dial both dumbbells to 20 lb."
 * A number that changes on a screen is easy to miss (first dry run, Dec 24). '' when nothing changes hands.
 * @param from the set just done, or null before the first */
export function gearStep(from: Loose|null, next: Loose, kit = DEFAULT_KIT) {
  if (from && from.load === next.load && from.weight === next.weight) return '';
  const down = !from || from.load === 'body' ? '' : inHands(from) ? (fixed(from, kit) ? `Put the ${from.load === 'each' ? `${from.weight}s` : from.weight} down.` : from.load === 'each' ? 'Put both back in their cradles.' : 'Put it back in its cradle.') : from.load === next.load ? '' : from.load === 'band' ? 'Put the band down.' : 'Put the bar down.';
  if (next.load === 'body') return down;
  if (inHands(next)) {
    if (inHands(from) && from.weight === next.weight) return next.load === 'one' ? 'Put one down. You need just one now.' : (fixed(next, kit) ? `Get the other fixed ${next.weight} too.` : `Get the second dumbbell and dial it to ${next.weight} lb too.`);
    const up = fixed(next, kit) ? get(next) : next.load === 'each' ? `Dial both dumbbells to ${next.weight} lb.` : `Dial one dumbbell to ${next.weight} lb.`;
    return `${down} ${up}`.trim();
  }
  if (next.load === 'band') return `${down} Get the ${BANDS[next.weight] ?? 'band'}.`.trim();
  if (next.load === 'ez') return `${down} Load the bar on the floor: ${barPlates(next.weight, kit).replace(/^(\d+ lb )bar/, '$1empty bar')}.`.trim();
  const how = loadHow(next, kit);
  return `${down} ${how ? `Load ${how}.` : ''}`.trim();
}

/** After new numbers on the dials, before anything is lifted: how it is turned, and how to tell that it holds (gear.ts says the same; sources.ts dumbbell-steps). */
export const LOCK_LINE = 'Dial both ends in the cradle. Shake it: no plate moves.';
/**
 * Have the adjustable dumbbells new numbers on them for this set? Read from what was lifted: a fixed pair, a bar or a band in between
 * leaves them as they stood, and before the first lift nobody knows how that is.
 * @param log the sets done @returns which change it is, so it is said once for each; '' when nothing was turned, and always for a fixed pair
 */
export function turned(log: {load: string, weight: number}[], next: Loose|null, kit = DEFAULT_KIT): string {
  if (!inHands(next) || fixed(next, kit)) return '';
  let at = null; // what the dials say, and whether both of them say it
  let both = false;
  for (const r of log) {
    if (!inHands(r) || fixed(r, kit)) continue;
    both = r.load === 'each' || (both && r.weight === at);
    at = r.weight;
  }
  return at === next.weight && (both || next.load === 'one') ? '' : `${log.length} ${next.load} ${next.weight}`;
}

/** Is the next set the same lift, one half of a pair they go back and forth between, or something new to set up? */
export const liftChange = (from, next) => (from?.ex === next.ex ? 'Same lift' : next.set > 1 ? 'Switch lift' : 'New lift');

/** The next set as the screen shows it: "Goblet squat, set 2 of 3: 10 reps × 35 lb dumbbell". */
export function nextSetText(step) {
  const set = step.kind === 'warmup' ? `warm-up ${step.set} of ${step.of}` : `set ${step.set} of ${step.of}`;
  return `${step.name}, ${set}: ${targetText(step)}`;
}

/** The reps-in-reserve aim in the picture cards' words: "Stop while you could still do 2 to 3 more good reps". */
export function rirText(step) {
  if (step.kind === 'warmup') return `All ${step.reps ?? 'reps'}, and they should feel easy`;
  const [a, b] = step.rir;
  if (step.open) return `As many as you can. Leave ${a} or ${b}`;
  if (a === 0) return `Go close: 0 to ${b} reps left in the tank`;
  return `Stop while you could still do ${a} to ${b} more good reps`;
}

/** Seconds as the rest clock shows them: 1:30, 0:09. */
export const clock = (sec) => gone(sec * 1000);

/**
 * Why this rest is this long, in a line (sources: rest-interval, supersets; 45 and 60 s after a light set are our own).
 * @param sec the rest as planned @param pair between two lifts done back to back
 */
export function restWhy(sec: number, { warm = false, pair = false }: boolean = {}) {
  if (warm) return 'A short one: that set was light. Set your weights.';
  if (sec < PAIR_MOVE) return '';
  if (pair && sec <= PAIR_MOVE) return 'Turn the dials, then straight into it.'; // between the two lifts of a pair (planner.ts DIAL)
  if (sec < 75 && !pair) return ''; // a short one after a set with no weight on it, or by their own choice
  if (pair) return 'Enough: this muscle also rested while you did the other lift.';
  if (sec > 90) return 'Take it if you need it. Past about 90 s, studies see no clear extra gain.';
  return '1:30 is enough: under a minute costs you a little, past 90 s adds nothing clear.';
}

/** Minutes left as the screen says them: rounded up, never "0 min". */
export const minLeft = (sec) => `${Math.max(1, Math.ceil(sec / 60))} min left`;

/** A clock time as said: "7:28". */
export const clockAt = (ms: number) => clockLabel(ms).replace(/\s?[AP]M$/i, '');

/** On the promise, or how far from it, in a few words. @param min behind it; below 0: early */
export const paceWord = (min: number) => (min >= ON_PACE_MIN ? `${min} min behind` : min <= -ON_PACE_MIN ? `${-min} min early` : 'on pace');

/** The ways to get time back, as buttons and as the coach says them. @param name the lift's name on the screen: a third of a phone has no room for the whole one */
export const choiceText = (c: {id: string, lift?: Loose}, name: string = c.lift?.name ?? '') => ({ rests: 'Shorter rests', last: `Drop ${name.toLowerCase()}`, keep: 'Keep going' })[c.id];
export const offerSay = (o) => `About ${o.behindMin} minutes behind. Say ${o.choices.map((c) => ({ rests: 'shorter rests', last: 'drop the last lift', keep: 'keep going' })[c.id]).join(', or ')}.`;

/** Spoken rest length: "90 seconds", "2 minutes". */
const restWords = (sec) => (sec >= 120 && sec % 60 === 0 ? `${sec / 60} minutes` : `${sec} seconds`);

/**
 * One session event as voice, chime and buzz.
 */
/** How close to stop, said once a lift, and again when a set goes to the limit; not where they always stop. */
const closeText = (step) => (step.open ? `As many as you can, leave ${step.rir[0]} or ${step.rir[1]}.` : step.kind === 'work' && !step.assume && (step.set === 1 || step.rir[0] === 0) ? `Leave ${step.rir[0]} ${step.rir[1] - step.rir[0] > 1 ? 'to' : 'or'} ${step.rir[1]} in the tank.` : '');
export function speechFor(ev): {say?: string, p: Kind, chime?: Chime, buzz?: Buzz}|null {
  switch (ev.type) {
    case 'set-start':
      return { say: `${ev.step.name}. ${setLine(ev.step)}. ${closeText(ev.step)}`.trim(), p: 'step', chime: 'go', buzz: 'work' };
    case 'rest-start':
      if (ev.move && ev.sec <= PAIR_MOVE) return { say: `${ev.next.name}. ${setLine(ev.next)}.`, p: 'step', buzz: 'rest' };
      return { say: `Rest ${restWords(ev.sec)}.`, p: 'step', buzz: 'rest' };
    case 'heads-up':
      return { say: `${ev.next.name}. ${setLine(ev.next)}.`, p: 'step', chime: 'heads', buzz: 'heads' };
    case 'tick':
      return { p: 'info', chime: 'tick', buzz: 'tick' };
    case 'go':
      // how close to stop (P-41): with each lift's first set, unless it is where they always stop
      return { say: ev.step ? `Go. ${closeText(ev.step)}`.trim() : 'Go.', p: 'step', chime: 'lift', buzz: 'work' };
    case 'ask-last':
      return { say: ev.step?.assume ? 'Last set done.' : 'Last set done. How many more could you have done?', p: 'choice', buzz: 'choice' };
    case 'set-long':
      return { say: 'Still going? Tap Done.', p: 'step', chime: 'heads', buzz: 'heads' };
    case 'still':
      return { say: 'Paused.', p: 'step', chime: 'heads', buzz: 'heads' };
    case 'on':
      return { say: 'Carrying on.', p: 'step', buzz: 'tap' };
    case 'back':
      return { say: 'Back to the set.', p: 'step', buzz: 'tap' };
    case 'undone':
      return { say: 'Back to the set.', p: 'step', buzz: 'tap' };
    case 'rest-back':
      return { say: 'Back to the rest.', p: 'step', buzz: 'tap' };
    case 'ready-back':
      return { say: 'Back to the start.', p: 'step', buzz: 'tap' };
    case 'put-back':
      return { say: 'Undone.', p: 'step', buzz: 'tap' };
    case 'lift-back':
      return { say: `${ev.next.name} is back.`, p: 'step', buzz: 'tap' };
    case 'rest-added':
      return { say: `Added ${ev.sec} seconds.`, p: 'info', buzz: 'tap' };
    case 'move':
      return { say: moveLine(ev.move), p: 'step', chime: 'heads', buzz: 'tap' };
    case 'move-over':
      return ev.move.did === 'done' ? { p: 'info', chime: 'tick', buzz: 'tap' } : null;
    case 'finished':
      return { p: 'step', chime: 'good', buzz: 'done' };
    default:
      return null;
  }
}

/** Why a weight is held, after "aim for 9 reps". */
const HOLDS: Record<string, string> = {
  'light-day': ': today was a light one', unsure: ': one set never got its count', 'too-close': ': a set went closer to failure than planned', again: '. Do that once more and it goes up',
  near: '. A new weight gets a second go', 'hard-day': ': you pushed that part of the body to the end today',
};
const holdText = (n: {reps: number, why?: string, back?: boolean, held?: boolean}, load: string) =>
  `${n.back ? `Back to ${load} next time` : `Same weight next time (${load})`}, aim for ${n.reps} reps${n.held && n.why === 'too-close' ? '. You got the reps, with less left than planned. Do that once more and it goes up' : HOLDS[n.why] ?? ''}`;

/**
 * Next time, in words, for one lift (progression; maxed-load).
 * */
export function nextText(n: {action: string, weight: number, reps: number, from: number, why?: string, back?: boolean, held?: boolean}, ex: {name?: string, load: string, high: number}) {
  const w = (x) => weightText({ load: ex.load, weight: x });
  if (n.by === 'reps') return `Up next time: ${n.reps} reps a set`;
  if (n.action === 'up') return `Up next time: ${w(n.from)} → ${w(n.weight)}, aim for ${n.reps} reps`;
  if (n.action === 'max') {
    const top = ex.load === 'body' ? `Every set hit ${ex.high}` : `Every set hit ${ex.high} at the heaviest weight (${w(n.from)})`;
    if (n.stage === 'reps') return `${top}: next time the range goes to ${n.high}, aim for ${n.reps} reps, same weight`;
    if (n.stage === 'tempo') return `${top}: next time lower over 3 seconds, back to ${n.reps} reps`;
    if (n.stage === 'harder') return `${top}: next time move to ${n.toName}`; // at what weight, the day's list says: it may be one of their own
    if (n.stage === 'set') return `${top}: next time add a set`;
    return `${top}: at the top of this ladder, keep the sets hard`;
  }
  if (ex.climbs && n.action === 'hold') return `${n.reps} reps a set next time${n.why === 'too-close' ? '. You got them, with less left than planned: get them with 2 to spare and it goes up' : n.why === 'unsure' ? ': one set never got its count' : ''}`;
  if (n.why === 'missed') return `Lighter next time: ${w(n.from)} → ${w(n.weight)}, aim for ${n.reps} reps`;
  if (n.action === 'hold') return holdText(n, w(n.weight));
  if (n.why === 'set') return 'Next time’s weight was set earlier today'; // begun in an earlier go (visits.ts)
  return n.why === 'light' ? 'Light today. Next time starts from your usual weight' : 'Not done this time';
}

/** Next time in one line, when nothing gets heavier or lighter: a rep more only if that is what every lift done brings (summary.ts nextMark). */
export const sameLine = (lifts = []) => `${lifts.some((l) => l.next?.why === 'light-day') ? 'Your usual' : 'Same'} weights next time${lifts.some((l) => l.mark && l.mark.to !== 'more') ? '' : ', a rep more'}`;

/** A workout ended before its first working set: nothing is kept of it, so there is nothing to leave out either. */
export const NOTHING_COUNTED = 'Nothing counted: no working sets.';

/** The spoken wrap-up. */
export function finishLine(sum) {
  if (!sum.setsDone) return NOTHING_COUNTED;
  const n = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`;
  const down = sum.downCount ? `${n(sum.downCount, 'lift')} lighter` : '';
  const up = sum.upCount ? `${n(sum.upCount, 'lift')} ${sum.upCount === 1 ? 'goes' : 'go'} up next time${down && `, ${down}`}` : down ? `${down} next time` : sameLine(sum.lifts);
  return `${n(sum.setsDone, 'set')} in ${n(sum.minutes, 'minute')}. ${up}.`;
}
