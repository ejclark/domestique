/**
 * Practice the position (strength.html#position-split-squat): getting into a lift, holding its two ends and getting out again, on its own, before any reps. The
 * lifter makes one move and holds it; "next", said or pressed, goes on. A lift with one foot in front has four rounds: empty hands, then the dumbbells, and the same with the other foot; the hip thrust has one, with empty hands.
 * Nothing is counted, timed or saved, and the app says nothing aloud. This file is the lesson without a page: the steps, their words and what a word does.
 * The moves are ../lifter3d/way-in/lesson.ts, the page is position-ui.ts.
 */

const LEFT = { front: 'left', back: 'right' }, RIGHT = { front: 'right', back: 'left' };
/** @typedef {{front: string, back: string, bells: boolean}} Round front: the foot in front */
export type Round = {front: string, back: string, bells: boolean};
/** Empty hands first: kneeling with nothing to hold is the safest way in, and it is how they find how long their step is. */
const FEET = [{ ...LEFT, bells: false }, { ...LEFT, bells: true }, { ...RIGHT, bells: false }, { ...RIGHT, bells: true }];

const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** The hip thrust's steps, the same with a dumbbell or a bar: the position is learned with neither. */
const THRUST = {
  name: 'Hip thrust', rounds: [{ bells: false }], rep: 'lift',
  steps: () => [
    { part: 'sit', name: 'Sit', say: 'Sit on the long edge', more: 'Bench flat against a wall. Hands on the pad beside you.' },
    { part: 'slide', name: 'Slide down', say: 'Walk your feet out, slide down', more: 'Until the edge is just under your shoulder blades.' },
    { part: 'lift', name: 'Hips up', say: 'Hips up, and freeze', more: 'Knees, hips and shoulders in one line. Chin tucked, shins upright.' },
    { part: 'lower', name: 'Hips down', say: 'Let your hips down', more: 'Your back turns on the edge. It never slides.' },
    { part: 'out', name: 'Get up', say: 'Back up onto the bench', more: 'Walk your feet in, push up and sit. Then stand.' },
  ],
};

/** Each lift: its rounds, the part that is the rep (`rep`), and its steps in order. part: what the lifter does (partsOf()); name: on its button; say: read from the floor, two meters away; more: once they are there; live: said only where he moves, not beside a still. */
export const LESSONS = {
  'split-squat': {
    name: 'Split squat', rounds: FEET, rep: 'freeze', first: 'left', // whose foot the 3D lifter has in front, drawn as he is
    steps: (r) => [
      { part: 'kneel', name: 'Kneel', say: r.bells ? 'Kneel between the dumbbells' : 'Kneel, hands empty', more: `${cap(r.front)} foot flat in front, ${r.back} knee under your hip. That's your step.` },
      ...(r.bells ? [{ part: 'take', name: 'Take', say: 'Take both dumbbells', more: 'Sit back, back flat, arms long. Too heavy? Pick them up standing.' }] : []),
      { part: 'stand', name: 'Stand', say: 'Stand up, both feet stay put', more: 'Push through your front heel. Your back heel stays up.' },
      { part: 'freeze', name: 'Freeze', say: 'Down, and freeze', more: 'Back knee just off the floor, chest tall.', live: 'Stay, and see it from two sides.' },
      r.bells ? { part: 'put', name: 'Knee down', say: 'Knee down, dumbbells down', more: 'Knee first. Then set them on the floor beside it.' }
        : { part: 'knee', name: 'Knee down', say: 'Let your knee down', more: 'Straight down, the same spot as before.' },
      { part: 'out', name: 'Step out', say: 'Stand, feet together', more: 'Push up and bring your back foot forward.' },
    ],
  },
  'db-hip-thrust': THRUST,
};
export const teaches = (lift) => Object.hasOwn(LESSONS, lift ?? '');

/**
 * The two parts that can be started on their own: getting in, and the rep, which begins in the position with the weights already in hand. Whoever has seen the
 * way in once wants only the second.
 */
const repIn = (at) => stepsOf(at).findIndex((s) => s.part === LESSONS[at.lift].rep);
export const partOf = (at) => (at.step < repIn(at) ? 'in' : 'rep');

/** Where they are. */
export const begin = (lift: string): {lift: string, round: number, step: number} => ({ lift, round: 0, step: 0 });
export const roundOf = (at) => LESSONS[at.lift].rounds[at.round];
export const stepsOf = (at) => LESSONS[at.lift].steps(roundOf(at));
/** After a word or a button: { ...where they are now, play: the move starts over }, or null: they are done. @param what in, rep: the start of that part, the same foot in front; a number: that step of this round */
export function after(at, what: 'next'|'again'|'back'|'done'|'in'|'rep'|number) {
  const n = stepsOf(at).length, { rounds } = LESSONS[at.lift], first = rounds.findIndex((r) => r.front === rounds[at.round].front), to = (round, step) => ({ lift: at.lift, round, step, play: true });
  if (what === 'done') return null;
  if (what === 'again') return to(at.round, at.step);
  if (what === 'in') return to(first, 0);
  if (what === 'rep') { const round = rounds.findLastIndex((r) => r.front === rounds[first].front); return to(round, repIn({ ...at, round })); }
  if (typeof what === 'number') return to(at.round, Math.min(Math.max(what, 0), n - 1));
  if (what === 'back') return at.step ? to(at.round, at.step - 1) : at.round ? to(at.round - 1, stepsOf({ ...at, round: at.round - 1 }).length - 1) : to(0, 0);
  if (at.step < n - 1) return to(at.round, at.step + 1);
  return at.round < rounds.length - 1 ? to(at.round + 1, 0) : null;
}
/** What Next leads to, on its button. */
export function nextWords(at) {
  const next = after(at, 'next');
  if (!next) return 'Done';
  if (next.round === at.round) return 'Next';
  const r = roundOf(next);
  return r.bells ? 'Add dumbbells' : 'Switch feet';
}
/** The round, in one line. */
export const roundWords = (at) => { const { front, bells } = roundOf(at), hands = bells ? 'with dumbbells' : 'empty hands'; return front ? `${cap(front)} foot in front, ${hands}` : cap(hands); };
/** Is the lifter the other way round? */
/** Does one step grow out of the other, so that it is one unbroken move? Else the picture melts into the next one: he never jumps. @param whole the first one was played to its end */
export const flows = (from, to, whole: boolean) => { const next = after(from, 'next'); return Boolean(whole && next && next.round === to.round && next.step === to.step && mirrored(from) === mirrored(to)); };
export const mirrored = (at) => roundOf(at).front !== LESSONS[at.lift].first;

/** Words before and after the one that counts. */
const POLITE = /^(?:(?:ok|okay|alright|all right|right|and|um|uh|now|claude|coach) )+|(?: (?:please|now|then|one|step))+$/g;
const WORDS = {
  next: ['next', 'go on', 'keep going', 'continue', 'ready', "i'm ready", 'got it', 'move on'],
  again: ['again', 'one more time', 'once more', 'show me again', 'repeat', 'do it again', 'repeat that'],
  back: ['back', 'go back', 'previous'],
  rep: ['the rep', 'just the rep', 'show me the rep', 'skip to the rep', 'skip ahead'],
  in: ['from the start', 'from the beginning', 'start over', 'getting in'],
  done: ['done', "i'm done", 'stop', 'close', "that's it", 'finished'],
};
const BY = new Map(Object.entries(WORDS).flatMap(([k, list]) => list.map((w) => [w, k])));
/** What a line asks for, or null. The whole line has to be it: a television or a phone call says "next" inside a sentence all the time. */
export function asksFor(text: string) {
  const line = String(text).toLowerCase().replace(/[’]/g, "'").replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
  return BY.get(line) ?? BY.get(line.replace(POLITE, '').trim()) ?? null;
}
