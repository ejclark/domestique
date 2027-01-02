/**
 * Hands-free: what the lifter said, as an action the page can do at once, with no call to Claude.
 * Strict on purpose: only a short line that plainly is a command counts, because everything else is talk and goes
 * to the gym buddy whole (buddy.ts). The big buttons always work.
 *   "done" / "I'm done, got nine"           the set is done (and how many reps)
 *   "two" / "two left in the tank" / "none"  reps left in the tank
 *   "got eight" / "only did 7" / "13x"       reps done
 *   "one short" / "couldn't get the last two"   that many fewer than the plan, and none left (short-set.ts)
 *   "ready"                                  set up for the next lift
 *   "skip" / "skip this lift"                cut the rest short / drop the lift
 *   "wait" / "hold on" / "not yet"           the clock stands until "ready" (buddy.ts stand)
 *   "more time" / "another minute"           15 s more rest, or as much as they say (rest-flow.ts)
 *   "back" / "undo"                          the last thing taken back (step-back.ts)
 *   "too heavy" / "too easy"                 a step lighter / heavier (session rules decide)
 *   "that was easy" / "that was zero"         off what they always leave: 4 or more left, or none
 *   "side view" / "from the front" / "closer"            the 3D lifter from another side (look-round.ts)
 *   "closer to failure" / "leave more in the tank"   how close every set goes, from here on
 *   "what's the next weight down"           that weight, and the reps to shoot for
 *   "make it 20 pounds" / "I'm going to lift 25" / "going with thirty"   that weight for the sets to come (same rules)
 *   "five pounds lighter" / "take a rep off"   the plus and the minus on the screen (by-steps.ts)
 *   "I used 25"                              the weight the last set was really done with
 *   "I did 8 of 10" / "could only do eight"  reps done: the first number
 *   "let's do 10"                            pounds or reps? the buddy asks (unclear)
 *   "count" / "start over" / "stop counting"   the count from the top / off (count.ts); "slower" / "faster"
 *   "step two" / "what should I avoid" / "show me that again"   that line of the lift's list, shown (part-film.ts)
 *   "fix last set" / "options"               what the rest's own buttons open
 *   "show me" / "I know this one"            the lift's stills / no more teaching on it
 *   "shorter rests" / "drop the last lift" / "keep going"   the ways out when behind (pace.ts)
 *   "undo" / "I wasn't done"                 back to the set
 *   "say that again" / "I didn't catch that"  the coach's last answer again
 *   "what's next" / "how much weight"        say the next set again
 */
import { normal } from '../talk.ts';
import { gearIn } from './gear-words.ts';
import type { Change } from './kit.ts';
import { viewIn } from './look-round.ts';
import { poundsBy, repsBy } from './by-steps.ts';
import { shortIn } from './short-set.ts';
import { warmIn } from './warm-weight.ts';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const NUM = { ...Object.fromEntries(WORDS.map((w, n) => [w, n])), none: 0, nothing: 0, won: 1, a: 1, to: 2, too: 2, tree: 3, for: 4 };
const N = `(\\d{1,2}|${Object.keys(NUM).join('|')})`;
/** A digit or a number word (and what speech recognition writes for one) as a number. */
const num = (w: string) => (/^\d+$/.test(w) ? Number(w) : NUM[w] ?? null);

const NOT = /\b(not|arent|isnt|wasnt|almost|nearly|when|until|before|if|havent|never)\b/;
/** A pattern where # stands for a number. */
const re = (s) => new RegExp(s.replace(/#/g, N));
const LEFT = [
  re('\\b# (?:more |reps |good |good reps |more reps )?(?:left|in the tank|in reserve|in me|to spare)\\b'),
  re('\\b(?:had|have|left|got) (?:about |maybe |like )?# (?:more|left|in the tank)\\b'),
  re('\\bcould(?:ve| have)? (?:have )?(?:done|do|got|gotten) (?:about |maybe |like )?# (?:more|extra)\\b'),
];
/** Number words as digits, up to ninety nine, for lines about a weight: "twenty five" is 25, "seventeen and a half" is "17 5". */
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const UNITS = Object.fromEntries(WORDS.slice(1, 20).map((w, n) => [w, n + 1]));
export const digits = (t) => t
  .replace(/\b(twent|thirt|fort|fift|sixt|sevent|eight|ninet)ies\b/g, '$1ys') // "forties": the forty pounders
  .replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})(?: (${WORDS.slice(1, 10).join('|')}))?(s?)\\b`, 'g'), (_, a, b, s) => `${TENS[a] + (UNITS[b] ?? 0)}${s}`)
  .replace(new RegExp(`(?<!\\b(?:that|this|the|last|next|first) )\\b(${Object.keys(UNITS).join('|')})\\b`, 'g'), (w) => UNITS[w]) // not "that one"
  .replace(/\b(\d+) (?:and a half|point 5|1 2)\b/g, '$1 5')
  .replace(/\b([2-9])0 5\b/g, '$15'); // "20 5" is twenty five said slowly: nothing in the gym weighs 20.5
/** Every number in a line, as weights are said: "twenty two and a half" is 22.5. */
export const numbersIn = (text: string): number[] => [...digits(normal(text)).matchAll(/\b(\d{1,3})( 5)?\b/g)].map((m) => Number(m[1]) + (m[2] ? 0.5 : 0));
/** A weight, "22 5" for 22.5 as normal() leaves it, and how it may trail off. Anything else after it makes the line talk. */
const LB = '(?:the )?(\\d{1,3})( 5)?s?( pounds?| lbs?)?';
const TAIL = '(?: (?:please|from now on|instead|next|next time|now|then|again|today|tonight|this time|to start|to start with|(?:in |on )?each(?: hand| side| arm)?|(?:a|per) (?:hand|side|arm)|in (?:both|either) hands?|both sides|apiece|dumbbells?|for this|for this one|for this set|for this lift|on this|on this one|on that one|for that one|on that|for the (?:first|next) (?:set|one)))*$';
const LEAD = '^(?:(?:so|ok|okay|alright|yeah|and|well|then|actually|i think|probably|maybe|just|please|lets|fine|can we|can you) )*';
const WILL = '(?:(?:im|i am|were|we are) (?:just |probably )?(?:going to|gonna)|going to|gonna|ill|i will|lets|let me|i want to|i wanna|id like to)(?: just| probably| try to)*';
/** Said of the weight in their hands, or about to be. Plain enough to act on. */
const USING = [
  `${LEAD}(?:make it|make that|change (?:it|that|the weight) to|set (?:it|the weight) to|(?:go|drop|move|bump|switch)(?: it| that| the weight)?(?: up| down)? to|use|give me|gimme|put|throw|grab|load)`,
  `${LEAD}${WILL} (?:lift|use|be (?:lifting|using)|go with|start with|start at|start on|stay at|stay with|stick with|grab|load|put on)`,
  `${LEAD}(?:(?:im|i am|were) )?(?:going with|using|lifting|starting (?:with|at|on|off at)|staying (?:at|with)|sticking with)`,
  `${LEAD}(?:start|put|keep|leave) (?:me|it|that|this)(?: off)? (?:at|with|on)`,
  `${LEAD}(?:(?:i |we |im |i am )?(?:go|went|going|switch|switched|drop|dropped) |i want to go )?back to`,
  `${LEAD}(?:start (?:with|at)|stay (?:at|with)|stick with|go with)`,
  `${LEAD}(?:my|the) (?:weight|starting weight)(?: (?:is|will be|for this(?: one)? is))`,
].map((r) => new RegExp(`${r} ${LB}${TAIL}`));
/** "Let's do 30", "I'll go 25": pounds when it says so or no set is that long, else it could be either. */
const DOING = new RegExp(`${LEAD}(?:${WILL} (?:do|go|try|press|curl|row|bench)|(?:im |i am )?(?:doing|trying)|do|try|go|(?:can|could) (?:we|i) (?:do|go|try)(?: like)?) ${LB}${TAIL}`);
/** "Actually twenty was fine": back to it, where it was the weight (buddy-commands.ts hadIt). */
const WAS_FINE = new RegExp(`${LEAD}${LB} (?:was|is) (?:fine|good|better|right|okay|ok|perfect|enough)(?: for (?:me|that|this|it))?$`);
/** "25 pounds" on its own. */
const BARE = new RegExp(`${LEAD}(?:about |im at |ive got |i have |its )?${LB}${TAIL}`);
/** "Forty in each hand", "forty each", "forties": a weight with no pounds in it. */
const HANDS = /\b(each|a|per|both|either) hands?\b/;
const EACH = /\b(each|apiece|(a|per|both) (sides?|arm))\b/;
const FORTIES = /\b\d{1,3}( 5)?s\b/;
/** The weight a set was really done with. */
const USED = new RegExp(`${LEAD}(?:that was|(?:that|this|the|my)(?: last)? set was(?: with)?|i did (?:it|that|that one|them|those) with|i used|used|i was (?:at|using|lifting)|i lifted|i did|i had|went with|i went with|i started at) ${LB}${TAIL}`);
/** No set in the program is longer than this, so a bigger number is not taken for reps unless it says reps. */
export const MOST_REPS = 20;

/** The lift it is for, when they name one: "give me 35 for the curls". */
/** What people put in front of it: with two presses in a day it says which. */
const KIND = '(?:(?:dumbbell|one arm|chest supported|biceps?|seated|standing|side|front) )*';
const LIFTS = `(?:the |my |these |those |this )?${KIND}(`+'(?:lateral |incline |floor |hammer |shoulder |overhead )?(?:curls?|rows?|bench|close grip|press(?:es)?|raises?|squats?|lunges?|deadlifts?))(?: press)?';
const ON = new RegExp(` (?:back )?(?:for|on|in) ${LIFTS}(?= |$)`);
/** "Make the bench 40", "bench at 40". */
const NAMED = new RegExp(`${LEAD}(?:make |change |set |put )?${LIFTS} (?:to |at |with )?${LB}${TAIL}`);

/** The lift's own word, one of its name: "curls" is curl, "close grip" is close-grip, and "incline press" is the incline. */
const liftWord = (lift) => lift.replace(/^(lateral|incline|floor|hammer|shoulder|overhead) .*$/, '$1').replace(/(press)es$|s$/, (_, p) => p ?? '').replace(' ', '-');

/** A line about pounds, or one that could be pounds or reps, or null. */
function weightIn(t: string) {
  const d = digits(t);
  const lb = (m) => Number(m[1]) + (m[2] ? 0.5 : 0);
  const one = liftWord;
  const on = t.match(ON);
  if (on) {
    const rest = t.replace(ON, '').trim();
    const bare = digits(rest).match(BARE);
    const w = weightIn(rest) ?? (bare && { type: 'weight', weight: lb(bare) });
    return ['weight', 'unclear'].includes(w?.type) ? { type: 'weight', weight: w.weight ?? w.n, lift: one(on[1]) } : null;
  }
  const named = d.match(NAMED);
  if (named) return { type: 'weight', weight: lb(named.slice(1)), lift: one(named[1]) };
  for (const r of USING) {
    const m = d.match(r);
    if (m && !/\bback to\b/.test(d)) return { type: 'weight', weight: lb(m) };
    if (m && lb(m) >= 5) return { type: 'weight', weight: lb(m), back: true }; // "back to two" is no dumbbell. Only to one the lift had (buddy-commands.ts hadIt)
  }
  let m = d.match(WAS_FINE);
  if (m && lb(m) >= 5) return { type: 'weight', weight: lb(m), was: true };
  m = d.match(DOING);
  if (m) return m[2] || m[3] || lb(m) > MOST_REPS ? { type: 'weight', weight: lb(m) } : { type: 'unclear', n: lb(m) };
  m = d.match(USED);
  if (m && (m[2] || m[3] || /\b(used|using|lifting|went with|started at)\b/.test(d) || (lb(m) > MOST_REPS && /\b(it|that|one|them|those|set was) with\b/.test(d)))) return { type: 'used', weight: lb(m) };
  if (m && lb(m) >= 10 && /\b(it|that|one|them|those|set was) with\b/.test(d)) return { type: 'unclear', n: lb(m) }; // twelve of them, or the twelves
  m = d.match(BARE);
  if (!m) return null;
  if (HANDS.test(d)) return { type: 'weight', weight: lb(m), bare: true, each: true };
  if (m[3]) return { type: 'weight', weight: lb(m), bare: true };
  if (EACH.test(d)) return lb(m) > MOST_REPS ? { type: 'weight', weight: lb(m), bare: true, each: true } : { type: 'unclear', n: lb(m), each: true }; // "ten each" can be reps
  return FORTIES.test(d) && lb(m) >= 5 ? { type: 'weight', weight: lb(m), bare: true } : null;
}

/** "8 of 10", "I could only do eight out of ten": the first number is what was done. The rest of the line may say what was left. */
const DID = '(?:(?:i|ive|we) )?(?:only |just |maybe |about )*(?:did|got|get|hit|made|managed|finished|completed|(?:could|can)(?: only| just)(?: be able to)?(?: do| get| manage| hit| make)?|(?:could|can) (?:do|get|manage|hit) (?:only|just)|was (?:only |just )?able to (?:only |just )?(?:do|get|manage|hit)|only (?:be )?able to (?:do|get|manage|hit)|(?:was )?only able to)(?: to)?(?: only| just| about| maybe| like)*';
const THERE = '(?: reps?)?(?: (?:on|for|in|of) (?:that|this|it|them)(?: one| set| time)?| that time| this time| there| that set)?(?: (?:with|and) .*)?$';
const REPS_DONE = [
  new RegExp(`${LEAD}(?:${DID} )?(\\d{1,2}) (?:out )?of (?:the )?\\d{1,2}${THERE}`),
  new RegExp(`${LEAD}${DID} (?:all )?(\\d{1,2})${THERE}`),
  new RegExp(`${LEAD}all (\\d{1,2})${THERE}`),
  new RegExp(`${LEAD}(?:change|fix|correct) (?:the |my )?(?:reps?|count)(?: to| at)? (\\d{1,2})$`),
  /^(?:ok |okay |alright |yeah |yep |and )*that(?:s| is| was| makes)(?: only| just| about)? ([5-9]|[1-9]\d)(?: reps?)?(?: done)?$/, // "that's 12"; under 5 it may be what was left
];
/** What may come before the count: "done, ...", "I was shooting for 10 and ...". */
const BEFORE = /^(?:(?:ok |okay |im |i am |all )*(?:done|finished) (?!with|at)(?:and )?|(?:i was |im |i am )?(?:shooting|aiming|going|trying|supposed to go) for \w+(?: reps?)? (?:and|but) )/;
/** What was left, said after the count with or without an "and". */
const TANK = / (?:with |and |but )?(?:about |maybe |had )?(?:\d+|nothing|none|plenty|a lot)(?: more| good| reps)* (?:left|in the tank|in reserve|in me|to spare)\b.*$/;
const countOf = (t) => digits(t.replace(BEFORE, '')).replace(TANK, '');
/** What is still to come is a plan, not a count: "I'm going to do 10 reps". */
const PLAN = /\b(going to|gonna|ill|i will|lets|let me|i want to|i wanna|try for|aim for|aiming for|shooting for|shoot for|supposed to|should i|next (set|time|round))\b/;
const EMPTY = /^(that was |it was |that )?(a )?zero$|\bcouldnt (do|get|have done|have gotten) (another|one more)( one| rep)?\b|\ball i had\b|\b(nothing|none|zero) (left|in the tank|in reserve)\b|\b(went |that was |to )failure\b|\ball out\b/;
const PLENTY = /\b(plenty|loads|lots|a lot|tons|a bunch) (more|left|in)\b|^(plenty|loads|a lot|lots|a bunch|tons)$/;
const REPS = [re('\\b(?:got|did|hit|managed|made|only|just|(?:done|finished|stopped|failed|ended|out) (?:with|at)) (?:only |just |about )?#(?: reps?)?(?: (?:with|and) .*)?$'), re('\\b# reps?\\b')];

/** "I did it with one": how many dumbbells, no reps and no weight. */
export const HOW_MANY_BELLS = /^(i )?did (it|that|them|those) with (a|one|two)( dumbbells?| of them)?$/;
/** "I could have done 18": what was in them, never what they did. */
export const WOULD_HAVE = /(?:\b(?:but|and|though) )?(?:\bi )?(?:(?:probably|maybe|definitely|easily) )?\b(?:could|would|should|might)(?: have|ve) (?:\w+ ){0,3}?(?:done|gotten|got|gone|made|hit|managed)\b.*$/;
/** Reps done in a line, 1 to 50, or null. "got two left" is about the tank, not the set. */
function repsIn(t) {
  t = t.replace(WOULD_HAVE, '').trim(); // "got 8, but I could have done two more" is 8
  if (!t || PLAN.test(t.replace(BEFORE, ''))) return null;
  const c = countOf(t);
  for (const r of REPS_DONE) {
    const n = Number(c.match(r)?.[1] ?? 0);
    if (n >= 1 && n <= 50) return n;
  }
  const d = digits(t.replace(BEFORE, ''));
  for (const r of REPS) {
    const n = num((d.match(r) ?? t.match(r))?.[1] ?? '');
    if (n >= 1 && n <= 50) return n;
  }
  return null;
}

/** Only a count, with nothing said beside it that is worth an answer. */
const justCount = (t) => { const d = countOf(t); return !/ (?:with|and|but) /.test(d) && REPS_DONE.some((r) => r.test(d)); };

/** "One or two left": the lower. */
const OR_LEFT = /\b(\d{1,2}) (?:or|to|maybe) (\d{1,2})(?: more| good| reps)* (?:left|in the tank|in reserve|in me|to spare)\b/;
/** Reps left in the tank in a line, 0 to 4 (4 is 4 or more), or null. */
function leftIn(t) {
  if (EMPTY.test(t)) return 0;
  if (PLENTY.test(t)) return 4;
  const or = OR_LEFT.exec(digits(t));
  if (or) return Math.min(4, Number(or[1]), Number(or[2]));
  for (const r of LEFT) {
    const n = num(t.match(r)?.[1] ?? '');
    if (n !== null) return Math.min(4, n);
  }
  return null;
}

/** One thing said to the coach, as a command: its kind, and the numbers and words it came with. */
export type Heard = { type: string, n?: number, reps?: number, rir?: number|null, weight?: number, fix?: boolean, bare?: boolean, was?: boolean, back?: boolean, by?: number, on?: boolean, view?: string, what?: string, plain?: boolean, loose?: boolean, lift?: string|null, each?: boolean, changes?: Change[], undo?: boolean };

const SHORT: [string, RegExp][] = [
  ['countoff', /^(stop counting|(the )?count(ing|er)? off|no (more )?count(ing)?|(please )?dont count|turn (the )?count(ing|er)? off|turn off the count(er)?)$/],
  ['recount', /^((please )?(start |begin )?count(ing)?( (again|with me|on|for me|me in|over|my reps|reps))?|start (over|again|now)|from (the top|zero)|(re)?start (the |my )?count( over| again)?|restart|turn (the )?count(ing|er)? on|turn on the count(er)?)$/],
  ['slower', /^((go |a bit |a little |count )*slower( please)?|slow (it )?down|(youre |its |thats )?too fast)$/],
  ['faster', /^((go |a bit |a little |count )*faster( please)?|speed (it )?up|(youre |its |thats )?too slow)$/],
  ['more-on-it', /^(tell me more|more about (it|this|that|this lift)|why)$/],
  ['step1', /^(show me |go (back )?to |back to |play )?((step|number|part) (one|1)|(the )?first (step|one|part))( again)?$/],
  ['step2', /^(show me |go (back )?to |back to |play )?((step|number|part) (two|to|too|2)|(the )?second (step|one|part))( again)?$/],
  ['step3', /^(show me |go (back )?to |back to |play )?((step|number|part) (three|3)|(the )?(third|last) (step|part))( again)?$/],
  ['avoid', /^((and )?what (should|must|do|shouldnt|cant) i (avoid|not do|watch( out)? for|look out for)|what to avoid|avoid|(show me |whats )?(the )?mistake( to avoid)?|show me (what to avoid|the wrong way))$/],
  ['that', /^(show me (that|it|this|that one)( one)? again|show (that|it) again|(that|once more|one more time) again|(play|do) (that|it) again|once more)$/],
  ['show', /^(show me( how( to do (it|this))?| again| the lift| slowly)?|how do (i|you) do (it|this|that)( (lift|one))?|how to do it|what does it look like)$/],
  ['fixset', /^(fix|change|correct|edit) (the |my |that )?(last )?set$|^(that|the last) set (was|is) wrong$|^(thats|that is) (wrong|not right)$/],
  ['options', /^((show |open |close )?(me )?(the |my )?(options|buttons|menu)|what are my options|close)$/],
  ['words', /^(so |and |ok |okay )?((show me )?(what (else )?)?(can|do|could|should) i say( to you| here| now)?|what are (the|my) (words|commands)|(show me )?(the |my )?commands)$/],
  ['gotit', /^((ok|okay|yeah|yep) )?(i )?got it( now)?$|^skip (the )?(pictures|steps|teaching|clip|video|how to)$/],
  ['known', /^i (already )?(know|got) (this|that) (one|lift)$|^i (already )?know (how to do )?(it|this)$/],
  ['shortrests', /^((take |lets do |do )?(the )?short(er)? rests?|rest less|cut the rests?|shorten the rests?)$/],
  ['droplast', /^(drop|skip|cut|leave out) (the )?last (lift|one|exercise)$/],
  ['skiplift', /^(skip|drop|leave) (this|that|the) (lift|exercise|one|move|movement)$|^next (lift|exercise)$/],
  ['swap', /^(please |can we |lets |ill |i will )*(swap|switch)( (it|this|that|lifts?|the lift|exercises?|squats?|to|for|back)| the other( one)?| (the |a )?(goblet|dumbbell)( squats?)?| out)*( please)?$|^(do |give me |i want )?(the |a )?((other|different) (one|lift|exercise|squat)|another (lift|exercise|squat|one instead))( instead)?$|^(can i do |do |give me )?something else( instead)?$|^((lets |can we |can i )?do )(a )?different one$|^change (the |this )?(exercise|lift)$/],
  ['lowers', /^(please |do |lets do |ill do |i will do |switch to |give me )*(the |some )?(slow (lowers?|lowering|negatives?)|negatives|lower(ing)? slowly|just lower(ing)?)( instead| from here| now)?$|^i ?(cant|can not|cannot) do (any )?more( pull ?ups?| chin ?ups?)$|^im out of pull ?ups?$/],
  ['skip', /^skip( it)?( the)?( rest)?$/],
  ['more', /^(more time|(some )?more rest|add (30|thirty)( seconds)?|(one|another|a) (more )?minute( more)?|(30|thirty) more( seconds)?|hold on|hang on|one (sec|second|minute|moment)|wait( up| a (sec|second|minute|moment)| (for )?(30|thirty)( s| sec| seconds)?)?|give me (a|another|one) (sec|second|minute|min|moment)|(im )?not ready( yet)?|not yet)$/],
  ['pause', /^(please |lets |just |can we |can you )*(pause|hold it there|take a break|time ?out)( (the |this |my )?(workout|set|rest|clock|timer|count|it|this|here|there|everything))?( for (a|one) (sec|second|minute|moment|bit))?( please)?$|^stop the clock$/],
  ['resume', /^(im |i am |its |its all |all |yeah |yes |no )*(ok|okay|fine|good|alright|carry on|keep going|resume|continue)( now)?$|^(resume|continue|carry on|keep going)( the workout)?$/],
  ['ready', /^(?!set$)(ok |okay |alright |yeah |yes |and |im |i am |all )*(ready|set|set up|good to go|lets go|lets do it|go|start( the( next)? set| my set| it)?|begin)( to go| now)?$/],
  ['nextset', /^(start |on to |go to )?(the )?next set$/],
  ['repeat', /^((can|could) you )?(say (that|it) again|repeat( that| it)?|come again)( please)?$|^what (did you (just )?say|was that)$|^i (didnt|did not|couldnt) (catch|hear|get|read) (that|it|you)$/],
  ['again', /^(how (do|should|am) i (supposed to |meant to )?hold (it|them|this|these|the (dumbbells?|weights?|bar))( again)?|whats (next|the next (set|lift|one)|the weight|my weight|up next)|what is next|what (weight|lift)( is it| now| next)?|how (many reps|much weight|heavy)( is it| again| now)?|what am i (doing|lifting)( next| now)?)$/],
  ['timeleft', /^(so )?(how (much )?long(er)?( is| have i got| do i have| until i (go|start))?( left| to go)?( now)?|how much (time|rest)( is| have i got| do i have)?( left| to go)?|time left|when do i (go|start)( again)?)$/],
  ['down', /\b(next|one) (weight|step|size|one) (down|lighter)\b|^how many (reps )?(if i go|at the next one) (down|lighter)/],
  ['lighter', /^((its |thats |that was |it was |this is |way |a bit |a little |bit )*too heavy|(go |lets go |a bit )?lighter( please)?|(drop|lower) (it|the weight)( down)?|(reduce|decrease) the weight|(turn|bring|take) the weight down|take (some|a little|a bit of)( of the)? weight off|take some off|less weight)$/],
  ['easy', /^(that|it|this)( one)?(s| was| is| felt)? (pretty |really |so |very |super |kind of |a bit |a little |way )*(easy|light)( for me)?$|^(pretty |really |super )?easy$/],
  ['closer', /^((go|push|take) (me |it )?)?closer to failure$|^push me (harder|closer)$/],
  ['further', /^((stop|stay) )?(further|farther) from failure$|^(leave|keep) more in the tank$/],
  ['same', /^((the |my )?(same|usual)( (weight|one|ones|thing|again))?( (as|like) (last time|before|always|usual|ever))?|(like|as) last time|(what|whatever) i (did|used|had) last time)( please| again)?$/],
  ['heavier', /^((its |thats |that was |it was |this is |way |a bit |a little |bit )*too (light|easy)|(go |lets go |a bit )?heavier( please)?|(bump|move) (it|the weight) up|(turn|bring) the weight up|(raise|increase) the weight)$/],
  ['finish', /^(end|finish|stop) (the |my |this )?workout$|^(im )?done for (today|the day|tonight)$|^(lets )?call it( a (day|night))?$/],
  ['quiet', /^(be )?(quiet|silent)$|^(hush|shush|shut up)$|^(stop talking|no more questions|less talking)$/],
  ['chat', /^(talk to me|you can talk( again)?|unmute)$/],
  ['back', /^(ok |okay |oops |no |please )*((go |take me |one step |a step |step )?back( (one|a) step| up| one)?|undo( (that|it))?|(take|bring) (that|it) back)( please)?$|^(go )?back (a|to the last|to the previous) (set|step|one|screen)$|^previous( (one|set|step|screen))?$|^last screen$|^(i )?(pressed|said|hit) the wrong (thing|one|button)$/],
  ['undo', /^((im |i am |i was )?not done( yet)?|(i )?wasnt done|back to (the |my |that )?set|undo skip)$/],
  ['pounds', /^(in |its |the |i mean )*(pounds?|lbs?|weight)$/],
  ['reps', /^(its |the |i mean )*reps?$/],
  ['yes', /^(yes|yeah|yep|yup|sure|do it|please|please do|yes please|go ahead|(yes |yeah |yep |ok |okay )?(end|finish) it( here| now)?)$/],
  ['no', /^(no|nope|nah|dont|no thanks|leave it|no wait|never ?mind|cancel)$/],
];

/** How people take back a number they just said. */
const FIXES = /^(?:(?:no|nope|nah|sorry|oops|wait|actually|i mean|i meant|i said|not that|correction|scratch that|make that) )+/;

/** What a line says, "no, I mean ten" included: a number put right is that number ({..., fix: true}). */
export function parseHeard(text: string): Heard|null {
  const t = normal(String(text ?? ''));
  const rest = t.replace(FIXES, '');
  const cmd = rest !== t ? parseLine(rest) : null;
  return cmd && ['number', 'log', 'weight', 'used', 'unclear'].includes(cmd.type) ? { ...cmd, fix: true } : parseLine(text);
}

const BAR = '(?:the |a |my |that )?(?:pull ?up|chin ?up) bar';
const BAR_ON = new RegExp(`^(?:(?:so|ok|okay|and|yeah|hey|now|today) )*(?:(?:i|we) (?:have|got|have got|now have|put up|set up|hung|installed|brought(?: down)?)|ive got|add|use|turn on|theres) ${BAR}(?: (?:up|down|now|today|in|here|down here|in (?:the|my) gym|set up))*$|^${BAR} (?:is |s )(?:now )?(?:up|here|ready|in|down here|set up|in place|in (?:the|my) gym)(?: now)?$|^(?:add|turn on) (?:the )?pull ?ups$`);
const BAR_OFF = new RegExp(`^(?:(?:so|ok|okay|and|today) )*(?:(?:i|we) (?:dont|do not) have ${BAR}|no pull ?up bar|(?:turn off|take out|remove) (?:${BAR}|(?:the )?pull ?ups))(?: (?:here|today|now|down here|anymore|any more))*$|^${BAR} (?:isnt|is not|s not|is gone|isnt here|isnt up)(?: (?:here|up|there|in place))?(?: (?:today|now|anymore|any more))?$`);
/** Their pull-up bar, there or gone: a whole sentence that says so, never a mention of it. @param t normal() words */
export const barIn = (t: string): boolean|null => (BAR_ON.test(t) ? true : BAR_OFF.test(t) ? false : null);

/** A change of their gear, or the way back from one; null when it is about something else. */
function gearHeard(text: string, t: string, words: number): {type: 'gear', undo?: boolean, changes?: Change[]}|null {
  const gear = gearIn(text);
  if (gear && (gear.unknown || gear.changes.length || /\b(back|fixed|repaired)\b/.test(t))) return { type: 'gear' }; // which piece, with what they have now: buddy-gear.ts
  const bar = words <= 14 ? barIn(t) : null;
  if (bar !== null) return { type: 'gear', changes: [{ id: 'pullbar', on: bar }] };
  if (/^(?:undo|take back|put back) (?:the |that |my )?(?:gear|equipment)(?: change)?$|^(?:put|take) (?:the |that |my )?(?:gear|equipment) back$/.test(t)) return { type: 'gear', undo: true };
  return null;
}

/**
 * @returns rir and reps come alone or together
 *   ({type: 'log'}); 'done' may carry them too. null: not a command, so it is talk.
 */
function parseLine(text: string): Heard|null {
  const t = normal(String(text ?? '')
    .replace(/\b(\d{1,2})\s*\/\s*(?!2\b)(\d{1,2})\b/g, '$1 of $2') // "8/10" is how recognition may write it
    .replace(/\b(\d{1,2})\s?x\b(?!\s*\d)/gi, '$1 reps')); // and "13x", for thirteen
  if (!t) return null;
  const words = t.split(' ').length;
  const view = viewIn(t); // "side view", "zoom in": the camera round the lifter
  if (view) return { type: 'view', view };
  const gear = gearHeard(text, t, words);
  if (gear) return gear;
  if (words <= 9) for (const [type, r] of SHORT) if (r.test(t)) return { type };
  const short = words <= 12 ? shortIn(t) : null; // before "one less": that is off the count as it is kept, this is off the plan
  if (short) return { type: 'short', ...short };
  const by = words <= 9 ? repsBy(t) : null;
  if (by) return { type: 'repsby', by };
  const lb = words <= 11 ? poundsBy(digits(t)) : null;
  if (lb) return { type: 'poundsby', by: lb };
  if (HOW_MANY_BELLS.test(t)) return null;
  const w = words <= 14 ? warmIn(digits(t)) ?? weightIn(t) : null;
  if (w) return w;
  const rir = words <= 12 ? leftIn(t) : null;
  const flat = /^(?:im )?done (?:at )?(\d{1,2})$/.exec(digits(t)); // "done, fourteen": over 4 it is the count; "done, two" could be what was left
  const reps = flat && Number(flat[1]) > 4 ? Number(flat[1]) : words <= 12 ? repsIn(t) : null;
  const more = { ...(reps !== null && { reps }), ...(rir !== null && { rir }) };
  // "eight nine ten done", "ok I'm done, got nine"; not "I'm not done", "when I'm done"
  if (t === 'next' || (words <= 12 && /^(ok |okay |alright |and |that |thats |set |im |i am |all )*(done|finished)\b|\b(done|finished|racked it)$/.test(t) && !NOT.test(t) && !(rir !== null && /\bdone\b/.test(t) && !/^(ok |okay |im |all )*done\b/.test(t)))) return { type: 'done', ...more };
  if (reps > MOST_REPS && !/\breps?\b/.test(t)) return justCount(t) ? { type: 'unclear', n: reps } : null;
  if (reps !== null || rir !== null) return words <= (reps !== null && (rir !== null || justCount(t)) ? 12 : 8) ? { type: 'log', ...more } : null;
  // a number on its own answers "how many left"
  const alone = t.replace(/^(maybe|about|like|probably|just|id say|uh|say|i think)( (maybe|about|like|just))? /, '');
  const said = digits(alone);
  const n = num(/^\d{1,2}$/.test(said) ? said : alone);
  const spare = /^ ?(?:maybe |about |probably |just )*([0-4]) more(?: maybe| i think| probably)?$/.exec(digits(t)); // "how many more did you have?"
  if (spare) return { type: 'number', n: Number(spare[1]) };
  if (n !== null && !['a', 'to', 'too', 'for'].includes(alone)) return { type: 'number', n };
  return ['to', 'too', 'for'].includes(alone) ? { type: 'number', n: NUM[alone] } : null;
}

/** What makes the last words a retelling, or no command: "don't make it 30", "it said make it 30", "should I make it 30". */
const RETOLD = /\b(not|dont|didnt|doesnt|never|no|said|says|saying|say|told|tells|asked|asks|should|could|can|did|do|does|would|will|if|when|why|how|to|had|have|he|she|they|you|it|heard|thought|like)$/;
/**
 * A remark with a command run onto its end, as a slow microphone writes the two down: "the plates look odd make it 30". Only a weight that is
 * asked for in so many words ("make it", "change it to"); a bare "30 pounds" at the end belongs to the remark.
 * */
export function lastWords(text: string): Heard|null {
  const words = normal(String(text ?? '')).split(' ');
  for (let k = Math.min(9, words.length - 1); k >= 3; k -= 1) {
    const cmd = parseHeard(words.slice(-k).join(' '));
    if (cmd?.type !== 'weight' || cmd.bare || cmd.was || cmd.back) continue;
    if (!/^(make|change|set|go|drop|move|bump|switch|use|give|gimme|put|lets|okay|ok)\b/.test(words.at(-k))) continue;
    return RETOLD.test(words.slice(0, -k).join(' ')) ? null : cmd;
  }
  return null;
}

/** Lifts as people call them, longest first, for "bench 30, rows 25" (program.ts ASKED). */
const CALLED = [
  ['incline-press', 'incline(?: dumbbell)?(?: bench)?(?: press(?:es)?)?'], ['close-press', 'close grip(?: dumbbell)?(?: bench)?(?: press(?:es)?)?'],
  ['seated-ohp', '(?:shoulder|overhead|military) press(?:es)?'], ['hammer-curl', 'hammer curls?'], ['curl', '(?:dumbbell |biceps? )?curls?'],
  ['rdl', '(?:dumbbell )?(?:rdls?|r d ls?|romanian deadlifts?|deadlifts?)'], ['split-squat', '(?:split squats?|lunges?)'],
  ['row', '(?:one arm |dumbbell )*rows?'], ['db-bench', '(?:flat |dumbbell |straight up )*(?:bench(?: press(?:es)?)?|chest press(?:es)?|dumbbell press(?:es)?)'],
];
const USUAL = new RegExp(`\\b(?:${CALLED.map(([, r]) => `(${r})`).join('|')}|(\\d{1,3})( 5)?s?)\\b`, 'g');
const USUALLY = new RegExp(`^(?:(?:so|um|uh|oh|well|yeah|like|just|about|around|roughly|maybe|probably|usually|normally|i|id|im|its|say|guess|think|can|do|lift|use|press|at|with|the) )*(\\d{1,3})( 5)?s?(?: pounds?| lbs?)?(?: (?:or|to) \\d{1,3}(?: 5)?s?(?: pounds?| lbs?)?)?(?: for (?:a set of )?10(?: reps)?)?(?: or so)?${TAIL}`);
/** Only a number, in any of the ways people answer "what do you usually lift?": "about forty", "I do thirties for ten". Of two, the lower. */
export function usualNumber(text: string): number|null {
  const m = digits(normal(text)).match(USUALLY);
  return m && Number(m[1]) >= 5 ? Number(m[1]) + (m[2] ? 0.5 : 0) : null; // less is somebody counting
}

/**
 * What they usually lift, said in one breath: "bench 30, rows 25", or "30 on bench and 25 on rows".
 * @returns lb by lift, null: no lift with a weight in it
 */
export function usualIn(text: string): Record<string, number>|null {
  const t = digits(normal(text)).replace(/\b\d+ (?:reps?|sets?)\b/g, '');
  const found = [...t.matchAll(USUAL)].map((m) => { const k = CALLED.findIndex((_, n) => m[n + 1]); return k < 0 ? { n: Number(m[CALLED.length + 1]) + (m[CALLED.length + 2] ? 0.5 : 0) } : { ex: CALLED[k][0] }; });
  const after = found[0]?.ex !== undefined; // "bench 30", not "30 on bench"
  const out: Loose = {};
  found.forEach((f, k) => {
    const other = found[after ? k + 1 : k - 1];
    if (f.ex && other?.n >= 3) out[f.ex] = other.n;
  });
  return Object.keys(out).length ? out : null;
}
/** Only a lift, its pounds left out: "bench press". */
export function liftOnly(text: string): string|null {
  const t = normal(text).replace(/^((the|my|a|uh|um|so|for|on|like|maybe|i|do|usually) )+/, '').replace(/ (please|i guess|i think|mostly)$/, '');
  return CALLED.find(([, r]) => new RegExp(`^(?:${r})$`).test(t))?.[0] ?? null;
}
/** The question wasn't clear to them. */
export const askedBack = (text) => /^(what|huh|sorry|pardon|(sorry )?what (do you mean|was that|is that|did you say|was the question|is the question|are you asking)( by that)?|(i )?(dont|didnt|do not) (understand|get (it|that)|follow)|like what|for what|of what|usually lift( what| for what)?)$/.test(normal(text));

/** Nobody has more than this left after a set (our own number). */
const MOST_MORE = 12;
const MANY = /^(a lot|lots|lots more|plenty|tons|a ton|way more|a bunch|many|quite a few|a lot more|plenty more)( more)?( left)?$/;
const FILL = '(?:maybe|about|probably|at least|like|around|uh|um|well|yeah|oh|easily|another|i think|id say|i guess|i could have done|i couldve done|could have done|couldve done|i had|had|i could do|say)';
const HOW_MUCH = new RegExp(`^(?:${FILL} )*(\\d{1,2})(?: (?:to|or|maybe|through) (\\d{1,2}))?((?: (?:more|left|reps?|easy|easily|at least|in the tank|probably|maybe|i think|or so|for sure))*)$`);
/**
 * How many more they could have done, answered to that question: of "one or two" the lower, "five to ten more" is in between. named: "more" or "left" is in it; range: two numbers.
 * */
export function moreLeft(text: string): {n: number, named: boolean, range: boolean}|null {
  const t = zeros(digits(normal(String(text ?? '').replace(/(\d)\s*[-–]\s*(\d)/g, '$1 to $2'))));
  if (MANY.test(t)) return { n: 6, named: true, range: false };
  const m = t.match(HOW_MUCH);
  if (!m || (/\breps?\b/.test(m[3]) && !/\b(more|left|tank)\b/.test(m[3]))) return null; // "eight reps" is how many they did
  const [a, b] = [Number(m[1]), m[2] ? Number(m[2]) : null];
  if (a > MOST_MORE) return null; // "fifteen" may be a weight: asked
  return { n: b === null ? a : a > 4 && b > a ? Math.floor((a + b) / 2) : Math.min(a, b), named: /\b(more|left|tank)\b/.test(m[3]) || /\b(another|could|couldve)\b/.test(t), range: b !== null };
}

/** In a remark: "that was quick, I could have done at least six more". */
const LATE = new RegExp(`(?:(?:^|\\bi )(?:(?:probably|maybe|definitely|easily) )?(?:could have|couldve)|\\bi had|\\bid) (?:(?:done|gotten|got|gone|had|managed|did) )?(?:${FILL} )*(\\d{1,2})( more| left)?(?: (?:reps?|in me|in the tank|easy|easily|i think|probably|at least|for sure))*$`);
/** Before it: somebody else, another day, another weight, a question, or a count of its own. */
const NOT_LATE = /\b(if|he|she|they|you (?:could|had)|last|yesterday|thinks|do you|did you|wonder|wish|whether|when|with|in|on|says?|said|told|used to|\d+)\b/;
/** Right before it: "I don't think I could have". */
const DOUBTED = /\b(not|no|dont|didnt|doubt|never)(?: \w+){0,2} $/;
/** How many more they had in them, told at the end of a remark. @param did the reps of that set: a number with no "more" is that only where it is far under it: half, our own number */
export function moreInRemark(text: string, did: number): number|null {
  const t = zeros(digits(normal(String(text ?? '').replace(/\+/g, ' plus ')))).replace(/\b(\d) plus (\d)\b/, (_, a, b) => String(Number(a) + Number(b)));
  const found = t.match(LATE), head = t.slice(0, found?.index ?? 0), m = found && !NOT_LATE.test(head) && !DOUBTED.test(head) ? found : null, n = Number(m?.[1]);
  const more = Boolean(m && (m[2] || /\banother\b/.test(m[0]) || /\bin (me|the tank)$/.test(t)));
  return m && n <= MOST_MORE && (more || (n <= did / 2 && /\bcould/.test(m[0]))) ? n : null;
}

const zeros = (t) => t.replace(/\b(zero|none|nothing)\b/g, '0');
const SOME = '(\\d{1,2})(?: (?:or|to|maybe) (\\d{1,2}))?(?: (?:more|left|reps?|in the tank|in me))*';
const LAST = '(?: (?:left|more|in the tank|i think|i guess|probably|maybe|or so))*';
const ON_IT = `(?:on|for|with) (?:the |my )?${LIFTS.replace(/^\(\?:[^)]*\)\?/, '')}`;
const TWO_OF_THEM = new RegExp(`^(?:${FILL} )*${SOME}(?:,? (?:and then|and|then))(?: ${FILL})* ${SOME}${LAST}$`);
const ON_BOTH = [new RegExp(`^(?:${FILL} )*${SOME} (?:(?:on|for|with|of) )?(?:each(?: one| of them)?|both(?: of them| lifts)?|apiece)${LAST}$`), new RegExp(`^(?:on |for )?both(?: of them)? ${SOME}${LAST}$`)];
const EACH_NAMED = new RegExp(`^(?:${FILL} )*${SOME} ${ON_IT}(?: (?:and then|and|then)(?: ${FILL})* ${SOME} ${ON_IT})?${LAST}$`);
/**
 * How many were left on both lifts of a pair, in one line. two: in the order they were asked; both: the same on each; named: with the lift, in a word. Of "one or two" the lower.
 * */
export function eachLeft(text: string): {two?: number[], both?: number, named?: {n: number, lift: string}[]}|null {
  const t = zeros(digits(normal(String(text ?? '')))), low = (a, b) => Math.min(Number(a), Number(b ?? a)), ok = (...ns) => ns.every((n) => n <= MOST_MORE);
  const one = liftWord;
  const says = (s) => /\b(left|more|in the tank)\b/.test(s), many = (s, n) => (n > 4 || /\breps?\b/.test(s)) && !says(s); // "eight and seven" is how many they did
  const both = ON_BOTH.map((r) => t.match(r)).find(Boolean);
  if (both) return ok(low(both[1], both[2])) && !many(t, low(both[1], both[2])) ? { both: low(both[1], both[2]) } : null;
  const on = t.match(EACH_NAMED);
  if (on) {
    const named = [{ n: low(on[1], on[2]), lift: one(on[3]) }, ...(on[4] ? [{ n: low(on[4], on[5]), lift: one(on[6]) }] : [])];
    return named.every(({ n }) => n <= 4) || says(t) ? { named } : null; // "20 on the press" is a weight
  }
  const two = t.match(TWO_OF_THEM);
  const [first, then] = t.split(/ (?:and then|and|then) /);
  if (two && (many(first, low(two[1], two[2])) || many(then, low(two[3], two[4])))) return null; // "eight reps and one left" is one set told whole
  return two && ok(low(two[1], two[2]), low(two[3], two[4])) ? { two: [low(two[1], two[2]), low(two[3], two[4])] } : null;
}

/** "I don't know": the light starts stand. "Not sure, start light" is what the button says. */
export const startsLight = (text) => /^((im )?not sure )?((just )?start( me)?( off)? light|light|(i )?(dont|do not) know( yet)?|no idea|not sure|im not sure|im new( to (this|it))?)$/.test(normal(text));
/** Their usual weights are all in: "that's all", and the button's own "that's all, start". */
/** "Stay at 30", "30 from now on": that weight for good, and not for today (progression.ts heldToday). */
export const fromNowOn = (text: string) => /\b(stay|staying|stick|sticking|(keep|leave) (it|me|that|this)( there)?|from now on)\b/.test(normal(text)) && !/\b(today|tonight|this time|for now|for (this|that|the (next|last|rest)))\b/.test(normal(text));
/** The same with no number, as an answer: "no, stay there", "keep it at that". */
export const stayThere = (text: string) => /^((no|nah|nope|actually|just|please|okay|ok|lets|id like to|i want to|ill) )*((stay|stick|keep|keep it|leave it|keep me)( (at|with))? (there|that|it|here|this weight|that weight)|(stay|keep|leave) (it|that)|from now on)( (from now on|for good|next time( too)?))?$/.test(normal(text));
export const thatsAll = (text) => /^((ok|okay|no|nope|yeah|yep|and) )*(thats (all|it|everything|the lot)( of (it|them))?|nothing else|no more|just that|start)( (lets )?start| for now| thanks)?$/.test(normal(text));
/** Not their day: said before the first set. */
export const isOffDay = (text) => /^(lets |ill |i want to |can we )?(go|take it|keep it) (easy|light|lighter)( today| on me)?$|^(im |i am |i feel |feeling |im feeling |a bit |a little |pretty |really |so |kind of |not )*(tired|off|sore|beat|wiped( out)?|rough|great|worn out|exhausted)( today| tonight)?$/.test(normal(text)) && !/^(im |i am |i feel |feeling |im feeling |pretty |really |so )*great/.test(normal(text));

