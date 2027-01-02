/**
 * After the last rep of a press on the back: both hands full, arms straight up, and the one place in a workout where getting it
 * wrong hurts. How the weights come down is the lifts' own Finish step (moves/), sourced in Muscle & Strength's dumbbell bench
 * press: to the chest, knees up to meet them, sit up with them on the thighs. The coach says it, the set screen writes it, and
 * the figure does it: the way in (getin.ts) backwards, once, and it stays sitting.
 */
import { moveFor } from './technique.ts';
import { wayIn, waySvg, STEP_S } from './getin.ts';
import { repBox, PIC } from './card.ts';

/** A dumbbell in each hand, over the chest. Presses with a bar put it down another way. */
const PRESSES = new Set(['db-bench', 'incline-press', 'close-press', 'floor-press']);
export const putsDown = (ex) => PRESSES.has(ex);

/** Said once the last number has been, one plain step at a time: they do it while they hear it. */
export const DOWN_STEPS = ['Weights to your chest', 'Knees up, sit up'];
/** The same in one breath: for a press that stops before its count is through, where nothing has said it yet. */
export const DOWN_SAY = 'Weights to your chest, then knees up, sit up.';
/** Before a set that goes on until they stop: nobody can see when that is. */
export const DOWN_FIRST = `When you stop: ${DOWN_SAY[0].toLowerCase()}${DOWN_SAY.slice(1)}`;
/** Alone, with nobody to take a weight: the way out, before the first heavy press. The last of it is the bench maker's own advice (sources.ts let-go). */
export const STUCK_LINES = ['Stuck? Weights to your chest, knees up, sit up.', 'Can\'t? Let go, one out to each side.'];
export const STUCK_SAY = STUCK_LINES.join(' ');
/** As long as each of the two takes to say, and the words before them: the screen keeps step with the voice. */
const STUCK_MS = 4800;
/**
 * What to read so many milliseconds after the coach began that line, until they say ready: the look at the plates while the set is told,
 * then the way out in the order it is said, and round again. plates: '' where nothing was dialed.
 */
export const outLine = (ms: number, plates: string = '') => [plates || STUCK_LINES[0], ...STUCK_LINES][Math.floor(Math.max(0, ms) / STUCK_MS) % 3];
/** How long the rest's one line says it, ms. */
export const DOWN_MS = 6000;
/**
 * The set is over: are the weights still up over them, with nobody having said how they come down? Counted through it was said, and
 * before the first rep they aren't up. @param count where the count stood, null: nothing counted
 */
export const handsFull = (ex: string, count: {state: string}|null) => putsDown(ex) && !['finished', 'lead'].includes(count?.state);
/** The step to show so many seconds after the last rep: the one the figure is doing. */
export const downStep = (sec) => DOWN_STEPS[sec < STEP_S ? 0 : 1];

const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;

/**
 * The figure so many seconds after the last rep. way: where it is along its way in, from the rep's start back to sitting (0); down: how many
 * steps of that it has come, for the rest that goes on from there (film.ts). null: this lift has none.
 * */
export function putDown(ex, sec): {way: number, down: number, t: number, svg: string}|null {
  const n = putsDown(ex) ? (wayIn(moveFor(ex))?.length ?? 1) - 1 : 0;
  if (!n) return null;
  const s = Math.max(0, sec) / STEP_S;
  const i = Math.min(n, Math.floor(s));
  const way = Math.max(0, n - i - (i < n ? ease(s - i) : 0));
  return { way, down: n - way, t: sec, get svg() { return waySvg(moveFor(ex), way, { box: outBox(moveFor(ex), sec) }); } }; // drawn only for who asks: the 3D lifter asks for the rest 60 times a second
}

/** The presses the 3D lifter sits up from, and the seconds he takes (../lifter3d/way-in/lie-back.ts DOWN). */
const SITS_UP = { 'db-bench': 5.1, 'close-press': 5.1 };
/** How long that takes, ms: a rest that begins with it has that much less for its film. */
export const downMs = (ex) => (putsDown(ex) ? Math.max(((wayIn(moveFor(ex))?.length ?? 1) - 1) * STEP_S, SITS_UP[ex] ?? 0) * 1000 : 0);
/**
 * The same for the 3D lifter, what live.ts draws: down, the seconds, where he sits up with them on his thighs; k for the presses he can't sit up from yet (on a tilted bench, on the floor): 0 arms straight up, 1 the weights at his chest.
 * @param sec after the last rep
 */
export const downSolid = (ex: string, sec: number) => ({ k: downPress(sec), back: false, ...(SITS_UP[ex] && { down: Math.max(0, sec) }) });
/** 0 arms straight up, 1 the weights at his chest. */
export const downPress = (sec) => ease(sec / STEP_S);

/** The picture's edges on the way: the rep's own close view opens to the whole lifter, so nothing jumps in size. */
export function outBox(move: Loose, sec: number) {
  const from = repBox(move).split(' ').map(Number);
  const u = ease(sec / STEP_S);
  return u === 0 ? repBox(move) : [0, 0, PIC, PIC].map((to, k) => Math.round((from[k] + (to - from[k]) * u) * 10) / 10).join(' ');
}
