/**
 * Something hurts before a workout: which part of the body, and what the day looks like then. Pure, and our own rule for
 * anyone who lifts, not medical advice: it names no condition and promises nothing.
 *   it hurts to move        the lifts that use that part go; the ones it only helps with get lighter
 *   only under a weight     the lifts that use it get lighter; none of it goes up
 *   two workouts in a row   that part rests, and the lifter is told to have it looked at
 *   a pop, numb, a bruise   the same, and today (torn.js)
 */
import { AREAS } from './areas.js';
import { EXERCISES, prevWeight } from './library.js';
import { liftName } from './buddy-words.js';
import { normal } from '../talk.js';
import { ASKED, torn } from './torn.js';

/** Lifts that lean on a part they don't train: the shoulder under a press, the lower back in a hinge or a squat with a weight held. */
const LEANS = {
  shoulders: ['db-bench', 'incline-press', 'floor-press', 'ez-floor-press', 'close-press', 'push-up', 'triceps', 'skull-crusher'],
  back: ['rdl', 'ez-rdl', 'sl-rdl', 'goblet-squat', 'db-squat', 'ez-hip-thrust', 'db-hip-thrust', 'split-squat', 'reverse-lunge', 'reverse-crunch'],
  chest: ['close-press', 'seated-ohp', 'ohp', 'ez-ohp'],
};
/** What people call each part, joints with the lifts that load them. */
const WORDS = {
  shoulders: /\b(shoulders?|rotator cuff|delts?|neck|collarbone)\b/,
  arms: /\b(arms?|elbows?|wrists?|forearms?|hands?|fingers?|thumbs?|biceps?|triceps?)\b/,
  chest: /\b(chest|pecs?|ribs?)\b/,
  core: /\b(core|abs|stomach|belly|side|obliques?)\b/,
  legs: /\b(legs?|knees?|kneecaps?|hammy|hammies|adductors?|hips?|ankles?|foot|feet|toes?|heels?|hamstrings?|quads?|thighs?|calf|calves|shins?|glutes?|butt|groin|achilles)\b/,
  back: /\b(back|spine|lats?)\b/,
};
/** The first part of the body a line names, or null. @param {string} t normal()'d words */
export const areaIn = (t) => Object.keys(WORDS).find((a) => WORDS[a].test(t)) ?? null;

const PAIN = /\b(hurts?|hurting|pain|pains|painful|sore|ach(e|es|ing|y)|tight|stiff|tweak(ed|y)?|pulled|strain(ed)?|sprain(ed)?|bad|bugging|bothering|acting up|off|funny|weird|pinch(es|ing)?|twinges?|injured|injury|rough|swollen|tender|jammed|numb|click(s|y|ing)|killing|(not|isnt|arent|aint|wasnt|dont feel|doesnt feel|hasnt been) (\w+ )?(great|good|right|happy|fine|ok|okay))\b/;
const PART = new RegExp(Object.values(WORDS).map((r) => r.source).join('|'), 'g');
const FILL = /\b(yes|yeah|yep|um|uh|well|so|a (bit|little)|maybe|just|kind of|my|the|both|left|right|lower|upper|mid|middle|inside|outside|front|top|of|and|in|on|its|it is|is|still|again|today|here|only|mostly)\b/g;
/**
 * Does this line say a part hurts? It needs a word for it, a bare part ("my left knee") or a "but" ("all good but my back"):
 * "big arms today" and "I'm back" are neither. @param {string} t normal()'d words
 */
export const sayHurt = (t) => areaIn(t) !== null && (PAIN.test(t) || ASKED.test(t) || Boolean(torn(t)) || /\b(but|except|besides|apart from)\b/.test(t) || !t.replace(PART, ' ').replace(FILL, ' ').trim());
/** Nothing but the answer: yes, no, or a part of the body. All that counts from a room where the lifter may be on the phone. @param {string} text */
export const plainHurt = (text) => { const t = normal(text); return t.split(' ').length <= 5 && (/^(no|nope|nah|yes|yeah|yep|(only )?with weight|any ?time( i move (it|them))?|(it|they) (doesnt|dont|does not|do not) hurt|nowhere else|just tired)$/.test(t) || (areaIn(t) !== null && !t.replace(PART, ' ').replace(FILL, ' ').trim())); };
/** In great shape, and says so. @param {string} t */
export const sayGreat = (t) => !PAIN.test(t.replace(/\b(no|not any|without|zero) (pains?|aches?|soreness)\b/g, '').replace(/\b(nothing|dont|doesnt|not)( \w+)? (hurts?|hurting|sore|bad)\b/g, '')) && /\b(no|nope|nah|nothing|great|good|awesome|amazing|fantastic|perfect|fresh|strong|unstoppable|never better|fine|ready|lets go|lets do (it|this)|(dont|doesnt|not)( \w+)? (hurts?|hurting|sore|bad))\b/.test(t) && !/\bnot (ready|yet|sure)\b|\b(dont|not) (really )?(know|sure)\b/.test(t);

/** "It's only tired muscle", "I'm fine": the question answered with a no. */
export const isJustTired = (text) => /\b(just|only) (the )?(tired|sore|muscle|muscles|burn|burning|fatigue|a burn|a cramp)\b|\b(its|im|i am|its all|that was) (fine|ok|okay|good|alright|nothing)\b|^(no|nope|nah)\b|\bnot (sharp|a joint|in (a|the) joint)\b/.test(normal(text));

const uses = (ex, a) => EXERCISES[ex].muscles.some((m) => AREAS[a].muscles.includes(m)) || Boolean(LEANS[a]?.includes(ex));
const helps = (ex, a) => EXERCISES[ex].also.some((m) => AREAS[a].muscles.includes(m));

/** One step down, and two where one is hardly any: the same as "too heavy" after a set. */
function lighter(it, kit) {
  const ex = EXERCISES[it.ex];
  if (ex.load === 'body' || !it.weight) return it.weight;
  const one = prevWeight(ex, kit, it.weight);
  return it.weight - one < 1 ? prevWeight(ex, kit, one) : one;
}

/**
 * The day with what hurts taken into account. A lift that stays but is held is marked asIs: it doesn't go up today, and
 * the numbers it had are the ones it keeps. The mark says nothing about why, because the day is saved and copied online.
 * @param {{items: object[]}} workout @param {Record<string, 'move'|'load'|'rest'>} hurts by area
 * @returns {{workout: object, out: string[], less: string[]}} out and less: lifts dropped and made lighter, by name
 */
export function dayWith(workout, hurts, kit) {
  const [out, less] = [[], []];
  const items = workout.items.flatMap((it) => {
    const name = liftName({ ex: it.ex }).toLowerCase();
    const on = Object.entries(hurts);
    if (on.some(([a, how]) => how !== 'load' && uses(it.ex, a))) return void out.push(name) ?? [];
    const use = on.some(([a]) => uses(it.ex, a));
    if (!use && !on.some(([a]) => helps(it.ex, a))) return [it];
    const weight = use || on.some(([a, how]) => how !== 'load' && helps(it.ex, a)) ? lighter(it, kit) : it.weight;
    if (weight !== it.weight) less.push(name);
    return [{ ...it, weight, light: true, asIs: it.light ? 'light' : true }]; // 'light': the plan had it light already, so that much may be told (HUSH in home/sync.js)
  });
  return { workout: { ...workout, items }, out, less };
}
