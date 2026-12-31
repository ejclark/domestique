/**
 * What goes between two sets besides rest: one gentle move, for a part of the body that is not at work today, in the rests that have room for it (ADR 0137). Pure, on the session's own clock.
 *
 *   breathe     nothing: the next weight is said, the dials are turned and the breath comes back. Longer after a leg lift
 *   move        20 seconds of one easy hold
 *   get in      the rest of the rest: up, into position, the count-in
 *
 * It never makes a rest longer and never takes anything from it: no move where there is no room, before a lift's last set, at a change of lift, after a set that fell short, or while something else
 * has the rest (a question, a talk, a clip). The studies behind it: a stretch builds nothing, and one for a muscle that still has a set to come takes reps from it, so that is never offered
 * (sources.js stretch-between). How long to breathe and to get in, and two skips for "not today", are our own numbers.
 */
import { EXERCISES } from './library.js';
import { getInSec } from './count.js';
import { moveAt } from '../lifter3d/moves/index.js';
import { normal } from '../talk.js';

/** Seconds of one move, and the least worth getting down for, where a word of the coach's took the first of them. */
export const MOVE_SEC = 20;
export const LEAST_SEC = 15;
/** Under this a rest is too short for anything but rest. */
const LEAST_REST = 60;
/** Seconds to get in after a move, at the least; and to get up from the floor before a lift's own getting in. */
const GET_IN = 20;
const GET_UP = 5;
/** Turned down this often, it isn't offered again today. */
export const SKIPS = 2;

const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];
const UPPER = ['chest', 'back', 'shoulders', 'rear-delts', 'biceps', 'triceps'];
const isLeg = (ex) => EXERCISES[ex].muscles.some((m) => LEGS.includes(m));

/** Seconds of nothing but breathing after a lift: a big one for the legs asks for the most, a small one for the least. */
export function breatheSec(ex) {
  return EXERCISES[ex].kind !== 'compound' ? 20 : isLeg(ex) ? 45 : 30;
}

/**
 * The moves in the order they come. spares: the muscles that must have no set left today, helpers counted. The two on one knee are for a day of the upper body, the one at the bench for a leg day;
 * a hip hold pulls what a reverse crunch lifts the legs with, so the core has to be done as well. uses: the parts of the body (areas.js) that must not hurt today; all three are done on a knee.
 */
const ORDER = [
  { id: 'hip-hold', side: 'left', spares: [...LEGS, 'core'], uses: ['legs', 'back', 'core'] },
  { id: 'hip-hold', side: 'right', spares: [...LEGS, 'core'], uses: ['legs', 'back', 'core'] },
  { id: 'ankle-rock', side: 'left', spares: LEGS, uses: ['legs'] },
  { id: 'ankle-rock', side: 'right', spares: LEGS, uses: ['legs'] },
  { id: 'bench-reach', side: null, spares: UPPER, uses: ['legs', 'back', 'shoulders', 'arms', 'chest'] },
];
/** One line for each, said as it begins and shown under him. {side} is the knee that goes down for the hold, and the foot in front for the rocks. */
export const MOVE_WORDS = {
  'hip-hold': { name: 'Hip hold', say: '{Side} knee down. Tuck your hips under, then ease them forward.', wrong: 'low back arching' },
  'ankle-rock': { name: 'Ankle rocks', say: '{Side} foot in front, heel down. Rock your knee over your toes.', wrong: 'heel coming up' },
  'bench-reach': { name: 'Bench reach', say: 'Kneel, hands on the bench, and sit back.', wrong: 'back sagging' },
};
export const moveName = ({ id, side }) => `${MOVE_WORDS[id].name}${side ? `, ${side}` : ''}`;
export const moveLine = ({ id, side }) => MOVE_WORDS[id].say.replace('{Side}', side === 'left' ? 'Left' : 'Right');

/** The line that stands under him at this moment: what to do, and while he shows the mistake, what it is. @param {{id: string, side: string|null, t: number, taught: boolean, sec: number}} m */
export const moveUnder = (m) => (moveAt(m.id, m.t, m).part === 'wrong' ? { say: MOVE_WORDS[m.id].wrong, hint: '', tone: 'wrong' } : { say: moveLine(m), hint: '' });

const works = (ex) => !EXERCISES[ex] ? [] : [...EXERCISES[ex].muscles, ...EXERCISES[ex].also];
/** Every muscle with a set still to come. */
const toCome = (session) => new Set(session.steps.slice(session.i + 1).filter((s) => EXERCISES[s.ex] && s.kind !== 'skipped').flatMap((s) => works(s.ex)));
const kept = (session) => session.moves ?? [];
export const skipsToday = (session) => kept(session).filter((m) => m.did === 'skipped').length;

/** The move whose turn it is and that leaves alone what is still to be lifted, or null: the one done least so far, in order. */
function turn(session, sore) {
  const busy = toCome(session), times = (o) => kept(session).filter((m) => m.id === o.id && m.side === o.side).length;
  return ORDER.filter((o) => !o.spares.some((m) => busy.has(m)) && !o.uses.some((a) => sore.includes(a))).reduce((best, o) => (!best || times(o) < times(best) ? o : best), null);
}

/** The moves this workout can come to, for whoever has to fetch them first: those that leave alone every muscle of its last lift. @returns {string[]} */
export function movesFor(session) {
  const last = new Set(works(session.steps.at(-1)?.ex));
  return [...new Set(ORDER.filter((o) => !o.spares.some((m) => last.has(m))).map((o) => o.id))];
}

/** Did a set end early, or go to the last rep they had? */
const hard = (session, row) => row.kind === 'work' && (row.rir === 0 || Boolean(row.open || row.unsure || row.cut) || row.reps < session.planned(row));
/** Did the set just done, or the one it is paired with? Then the rest is for resting. */
const wasHard = (session, paired) => session.log.slice(paired ? -2 : -1).some((row) => hard(session, row));

/**
 * The move for the rest under way, by the plan alone, or null. @param {import('./session.js').Session} session
 * @returns {{id: string, side: 'left'|'right'|null, after: number, taught: boolean}|null} after: seconds into the rest it may begin; taught: they have seen its mistake today
 */
export function moveFor(session, sore = []) {
  const { step, next, steps, i } = session;
  if (session.phase !== 'rest' || !step || !next || step.kind !== 'work' || next.kind !== 'work' || step.restSec < LEAST_REST) return null;
  if (skipsToday(session) >= SKIPS || kept(session).some((m) => m.i === i)) return null;
  if (!session.log.some((r) => r.ex === next.ex && r.kind === 'work')) return null; // another lift: its gear, and how it is done
  if (!steps.slice(i + 2).some((s) => s.ex === next.ex && s.kind === 'work')) return null; // its last set takes all the rest there is
  const paired = step.pair === 'B' && steps[i - 1]?.pair === 'A', partner = paired ? steps[i - 1].ex : step.ex;
  if (wasHard(session, paired)) return null;
  const move = turn(session, sore);
  if (!move) return null;
  return { id: move.id, side: move.side, after: Math.max(breatheSec(step.ex), breatheSec(partner)), taught: kept(session).some((m) => m.id === move.id) };
}
/** Seconds that must be left after it. */
export const getInAfter = (next) => Math.max(GET_IN, getInSec(next.ex) + GET_UP);

/** The move going on now, with how far it is, or null. @param {number} now */
export function moveNow(session, now) {
  const m = kept(session).at(-1);
  if (session.phase !== 'rest' || !m || m.did || m.i !== session.i) return null;
  const at = (now - session.restAt) / 1000 - m.from;
  return { ...m, t: Math.min(m.sec, Math.max(0, at)), left: Math.max(0, m.sec - at) };
}

/**
 * The clock moves on. A move begins when its turn has come and nothing else has the rest, and ends by itself; one the lifter leaves (the set began, the workout was ended) is over too.
 * @param {number} now @param {{busy?: boolean, sore?: string[]}} [o] busy: a question, a talk or a clip has the rest; sore: what hurts today
 * @returns {{type: 'move'|'move-over', move: object}[]}
 */
export function tickMove(session, now, { busy = false, sore = [] } = {}) {
  const on = kept(session).at(-1);
  if (on && !on.did) {
    if (session.stillFrom != null) return [];
    if (session.phase !== 'rest' || on.i !== session.i) return over(on, on.i < session.i || session.phase === 'set' ? 'cut' : 'done');
    if ((now - session.restAt) / 1000 - on.from >= on.sec) return over(on, 'done');
    return [];
  }
  if (busy || session.phase !== 'rest' || session.stillFrom != null) return [];
  const due = moveFor(session, sore), at = (now - session.restAt) / 1000;
  const room = Math.floor((session.restEnd - now) / 1000 - getInAfter(session.next));
  if (!due || at < due.after || room < LEAST_SEC) return [];
  const { after, ...move } = due;
  session.moves = [...kept(session), { ...move, i: session.i, from: at, sec: Math.min(MOVE_SEC, room) }];
  return [{ type: 'move', move: session.moves.at(-1) }];
}
const over = (m, did) => { m.did = did; return [{ type: 'move-over', move: m }]; };

/** "Skip": this one stops, the rest goes on as it was. @returns {{type: 'move-over', move: object, last: boolean}[]} last: no more of them today */
export function skipMove(session) {
  const m = kept(session).at(-1);
  if (!m || m.did) return [];
  return over(m, 'skipped').map((e) => ({ ...e, last: skipsToday(session) >= SKIPS }));
}

/** One that was going on as the page closed, with the page back: the rest's own clock began anew, so this one goes on from where it was, or is over. @param {boolean} brief the page only loaded again */
export function keepMove(session, restAt, now, brief) {
  const m = kept(session).at(-1);
  if (!m || m.did) return;
  if (brief && restAt) m.from -= (now - restAt) / 1000;
  else m.did = 'cut';
}

const SKIP = /^(ok |okay |no |nah |lets |coach |please )*(skip|skip it|skip this( one)?|skip that|skip the (stretch|move|hold|hip hold|ankle rocks|bench reach|reach)|pass|no|nope|no thanks|not (now|this one)|next)( please| coach| today)?$/;
const NO_MORE = /\b(no more|no|stop( with)?( the)?|drop the|without( the)?|enough) (stretch(es|ing)?|moves|holds)\b/;
/** What a line said during a move means for it: 'skip' this one, 'off' for today, or null: it means what it always means. @param {string} text */
export function moveSays(text) { const t = normal(text); return NO_MORE.test(t) ? 'off' : SKIP.test(t) ? 'skip' : null; }
/** No more of them today, whether one is on or not. */
export function movesOff(session) {
  const out = skipMove(session);
  while (skipsToday(session) < SKIPS) session.moves = [...kept(session), { id: null, side: null, i: -1, from: 0, sec: 0, taught: false, did: 'skipped' }];
  return out.map((e) => ({ ...e, last: true }));
}

/** What the report says of the easy parts, or null: the warm-up, done or skipped, and each move with the set it followed and whether the set after it came short. @param {object|null} session */
export function gentleOut(session) {
  const moves = session ? kept(session).filter((m) => m.did && m.id) : [];
  if (!moves.length && !session?.warmUp) return null;
  const setOf = (s) => (s ? `${s.name} ${s.set}/${s.of}` : undefined);
  return {
    ...(session.warmUp && { warmUp: session.warmUp }),
    ...(moves.length && { moves: moves.map((m) => {
      const to = session.steps[m.i + 1], row = to && session.log.find((r) => r.ex === to.ex && r.kind === to.kind && r.set === to.set);
      return { move: moveName(m), did: m.did, after: setOf(session.steps[m.i]), next: setOf(to), ...(row && { nextShort: row.reps < session.planned(row) }) };
    }) }),
  };
}
