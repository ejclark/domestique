/**
 * What the coach teaches about each lift: two to four stills to look at
 * while setting up, at most three short cues to hear, how to hold the
 * weight, and two sentences for "tell me more". Data only; no screen.
 *
 * Three layers. A line lives in the highest one where it is true:
 *   every.js   every lift: `lines`, said once a workout at most; `breath`,
 *              the one wording for when to breathe out; `more`, for
 *              behind any "tell me more"; `gear`, by piece of kit
 *   families   lifts that move the same way: `cues` a lift takes when it
 *              has none of its own for that role; `also`, words they share;
 *              `breath`, a key of every.js breath; `least`, as for a lift
 *   lifts      one lift
 *
 * One lift:
 *   family   a key of FAMILIES
 *   grip     what is in the hands and which way the palms face (12 words)
 *   cues     { in, feel, avoid }: how to get in, the one thing to feel, the
 *            one mistake to head off. Each { at, say, src, safety? }
 *   also     one more still with a guideline that is not spoken (optional);
 *            with only `at`, the words are its family's
 *   down     after the last rep, or when stuck: how the weight gets down with
 *            no spotter (12 words). Every lift with a `bail` has one
 *   first    the cue that shows when only one does; a safety cue wins
 *   breath   where it isn't its family's: which word it breathes out on
 *   least    the cue that makes room for the breath, 'in' when not said: the
 *            one the moving figure shows by itself. Never `first`, never a
 *            safety cue (then the next one goes). It keeps its still
 *   more     "tell me more": two sentences at most, nothing a cue says
 *   moreSrc  what `more` rests on
 *   differ   where good sources disagree, and which we follow (not shown)
 *
 * say: three to five words, the same words on the still and out loud.
 * src: source ids, or 'common' for common practice with no source found.
 * at:  the moment of the rep, as a picture the figure already has:
 *   'start' | 'far' (the other end: Bottom, or Top) | 'back' (on the way
 *   back) | 0..1 (that far through the way out; 1..2 on the way back) | a set-up card's id
 *   ('setup', 'setup-1', ...). One still a moment.
 */
import { moveFor } from '../technique.js';
import { EXERCISES } from '../library.js';
import { farCard, backCard, isSetup, setupCards } from '../card.js';
import { SHARED_SOURCES } from './sources.js';
import { EVERY } from './every.js';
import * as squats from './squats.js';
import * as hinges from './hinges.js';
import * as presses from './presses.js';
import * as pulls from './pulls.js';
import * as arms from './arms.js';
import * as core from './core.js';

const FILES = [squats, hinges, presses, pulls, arms, core];
const all = (k) => Object.assign({}, ...FILES.map((f) => f[k]));

/** Lifts that move alike, by key: { cues }. */
export const FAMILIES = all('families');
/** Each lift's own teaching, before its family's cues are filled in. */
export const LIFTS = all('lifts');
/** Every source a line may name. */
export const SOURCES = { ...SHARED_SOURCES, ...all('sources') };
export { EVERY };

/** The order cues are given in. */
export const ROLES = ['in', 'feel', 'avoid'];
/** The hard half of the rep, a part of the way into it, for the breath: on the way out where the lift starts at the bottom, else on the way back. Beside no other cue's moment. */
const HARD = { out: 0.35, back: 1.5 };
/** How far through the rep (0 = start, 1 = far end) the figure is on the way-back picture. */
export const BACK_T = 0.45;

/** Where a moment falls: set-up cards first, then the rep in order. */
function order(move, at) {
  if (isSetup(at)) return setupCards(move).indexOf(at) - 100;
  return at === 'start' ? 0 : at === 'far' ? 1 : at === 'back' ? 2 : at;
}

/** The picture that shows a moment: a card id, or a rep frame 0..1 (card.js scene). */
export function pictureAt(move, at) {
  return at === 'far' ? farCard(move) : at === 'back' ? backCard(move) : at;
}

/** Where the looping figure pauses for a moment: { t, way: 'out' | 'back' }, or null for a set-up still. */
export function holdAt(at) {
  if (isSetup(at)) return null;
  if (at === 'back') return { t: BACK_T, way: 'back' };
  if (at > 1) return { t: 2 - at, way: 'back' };
  return { t: at === 'start' ? 0 : at === 'far' ? 1 : at, way: 'out' };
}

/** The breath of a lift, as a cue of its own: when, and in which words. */
function breathOf(lift, family, move) {
  const at = move.starts === 'bottom' ? HARD.out : HARD.back;
  return { role: 'breath', at, ...EVERY.breath[lift.breath ?? family.breath], picture: at > 1 ? 2 - at : at, hold: holdAt(at) };
}

/** The cue that makes room for the breath where there are three: the least useful one that may go. */
function leastOf(cues, first, least) {
  if (cues.length < ROLES.length) return null;
  return [least, ...ROLES].map((role) => cues.find((c) => c.role === role)).find((c) => c !== first && !c.safety) ?? null;
}

/**
 * A lift's teaching, ready to show and say, or null when it has none.
 * cues come in ROLES order, stills in the order of the rep; a still that
 * a cue speaks for carries its role. taught: the three short steps, the
 * breath one of them, in the order of the rep. gear: what to check first.
 * @param {string} id
 */
export function teachingFor(id) {
  const lift = LIFTS[id];
  const move = moveFor(id);
  if (!lift || !move) return null;
  const family = FAMILIES[lift.family];
  const cues = ROLES.flatMap((role) => {
    const cue = lift.cues[role] ?? family.cues[role];
    return cue ? [{ role, ...cue }] : [];
  });
  const stills = [...cues, ...(lift.also ? [{ role: null, ...family.also, ...lift.also }] : [])]
    .map(({ at, say, role }) => ({ at, say, role, picture: pictureAt(move, at), hold: holdAt(at) }))
    .sort((a, b) => order(move, a.at) - order(move, b.at));
  const first = cues.find((c) => c.role === lift.first);
  const least = leastOf(cues, first, lift.least ?? family.least ?? 'in');
  const breath = breathOf(lift, family, move);
  const taught = [...stills.filter((s) => s.role !== null && s.role !== least?.role), breath].sort((a, b) => order(move, a.at) - order(move, b.at));
  return {
    id, family: lift.family, grip: lift.grip, cues, stills, first, breath, taught,
    more: lift.more,
    down: lift.down ?? null,
    gear: EXERCISES[id].kit.flatMap((k) => EVERY.gear[k]?.say ?? []),
  };
}
