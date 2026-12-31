/**
 * The way in from the very start: standing, hands empty, the weights lying
 * where you left them (on the floor by your feet, or in their cradles).
 * getin.js plays a lift's own Set up steps, and those begin half way there:
 * already seated with the dumbbells on the thighs, or squatting with a hand
 * on the bar. Someone copying the picture is still standing, so
 * fromStart(move) puts the missing steps in front.
 *
 * It returns a move like any other, made from the old one: the same cards,
 * plus 'lead-1', 'lead-2', ... (a pose, words, and the gear on the floor),
 * and wayKeys: the whole list of keys. wayIn(), waySvg(), wayPhase() and
 * wayLead() take it as they take any move, and it ends on the rep's Start
 * pose, so the rep can follow with no gap. The move itself, its Set up cards
 * and its shorter loop don't change. null for a lift with no steps written.
 * A lift whose rep is drawn from the front (then: []) ends on a step of its
 * own: the same standing start, still seen from the side.
 *
 * A screen needs only leadIn(id): the words, and the picture at any moment.
 * It is drawn the way every other loop is, so it wears whatever look is on.
 *
 * The steps are data, one file a family (leads/*.js); how a body moves
 * between them is tween.js, how a weight is carried is getin.js, how
 * anything looks is figure.js. test/strength/lead-rules.js holds every one:
 * starts standing with empty hands, the hand is on the handle before the
 * weight moves (both hands when two hold it), stays over its feet until
 * something else carries it, and ends exactly where the rep starts.
 */
import { wayIn, wayPhase, waySvg, STEP_S, END_HOLD } from './getin.js';
import { cardOf } from './card.js';
import { moveFor } from './technique.js';
import { BENCH_LEADS } from './leads/bench.js';
import { SQUAT_LEADS } from './leads/squat.js';
import { STANDING_LEADS } from './leads/standing.js';
import { GROUND_LEADS } from './leads/ground.js';

/** Any of them can be asked for: by the lift he is on. Every lift's lead-in steps: { id: (move) => ({ steps: [card, ...], then?: [keys], supports?, round?, kit?, says? }) }. then: the move's own keys that follow (default: its whole way in, or just Start). round: a bar, which goes round the knees (the keys it is held at, or true for all). kit: what stands in this loop's picture in place of the lift's own (the bench end a bar lies on). says: { key: words } for the lift's own steps and Start: a card's words may start further back than its step now does. */
export const LEADS = { ...BENCH_LEADS, ...SQUAT_LEADS, ...STANDING_LEADS, ...GROUND_LEADS };

const made = new WeakMap();

/** The move with its way in from standing, or null when nobody has drawn one. */
export function fromStart(move) {
  if (!made.has(move)) made.set(move, make(move));
  return made.get(move);
}

function make(move) {
  const lead = LEADS[move.id]?.(move);
  if (!lead) return null;
  const ids = lead.steps.map((_, i) => `lead-${i + 1}`);
  const then = lead.then ?? wayIn(move) ?? ['start'];
  const cards = { ...move.cards, ...Object.fromEntries(lead.steps.map((s, i) => [ids[i], { title: 'Get in', ...s }])) };
  if (lead.round) round(cards, lead.round === true ? [...ids, ...then] : lead.round);
  return {
    ...move,
    ...(lead.kit ? { wayKit: lead.kit } : {}),
    says: lead.says ?? {},
    cards,
    wayKeys: [...ids.filter((k) => !then.includes(k)), ...then], // (a step may stand between two of the lift's own: then names its place)
    supports: [...move.supports, ...(lead.supports ?? [])],
  };
}

/** Marks every pose of the way in as holding a bar in front of the legs (tween.js pose.round). */
function round(cards, keys) {
  const mark = (c) => ({ ...c, pose: { ...c.pose, round: true } });
  for (const k of keys) if (cards[k]) cards[k] = mark(cards[k]);
  if (cards.setup) cards.setup = { ...(cards.setup.pose ? mark(cards.setup) : cards.setup), ...(cards.setup.frames ? { frames: cards.setup.frames.map(mark) } : {}) };
}

/** What to do, step by step: [{ key, say }]. The first says where to stand; every other one, Start included, says how to get to that key from the one before. */
export const leadWords = (move) => (wayIn(move) ?? []).map((key) => ({ key, say: move.says?.[key] ?? (key === 'start' ? '' : cardOf(move, key).say ?? '') }));

/**
 * All a screen needs to play one lift's way in, or null when there is none.
 * says: what to do, a line a step, in order. svg(t): the picture at t, 0
 * (standing) to 1 (where the rep starts). stepAt(t): which line goes with it.
 * sec: how long it takes at its own pace; the loop holds a moment at both ends.
 * @param {string} id @returns {{says: string[], svg: (t: number) => string, stepAt: (t: number) => number, sec: number} | null}
 */
export function leadIn(id) {
  const old = moveFor(id);
  const move = old && fromStart(old);
  if (!move) return null;
  const n = wayIn(move).length - 1;
  const sec = n * STEP_S + 2 * END_HOLD;
  const at = (t) => (t >= 1 ? n : wayPhase(n, Math.max(t, 0) * sec));
  return { says: leadWords(move).map((w) => w.say), svg: (t) => waySvg(move, at(t)), stepAt: (t) => Math.max(0, Math.ceil(at(t) - 1e-9)), sec };
}
