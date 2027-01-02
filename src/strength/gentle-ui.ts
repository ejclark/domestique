/** Draws the warm-up on the workout's screen (lift-look.css): the lifter in his place, what it is and how long, one line, and its two buttons (ask-ui.ts). The words and the poses are gentle.ts. */
import { MOVES, moveAt } from '../lifter3d/moves/index.ts';
import { warmFigure, warmWords } from './gentle.ts';

const $ = (id) => document.getElementById(id);
/** What a workout's own screen has and this one doesn't. */
const NOT_HERE = ['tank', 'rest', 'ask', 'rest-ctl', 'done', 'load-pick', 'lift-ctl', 'steps', 'set-line', 'count-ctl', 'can-say'];

export function drawWarm(warm: import('./warm-up.ts').WarmUp, showDemo: (id: string|null, where?: Function, solid?: Loose) => void) {
  const w = warm.shows(), words = warmWords(w, warm.view());
  $('live').dataset.screen = 'warm';
  $('live').dataset.going = String(w.t !== null);
  for (const id of NOT_HERE) if ($(id)) $(id).hidden = true;
  for (const id of ['progress', 'left', 'rir', 'note', 'answered', 'target', 'plates', 'grip', 'track', 'set-togo', 'set-what', 'set-cue', 'count-in']) if ($(id)?.textContent) $(id).textContent = '';
  if ($('exercise').textContent !== words.name) $('exercise').textContent = words.name;
  $('exercise').style?.setProperty?.('--n', String(words.name.length));
  if ($('label').textContent !== words.time) $('label').textContent = words.time;
  $('label').style?.setProperty?.('--gone', words.done.toFixed(4));
  if ($('set-say').textContent !== words.line) $('set-say').textContent = words.line;
  $('stage').hidden = false;
  showDemo(`${w.id}|warm${w.n}`, warmFigure(w.id, () => warm.shows()), { lb: w.lb ?? null });
}

/**
 * The gentle move of a rest, for showDemo: its three arguments. k is for the pictures that stand in for him (how-pics.ts). One side is the other seen in a mirror; which one he does by himself is told with the pose (MOVES side).
 * */
export function moveFigure(m: {id: string, side: 'left'|'right'|null, i: number, taught: boolean; sec?: number}, now: () => {t: number}|null): [string, () => object, {lb: null, mirrored: boolean}] {
  const own = MOVES[m.id].side === 'R' ? 'right' : 'left';
  return [`${m.id}|move${m.i}`, () => { const t = now()?.t ?? m.sec; const how = { taught: m.taught, sec: m.sec }; return { t, solid: { move: { t, ...how }, k: moveAt(m.id, t, how).near } }; }, { lb: null, mirrored: Boolean(m.side) && m.side !== own }];
}
