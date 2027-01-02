/**
 * What a screen teaches at this moment: which lines stand there, which of them is lit, and whether the mistake is shown beside the right way.
 * Worked out from what is going on, before anything is drawn; main.ts drawLesson() puts it on the page. Pure: the same moment gives the same answer, so a
 * change to what is taught is tried here, without a page (test/strength/lesson-now.test.ts).
 *
 *   lessonNow(moment) -> Lesson
 */
import { AVOID_AT } from './part-film.ts';
import { farStep, stepLit, stepsNow, stepsOf } from './teach.ts';

/** Where the slow rounds are (../lifter3d/rounds.ts). to: the line the camera is on its way to. done: how much of the line has been shown. */
export type Spot = { step: number, to?: number, done?: number };
/** The figure's film, as much of it as the words go by (film.ts, rounds-film.ts, part-film.ts, lesson/live.ts). */
export type Film = {
  sec: number, step: (t: number) => number,
  /** Words of its own, in place of the lift's. */
  steps?: string[],
  /** It goes round him, one line after the other: where it is. */
  rounds?: boolean, moment?: (t: number) => Spot,
  /** They asked for one line of the list, and it goes on from there. */
  parts?: boolean, own?: boolean,
  /** In the slow rounds, how long they take; in the walk they asked for, the line it is at. */
  part?: number | ((t: number) => number),
  /** The one line this rest is about, by its place among the three. */
  one?: number|null,
  /** The lift just done is still on the screen. */
  over?: (t: number) => boolean,
};
type Line = { text: string, tone: string };
export type LessonMoment = {
  phase: string,
  /** The set or rest that is on, and the lift that the words are about: the one coming, in a rest. */
  step: { ex: string, reps: number }, ex: string|null,
  film: Film|null, t: number,
  /** They asked how it is done. */
  look: boolean,
  /** The first lift waits for them. */
  setUp: boolean,
  /** A lift is coming that isn't the one just done. */
  before: boolean,
  /** A phone's one layout. */
  single: boolean,
  /** The lift has a lesson of ours (lesson/live.ts), and the line that it is at. */
  has: boolean, line: () => Line|null,
  /** The three to read, and what to avoid. */
  lines: () => { steps: string[], avoid: string },
  /** A little more about a line of it, by its place. */
  under: (n: number) => string,
  teach: () => { level: 1|2|3, hidden: boolean },
  /** The line that was lit last in this film. */
  held: number,
  /** Reps of the last working set. */
  lastReps: number,
};
export type Lesson = ReturnType<typeof lessonNow>;

/** The lines as they belong to what the figure shows. The camera's own name what its pictures show. */
function stepsHere({ film, ex, has, look, before, teach }: LessonMoment, on: boolean, one: Line|null): string[] {
  if (film?.steps) return film.steps;
  if (on && has) return one ? [one.text] : []; // a lesson is one line at a time, then the three steps to read
  if (!ex) return [];
  if (look) return stepsOf(ex);
  return before ? stepsNow(ex, teach()) : [];
}

/** Which line the figure has come to; -1: none. The camera's lesson has its own, the flat film the lift's. */
const stepAt = (film: Film, t: number, ex: string) => (film.steps ? film.step(t) : stepLit(ex, film.step(t)));

/** What stands left of who shows it, all rest long: the three to read at once, or big and alone the one that the coming set reminds them of. */
function listHere(m: LessonMoment, steps: string[], one: Line|null, over: boolean) {
  const { film, look, phase, before, single, setUp } = m;
  const beside = (phase === 'rest' && Boolean(before || film?.steps?.length)) || (single && setUp && Boolean(film?.rounds)) || Boolean(film?.parts); // the rest of a lift still being learnt, first set or not
  const place = Number.isInteger(film?.one) && !look ? film!.one! : null;
  if (!beside || one || over || !(steps.length || film?.parts)) return { beside, list: [], alone: false, avoid: '', part: place === null ? 0 : partOf(place) }; // a lesson's own line comes first
  if (place !== null) return { beside, list: [steps[place]], alone: true, avoid: '', part: partOf(place) };
  const { steps: list, avoid } = m.lines();
  return { beside, list, alone: false, avoid: list.length ? avoid : '', part: 0 };
}
/** What to avoid is not one of the three parts. */
const partOf = (place: number) => (place < AVOID_AT ? place : null);

/** Which line of the list is lit, or of the steps where there is no list. */
function upHere({ film, t, look }: LessonMoment, slow: Spot|null, list: string[], steps: string[], lit: number): number {
  if (film?.parts && !look) return slow ? slow.to ?? slow.step : (film.part as (t: number) => number)(t);
  return list.length && lit >= 0 ? list.indexOf(steps[lit]) : lit;
}

/** The mistake, right beside wrong, in his place: before another lift, after a set that fell short, or when they ask. */
function wrongHere({ phase, step, ex, film, look, before, setUp, lastReps }: LessonMoment): boolean {
  const short = phase === 'rest' && step.ex === ex && lastReps < step.reps;
  return !look && Boolean(before || setUp || short || film?.own);
}

export function lessonNow(m: LessonMoment) {
  const { film, t, ex, look } = m;
  const on = Boolean(film && t < film.sec), ours = on && m.has;
  const over = Boolean(film?.over?.(t)); // the lift just done is still on the screen: say that it is done, then what is next
  const one = ours && !film!.steps && !film!.parts ? m.line() : null;
  const steps = stepsHere(m, on, one), { beside, list, alone, avoid, part } = listHere(m, steps, one, over);
  const at = film && (film.steps || !ours) ? stepAt(film, t, ex!) : -1; // the guideline the figure has come to; a lesson has a line of its own
  const slow = film?.rounds && !look ? film.moment!(t) : null;
  const patient = Boolean(m.setUp && film && !film.rounds && !look && !one); // nothing hurries them here: no line leaves before the next is there, and how far to go, which nobody says aloud, stays
  let lit = one ? 0 : on ? stepAt(film!, t, ex!) : -1; // a lesson's line is up from its first word
  if (patient && lit < 0) lit = on ? m.held : farStep(ex, steps);
  const up = upHere(m, slow, list, steps, lit);
  return {
    /** The figure is still teaching. */
    on, over, one, steps, at, list, beside, alone, avoid, part, slow, up,
    /** The line to keep lit till the next one is there; null: nothing to keep. */
    keeps: patient && on ? lit : null,
    /** The walk they asked for says a little more under the line that is on. */
    under: film?.parts && list.length && up >= 0 ? m.under(up) : '',
    wrong: on && list.length > 0 && up === AVOID_AT && wrongHere(m),
    /** The slow rounds have not begun: he does the lift meanwhile. */
    idle: Boolean(slow && m.phase === 'rest' && t < 0 && !film!.own),
  };
}
