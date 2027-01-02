/**
 * A lift's steps as the walk-through's controls (Eric, Dec 26: "the ability to see and target the individual steps ... or what to avoid"): tap a step, or name it, and the
 * film goes there, plays it, and carries on from there. After the steps stands the one mistake to avoid. The rest's clock knows nothing of it.
 *
 *   partsOf(ex, shown) -> { steps: the three steps on the list, avoid: the mistake, in a few words }
 *   partFilm(ex, n, o) -> a film like any other (film.ts), and parts: true, part(t): which line of the list is up, -1 none. n: 0..2 a step, 3 the mistake
 *     o.now, o.t: the film that is on and how far it is, so nothing jumps; o.room: seconds of rest left, or none: no clock
 *
 * How it is shown, the first that can: the 3D lifter's slow rounds (rounds-film.ts), his lesson for that one step (lesson3d.ts), the lift's own film. The
 * mistake is his picture from the how-to page where he has none to act out, and the words alone where there is no picture.
 */
import { roundsNow, lessonOf } from './in3d.ts';
import { HOW } from '../lifter3d/how/index.ts';
import { filmRounds, jumped } from './rounds-film.ts';
import { filmOf } from './film.ts';
import { taughtIn, threeOf } from './teach.ts';
import { moveFor } from './technique.ts';
import { repPhase, title } from './card.ts';
import { repSec } from './count.ts';

/** The place of the mistake on the list, after the steps. */
export const AVOID_AT = 3;
/** Don't cards whose name is too long to stand on one line, said shorter. */
const SHORT = {
  'reverse-lunge': 'Front heel lifting', 'ez-row': 'Torso swinging up', 'cs-row': 'Chest leaving the pad', 'reverse-crunch': 'Legs swinging', 'goblet-squat': 'Chest dropping', 'face-pull': 'Elbows dropping', 'glute-bridge': 'Pushing with your toes',
  curl: 'Swinging your back', 'hammer-curl': 'Elbows drifting', 'band-curl': 'Elbows drifting', 'incline-curl': 'Elbows swinging', 'floor-press': 'Elbows bouncing', 'incline-press': 'Elbows flaring out', 'leg-curl': 'Hips lifting', 'preacher-curl': 'Elbows lifting', 'push-up': 'Hips sagging', 'rear-delt-fly': 'Chest lifting', row: 'Chest swinging up', 'sl-rdl': 'Rounding your back', 'seated-ohp': 'Back arching',
  triceps: 'Elbows flaring out', 'calf-raise-bw': 'Knees bending', 'calf-raise': 'Knee bending', kickback: 'Upper arm dropping',
};
/** A card says what happens ("Heels come up"); after "Avoid" it is what not to do. */
const DOING = [['comes?', 'coming'], ['drifts?', 'drifting'], ['lifts?', 'lifting'], ['flares?', 'flaring'], ['bends?', 'bending'], ['swings?', 'swinging'], ['drops?', 'dropping'], ['rounds', 'rounding'], ['arches', 'arching'], ['bounces?', 'bouncing'], ['sags?', 'sagging'], ['shrugs?', 'shrugging'], ['folds?', 'folding']];
const doing = (say) => DOING.reduce((t, [was, is]) => t.replace(new RegExp(`(?<=(?<! to) )${was}(?= |,|$)`), is), say);
/** What the 3D lesson calls its mistake (../lifter3d/tour.ts), whole. */
const IN_3D = { 'too wide': 'Elbows too wide', 'caving in': 'Knees caving in', 'chest drops': 'Chest dropping', 'folding over': 'Folding over', 'hips lift': 'Hips lifting', 'knee bends': 'Knee bending', twisted: 'Chest twisting open', 'elbows swing': 'Elbows swinging', 'flaring out': 'Elbows flaring out', 'too high': 'Lifting too high', 'chest lifts': 'Chest lifting', 'elbows bend': 'Elbows bending', 'back arches': 'Low back arching', 'heel lifts': 'Front heel lifting', 'hips stay down': 'Hips staying down', 'back rounds': 'Rounding your back' };

const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };

/** @param ask who knows the 3D lifter's (a test's own) */
export function partsOf(ex: string, { rounds = roundsNow, lesson = lessonOf }: {rounds?: Function, lesson?: Function} = {}) {
  const r = rounds(ex, {}), l = r ? null : lesson(ex, {});
  const move = moveFor(ex), name = move && title(move, 'mistake');
  return { steps: threeOf(ex, r?.steps ?? l?.steps), avoid: HOW[ex]?.pair?.says ?? r?.avoid ?? (l?.wrong && IN_3D[l.wrong]) ?? SHORT[ex] ?? doing(name ?? '') };
}

/** The mistake as the how-to page says it, beside his picture of it. */
export const avoids = (ex) => partsOf(ex, { rounds: () => null, lesson: () => null }).avoid;

/** Seconds of the right way that are left before the mistake begins, and how much faster he gets there. */
const RIGHT = 0.8, HASTE = 1.6;
/**
 * The lesson of a mistake as he asked for it: the mistake soon. He gets there faster and stands right only a moment, enough to see what goes wrong; from there on it is as it was.
 * @param tour lifter3d/tour.ts, the one stop
 */
export function soon(tour: {sec: number, at: (t: number) => Loose}) {
  const first = (is) => { let t = 0; while (t < tour.sec && !is(tour.at(t))) t += 0.05; return t; };
  const moves = Math.max(0, first((m) => m.k > 0.001) - 0.1), there = first((m) => m.show > 0.99), wrong = first((m) => m.drift > 0); if (wrong >= tour.sec || wrong - there <= RIGHT) return tour;
  const way = (there - moves) / HASTE, cut = moves + (there - moves - way) + (wrong - there - RIGHT), was = (t) => (t < way ? moves + t * HASTE : t < way + RIGHT ? there + Math.min(1, (t - way) / RIGHT) * 0.01 : t + cut);
  return { ...tour, sec: tour.sec - cut, at: (t) => tour.at(was(t)) };
}

/** From where he is in the rep to where the film begins, without a jump. */
function fromHere(film, k0, n, ex) {
  const lead = k0 > 0.02 ? 0.3 + 1.1 * k0 : 0, move = moveFor(ex), { sec, step } = film, s = (t) => t - lead;
  const at = (t) => (t < lead ? k0 * (1 - ease(t / lead)) : film.at(s(t)));
  const shown = film.says ? () => n : (t) => film.part?.(t) ?? step(t); let first = 0; while (first < sec && shown(first) !== n) first += 0.1;
  const list = (t) => (t < first && first < sec ? n : shown(t)); // it is lit from the tap on, also while he gets there
  return {
    ex, sec: sec + lead, rep: repSec(ex), parts: true, at,
    part: (t) => (t >= sec + lead ? -1 : t < lead ? n : list(s(t))),
    step: () => -1,
    without: (t) => fromHere(film.without(Math.max(0, s(t))), k0, n, ex),
    ...(film.solid && { solid: (t) => (t < lead ? { k: at(t), back: true } : film.solid(s(t))) }),
    ...(film.card && { asks: film.asks, card: (t) => (t < lead ? null : film.card(s(t))) }),
  };
}

/**
 * The mistake where the 3D lifter has none to show: his picture of it from the how-to page for as long as it takes to look, and then on with the reps. A lift that has
 * no such picture either has the words alone, and he stands at the start meanwhile. asks: what a screen where nothing moves shows for it.
 */
function wrongFilm(ex) {
  const move = moveFor(ex), [until, sec] = [4.8, 5.6];
  return { sec, asks: 'mistake', at: (t) => (t >= sec ? repPhase(move.tempo, t - sec, move.starts) : 0), step: () => AVOID_AT, without: () => filmOf(ex), card: (t) => (t < until ? 'mistake' : null), solid: (t) => (t >= sec ? { sec: t - sec } : { k: 0, back: false }) };
}

/** A film of one part: his slow rounds (rounds: true), or one of the others. card and asks: where a picture of the mistake stands in his place, and which. */
interface PartFilm extends Partial<Omit<ReturnType<typeof jumped>, 'without' | 'solid'>> { without: (t: number) => object; solid?: (t: number) => { k?: number; back?: boolean; sec?: number; round?: object; look?: { drift?: number } }; card?: (t: number) => string|null; asks?: string }

export function partFilm(ex, n, { now = null, t = 0, room = Infinity, ask = {} }: { now?: any; t?: number; room?: any; ask?: any } = {}): PartFilm {
  const { rounds = roundsNow, lesson = lessonOf } = ask;
  const r = filmRounds(ex, {}, rounds);
  if (r) return jumped(ex, r, n, { now: now?.rounds ? now : null, t, room });
  const { steps, avoid } = partsOf(ex, ask), k0 = now ? now.at(t) : 0;
  const l = lesson(ex, {}), one = l && (n === AVOID_AT ? l.wrongStep : l.steps.indexOf(steps[n]));
  if (l && one >= 0) { const tour = n === AVOID_AT ? soon(lesson(ex, { stop: one })) : lesson(ex, { stop: one }), move = moveFor(ex); return fromHere({ ...tour, part: () => n, at: (s) => (s >= tour.sec ? repPhase(move.tempo, s - tour.sec, move.starts) : tour.at(s).k), solid: (s) => { if (s >= tour.sec) return { sec: s - tour.sec }; const m = tour.at(s); return { k: m.k, back: m.back, look: m }; } }, k0, n, ex); }
  if (n === AVOID_AT) return fromHere(wrongFilm(ex), k0, n, ex);
  const taught = taughtIn(ex), k = taught.findIndex((s) => s.say === steps[n]), place = (film) => { const f = film; return { ...f, part: (s) => { const i = f.step(s); return i < 0 ? -1 : steps.indexOf(taught[i].say); } }; };
  const film = filmOf(ex, { teach: 'all', begin: k, stand: 0.3 });
  if (film.sec > 0.31 && film.shows(k)) return fromHere(place(film), k0, n, ex);
  return fromHere({ ...place(filmOf(ex, { lead: true, teach: 'all', begin: k })), part: () => n }, 0, n, ex); // how to get into it is seen on the way in
}
