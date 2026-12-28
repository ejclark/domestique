/**
 * A lift's steps as the walk-through's controls (Eric, Dec 26: "the ability to see and target the individual steps ... or what to avoid"): tap a step, or name it, and the
 * film goes there, plays it, and carries on from there. After the steps stands the one mistake to avoid. The rest's clock knows nothing of it.
 *
 *   partsOf(ex, shown) -> { steps: the three steps on the list, avoid: the mistake, in a few words }
 *   partFilm(ex, n, o) -> a film like any other (film.js), and parts: true, part(t): which line of the list is up, -1 none. n: 0..2 a step, 3 the mistake
 *     o.now, o.t: the film that is on and how far it is, so nothing jumps; o.room: seconds of rest left, or none: no clock
 *
 * How it is shown, the first that can: the 3D lifter's slow rounds (rounds-film.js), his lesson for that one step (lesson3d.js), the flat figure's own film. The
 * mistake is the lift's own Don't card where the 3D lifter has none to show.
 */
import { roundsNow, lessonOf } from './in3d.js';
import { filmRounds, jumped } from './rounds-film.js';
import { filmOf } from './film.js';
import { lessonFilm, wrongAt, crossed } from './lesson/film.js';
import { LESSONS } from './lesson/lines.js';
import { partIn, stepsOf, taughtIn, threeOf } from './teach.js';
import { teachingFor } from './teaching/index.js';
import { moveFor } from './technique.js';
import { cardSvg, jointsOf, repBox, repPhase, title, toCard } from './card.js';
import { partPoint } from './figure.js';
import { repSec } from './count.js';

/** The place of the mistake on the list, after the steps. */
export const AVOID_AT = 3;
/** Don't cards whose name is too long to stand on one line, said shorter. */
const SHORT = {
  'reverse-lunge': 'Front heel lifting', 'ez-row': 'Torso swinging up', 'cs-row': 'Chest leaving the pad', 'db-bench': 'Arms over your face', 'reverse-crunch': 'Legs swinging', rdl: 'Rounding your back', 'goblet-squat': 'Chest dropping', 'face-pull': 'Elbows dropping', 'glute-bridge': 'Pushing with your toes',
  curl: 'Swinging your back', 'hammer-curl': 'Elbows drifting', 'band-curl': 'Elbows drifting', 'incline-curl': 'Elbows swinging', 'floor-press': 'Elbows bouncing', 'incline-press': 'Elbows flaring out', 'leg-extension': 'Hips lifting', 'leg-curl': 'Hips lifting', 'preacher-curl': 'Elbows lifting', 'push-up': 'Hips sagging', 'rear-delt-fly': 'Chest lifting', row: 'Chest swinging up', 'sl-rdl': 'Rounding your back', 'seated-ohp': 'Back arching',
  triceps: 'Elbows flaring out', 'calf-raise-bw': 'Knees bending', 'calf-raise': 'Knee bending', kickback: 'Upper arm dropping',
};
/** A card says what happens ("Heels come up"); after "Avoid" it is what not to do. */
const DOING = [['comes?', 'coming'], ['drifts?', 'drifting'], ['lifts?', 'lifting'], ['flares?', 'flaring'], ['bends?', 'bending'], ['swings?', 'swinging'], ['drops?', 'dropping'], ['rounds', 'rounding'], ['arches', 'arching'], ['bounces?', 'bouncing'], ['sags?', 'sagging'], ['shrugs?', 'shrugging'], ['folds?', 'folding']];
const doing = (say) => DOING.reduce((t, [was, is]) => t.replace(new RegExp(`(?<=(?<! to) )${was}(?= |,|$)`), is), say);
/** What the 3D lesson calls its mistake (../lifter3d/tour.js), whole. */
const IN_3D = { 'too wide': 'Elbows too wide', 'caving in': 'Knees caving in', 'chest drops': 'Chest dropping', 'folding over': 'Folding over', 'knees bending': 'Knees bending', 'hips lift': 'Hips lifting', 'knee bends': 'Knee bending', twisted: 'Chest twisting open', 'elbows swing': 'Elbows swinging', 'flaring out': 'Elbows flaring out', 'too high': 'Lifting too high', 'chest lifts': 'Chest lifting', shrugging: 'Shrugging', 'back arches': 'Low back arching', 'heel lifts': 'Front heel lifting', 'hips stay down': 'Hips staying down', 'back rounds': 'Rounding your back' };

const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };

/** @param {string} ex @param {{rounds?: Function, lesson?: Function}} [ask] who knows the 3D lifter's (a test's own) */
export function partsOf(ex, { rounds = roundsNow, lesson = lessonOf } = {}) {
  const r = rounds(ex, {}), l = r ? null : lesson(ex, {});
  const move = moveFor(ex), name = move && title(move, 'mistake');
  return { steps: threeOf(ex, r?.steps ?? l?.steps), avoid: r?.avoid ?? (l?.wrong && IN_3D[l.wrong]) ?? SHORT[ex] ?? doing(name ?? '') };
}

/** Seconds of the right way that are left before the mistake begins, and how much faster he gets there. */
const RIGHT = 0.8, HASTE = 1.6;
/**
 * The lesson of a mistake as he asked for it: the mistake soon. He gets there faster and stands right only a moment, enough to see what goes wrong; from there on it is as it was.
 * @param {{sec: number, at: (t: number) => object}} tour lifter3d/tour.js, the one stop
 */
export function soon(tour) {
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
    svg: (t) => (t < lead ? cardSvg(move, at(t), { mode: 'demo', clean: true, sec: t, phase: at, box: repBox(move) }) : film.svg(s(t))),
    ...(film.solid && { solid: (t) => (t < lead ? { k: at(t), back: true } : film.solid(s(t))) }),
    ...(film.flat && { flat: true }),
  };
}

/** The card's own amber mark on the body becomes the cross that every mistake has. */
const WARN = /<circle cx="([\d.-]+)" cy="([\d.-]+)"[^>]*--warn[^>]*\/>/g;
const crossedCard = (move, svg) => {
  const marks = [...svg.matchAll(WARN)].map(([, x, y]) => [Number(x), Number(y)]);
  return (marks.length ? marks : [toCard(move, partPoint(jointsOf(move, 'mistake'), move.mistake.parts[0] ?? 'knee'))]).reduce((all, at) => crossed(all, at, 1), svg.replace(WARN, ''));
};

/** The lift's own Don't card, where the figure can't be bent into it (it is seen from the front): right, the mistake, right. */
function cardFilm(ex) {
  const move = moveFor(ex), [good, bad, sec] = [1.4, 4.4, 5.6], box = repBox(move);
  return { sec, at: (t) => (t >= sec ? repPhase(move.tempo, t - sec, move.starts) : 0), step: () => AVOID_AT, without: () => filmOf(ex), svg: (t) => (t > good && t < bad ? (v) => crossedCard(move, v) : (v) => v)(cardSvg(move, t > good && t < bad ? 'mistake' : t >= sec ? repPhase(move.tempo, t - sec, move.starts) : 0, { mode: 'demo', clean: true, box })) };
}

function wrongFilm(ex, avoid) {
  const move = moveFor(ex), own = LESSONS[ex], right = own?.right ?? teachingFor(ex)?.cues.find((c) => c.role === 'avoid')?.say ?? stepsOf(ex)[0];
  if (wrongAt(move) === null) return { ...cardFilm(ex), flat: true };
  const film = lessonFilm({ ex, wrong: avoid, right, why: '', risk: own?.risk ?? null, look: own?.look ?? own?.risk ?? move.mistake.parts[0] ?? partIn(avoid) ?? 'hips' });
  return { ...film, flat: true };
}

export function partFilm(ex, n, { now = null, t = 0, room = Infinity, ask = {} } = {}) {
  const { rounds = roundsNow, lesson = lessonOf } = ask;
  const r = filmRounds(ex, {}, rounds);
  if (r) return jumped(ex, r, n, { now: now?.rounds ? now : null, t, room });
  const { steps, avoid } = partsOf(ex, ask), k0 = now ? now.at(t) : 0;
  const l = lesson(ex, {}), one = l && (n === AVOID_AT ? l.wrongStep : l.steps.indexOf(steps[n]));
  if (l && one >= 0) { const tour = n === AVOID_AT ? soon(lesson(ex, { stop: one })) : lesson(ex, { stop: one }), move = moveFor(ex); return fromHere({ ...tour, part: () => n, at: (s) => (s >= tour.sec ? repPhase(move.tempo, s - tour.sec, move.starts) : tour.at(s).k), solid: (s) => { if (s >= tour.sec) return { sec: s - tour.sec }; const m = tour.at(s); return { k: m.k, back: m.back, look: m }; }, svg: (s) => cardSvg(move, tour.at(s).k, { mode: 'demo', clean: true, box: repBox(move) }) }, k0, n, ex); }
  if (n === AVOID_AT) return fromHere(wrongFilm(ex, avoid), k0, n, ex);
  const taught = taughtIn(ex), k = taught.findIndex((s) => s.say === steps[n]), place = (film) => { const f = film; return { ...f, part: (s) => { const i = f.step(s); return i < 0 ? -1 : steps.indexOf(taught[i].say); } }; };
  const film = filmOf(ex, { teach: 'all', begin: k, stand: 0.3 });
  if (film.sec > 0.31 && film.shows(k)) return fromHere(place(film), k0, n, ex);
  return fromHere({ ...place(filmOf(ex, { lead: true, teach: 'all', begin: k })), part: () => n }, 0, n, ex); // how to get into it is seen on the way in
}
