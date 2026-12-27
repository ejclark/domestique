/**
 * Practice the position (strength.html#position-split-squat): getting into a lift, holding its two ends and getting out again, on its own, before any reps. The
 * lifter makes one move and holds it; "next", said or pressed, goes on. Four rounds: one foot in front, with empty hands and then with the dumbbells, and the same with the other foot.
 * Nothing is counted, timed or saved, and the app says nothing aloud. This file is the lesson without a page: the steps, their words and what a word does.
 * The moves are ../lifter3d/way-in/lesson.js, the page is position-ui.js.
 */

const LEFT = { front: 'left', back: 'right' }, RIGHT = { front: 'right', back: 'left' };
/** @typedef {{front: string, back: string, bells: boolean}} Round front: the foot in front */
/** Empty hands first: kneeling with nothing to hold is the safest way in, and it is how they find how long their step is. */
export const ROUNDS = [{ ...LEFT, bells: false }, { ...LEFT, bells: true }, { ...RIGHT, bells: false }, { ...RIGHT, bells: true }];

const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** Each lift: its steps in order. part: what the lifter does (PARTS); name: on its button; say: read from the floor, two meters away; more: once they are there. */
export const LESSONS = {
  'split-squat': {
    name: 'Split squat', first: 'left', // whose foot the 3D lifter has in front, drawn as he is
    steps: (r) => [
      { part: 'kneel', name: 'Kneel', say: r.bells ? 'Kneel between the dumbbells' : 'Kneel, hands empty', more: `${cap(r.front)} foot flat in front, ${r.back} knee right under your hip. That's your step.` },
      ...(r.bells ? [{ part: 'take', name: 'Take', say: 'Take both dumbbells', more: 'Sit back a little, back flat, arms long. Too heavy from here? Pick them up standing.' }] : []),
      { part: 'stand', name: 'Stand', say: 'Stand up, both feet stay put', more: 'Push through your front heel. Your back heel stays up.' },
      { part: 'freeze', name: 'Freeze', say: 'Down, and freeze', more: 'Back knee just off the floor, chest tall. Stay as long as you like.' },
      r.bells ? { part: 'put', name: 'Knee down', say: 'Knee down, dumbbells down', more: 'Knee first. Then set them on the floor beside it.' }
        : { part: 'knee', name: 'Knee down', say: 'Let your knee down', more: 'Straight down, the same spot as before.' },
      { part: 'out', name: 'Step out', say: 'Stand, feet together', more: 'Push up and bring your back foot forward.' },
    ],
  },
};
export const teaches = (lift) => Object.hasOwn(LESSONS, lift ?? '');

/**
 * The two parts that can be started on their own: getting in, and the rep, which begins with the weights already in hand (freeze starts at the top). Whoever has
 * seen the pickup once wants only the second.
 */
export const REP = 'freeze';
export const partOf = (at) => (at.step < stepsOf(at).findIndex((s) => s.part === REP) ? 'in' : 'rep');

/** Where they are. @param {string} lift @returns {{lift: string, round: number, step: number}} */
export const begin = (lift) => ({ lift, round: 0, step: 0 });
export const stepsOf = (at) => LESSONS[at.lift].steps(ROUNDS[at.round]);
/** After a word or a button: { ...where they are now, play: the move starts over }, or null: they are done. @param {'next'|'again'|'back'|'done'|'in'|'rep'|number} what in, rep: the start of that part, the same foot in front; a number: that step of this round */
export function after(at, what) {
  const n = stepsOf(at).length, to = (round, step) => ({ lift: at.lift, round, step, play: true });
  if (what === 'done') return null;
  if (what === 'again') return to(at.round, at.step);
  if (what === 'in') return to(at.round - (at.round % 2), 0);
  if (what === 'rep') { const round = at.round - (at.round % 2) + 1; return to(round, stepsOf({ ...at, round }).findIndex((s) => s.part === REP)); }
  if (typeof what === 'number') return to(at.round, Math.min(Math.max(what, 0), n - 1));
  if (what === 'back') return at.step ? to(at.round, at.step - 1) : at.round ? to(at.round - 1, stepsOf({ ...at, round: at.round - 1 }).length - 1) : to(0, 0);
  if (at.step < n - 1) return to(at.round, at.step + 1);
  return at.round < ROUNDS.length - 1 ? to(at.round + 1, 0) : null;
}
/** What Next leads to, on its button. */
export function nextWords(at) {
  const next = after(at, 'next');
  if (!next) return 'Done';
  if (next.round === at.round) return 'Next';
  const r = ROUNDS[next.round];
  return r.bells ? 'Next: with dumbbells' : `Next: ${r.front} foot in front`;
}
/** The round, in one line. */
export const roundWords = (at) => { const r = ROUNDS[at.round]; return `${cap(r.front)} foot in front, ${r.bells ? 'with dumbbells' : 'empty hands'}`; };
/** Is the lifter the other way round? */
export const mirrored = (at) => ROUNDS[at.round].front !== LESSONS[at.lift].first;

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
/** What a line asks for, or null. The whole line has to be it: a television or a phone call says "next" inside a sentence all the time. @param {string} text */
export function asksFor(text) {
  const line = String(text).toLowerCase().replace(/[’]/g, "'").replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
  return BY.get(line) ?? BY.get(line.replace(POLITE, '').trim()) ?? null;
}
