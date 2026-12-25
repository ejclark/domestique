/**
 * The copy test: can someone who was told nothing lift from the pictures alone? What he sees, how his answers are read, and
 * whether a reading still belongs to the drawing. The run is tools/strength/copy.mjs; the readings are readings.json.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { MOVES } from '../../../src/strength/technique.js';
import { PIC, farCard, firstHalf, jointsOf, repPhase, scene } from '../../../src/strength/card.js';
import { STAND, TURNED, angledView, isTurned, turnedView } from '../../../src/strength/angled.js';
import { STANCES, stanceJoints, stancePanel } from '../../../src/strength/ink-stance.js';
import { gripOf } from '../../../src/strength/grips.js';
import { setLook } from '../../../src/strength/look.js';
import { CANT, KEYS } from './keys.js';

export { CANT, KEYS };
export const READINGS = JSON.parse(readFileSync(new URL('./readings.json', import.meta.url), 'utf8'));
const mute = (prims) => prims.filter((p) => p.k !== 'text');

/** Four moments of the rep, in seconds of the loop: start, most of the way, the far end, coming back. */
export function moments(move) {
  const out = firstHalf(move), back = move.tempo.down + move.tempo.up - out;
  return [0.2, out * 0.75, out + 0.25, out + 0.5 + back * 0.45];
}

/** A view's pictures, with no word in them: [[primitives], ...], each PIC wide and high. */
export function pictures(id, view) {
  setLook('ink');
  const move = MOVES[id];
  if (view === 'panel') return STANCES[id] ? [mute(stancePanel(id, [5, 5], { w: PIC - 10, h: PIC - 10 }))] : [];
  return moments(move).map((sec) => {
    const at = repPhase(move.tempo, sec, move.starts);
    return mute(view === 'feet' ? angledView(move, at, { sec }) : view === 'turned' ? turnedView(move, at, { sec }) : scene(move, at, { mode: 'demo', sec }));
  });
}

/** Lifts whose key shows the reader another moving figure than the app does: read those and the answer is about a picture nobody sees. */
export const offScreen = () => Object.keys(KEYS).filter((id) => KEYS[id].views.includes('turned') !== isTurned(MOVES[id]) || (isTurned(MOVES[id]) && KEYS[id].views.includes('side')));

/** Rounded, so a hair's change asks for no new reader. */
const round = (x) => (typeof x === 'number' ? Math.round(x) : Array.isArray(x) ? x.map(round) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, round(v)])) : x);
/**
 * What the lift looks like now: where the body is at each moment, what it holds, the marks and where the camera stands. A new
 * headband or a cleaner line leaves the reading standing; a moved elbow, another view or a new mark asks for a new one. When
 * the figure itself is redrawn, read again by naming the lifts to prep.
 */
export function lookOf(id, views = KEYS[id].views) {
  setLook('ink');
  const move = MOVES[id], far = farCard(move);
  const told = { views, pose: moments(move).map((sec) => round(jointsOf(move, repPhase(move.tempo, sec, move.starts)))), grip: gripOf(id), mark: round(move.cards[far].depthAt ?? null) };
  if (views.includes('feet')) told.stand = [STAND, move.angled];
  if (views.includes('turned')) told.stand = [TURNED, move.angled];
  if (views.includes('panel')) told.panel = round(STANCES[id].stance ? stanceJoints(id) : pictures(id, 'panel'));
  return createHash('sha256').update(JSON.stringify(told)).digest('hex').slice(0, 12);
}

/**
 * One lift's readings against its points. Each answer comes with how the reader got it: 'saw' it in the pictures, or 'guessed'.
 * A right guess teaches nobody: the first rule counted it, and passed the bench from the feet while all three readers wrote
 * that they could not tell a lower elbow from one nearer the hips. So a point is taught when every reader is right and most
 * of them saw it; hidden when they are right by guessing, or can't tell; and wrong when anyone takes another lift from it.
 * @returns {{id: string, safety: boolean, verdict: 'taught'|'hidden'|'wrong', right: number, saw: number, of: number, picks: string[]}[]}
 */
export function verdicts(id, readers) {
  const of = readers.length;
  return KEYS[id].points.map((p) => {
    const picks = readers.map((r) => r.picks[p.id]);
    const right = picks.filter((x) => x === p.right).length;
    const saw = readers.filter((r) => r.picks[p.id] === p.right && r.how[p.id] === 'saw' && !r.unclear?.includes(p.id)).length;
    const verdict = right === of && saw * 2 > of ? 'taught' : picks.every((x) => x === p.right || x === CANT) ? 'hidden' : 'wrong';
    return { id: p.id, safety: p.safety, verdict, right, saw, of, picks };
  });
}

/** The lift's reading that belongs to the drawing as it is now, or undefined. */
export const current = (id, readings = READINGS) => readings.findLast((r) => r.lift === id && String(r.views) === String(KEYS[id].views) && r.look === lookOf(id));

/**
 * What stands between a lift and the screen: never read, changed since it was read, or a safety point the pictures don't
 * teach. One reader is enough when he sees every safety point; else two more settle it, so one slip fails nobody.
 * @returns {{lift: string, need: 'read'|'more'|'draw', why: string}[]}
 */
export function open(id, readings = READINGS) {
  const now = current(id, readings);
  if (!now) return [{ lift: id, need: 'read', why: `${id}: ${readings.some((r) => r.lift === id) ? 'the drawing changed since it was read' : 'nobody has read it'}` }];
  const bad = verdicts(id, now.readers).filter((v) => v.safety && v.verdict !== 'taught');
  const need = now.readers.length < 3 ? 'more' : 'draw';
  return bad.map((v) => ({ lift: id, need, why: `${id}: ${v.id} ${v.verdict === 'hidden' ? 'is not shown' : 'is taught wrong'} (${v.of} read it, ${v.right} right, ${v.saw} saw it)${need === 'more' ? ': two more readers settle it' : ''}` }));
}
