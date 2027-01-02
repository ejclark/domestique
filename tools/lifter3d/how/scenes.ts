/**
 * What each step of a lift's how-to page shows, on the 3D lifter: { card: moment }. The steps of the rep are the lift itself; the way in, the way out and the
 * mistake to avoid are here, most of them out of the shared parts (parts.ts). A step with no moment here has its words alone on the page: never a drawing beside him.
 *
 *   await momentsOf(id, body) -> { card: { solved, gear, bench, k, stands?, view?, empty? } }     card: a step (src/strength/card.ts cardsOf)
 *   shownOf(id, body) -> { card: file name }                                               the pictures that are made
 *   samesOf(id) -> { card: card }                                                          steps that show the very picture of another
 */
import { moveFor } from '../../../src/strength/technique.ts';
import { cardsOf, isSetup, repCards } from '../../../src/strength/card.ts';
import { teachingFor } from '../../../src/strength/teaching/index.ts';
import { loadLifts } from '../../../src/lifter3d/lifts/index.ts';
import { perform, settleOn, capped } from '../../../src/lifter3d/lifts/move.ts';
import { onLegPiece } from '../../../src/lifter3d/leg-lifts.ts';
import { dialCup } from '../../../src/lifter3d/dial-cup.ts';
import { WAYS } from './ways.ts';
import { WRONGS } from './wrongs.ts';

const START = 'start';
/** Steps of the way in and out that show him where the rep starts, or nothing of their own. */
export function samesOf(id) {
  const move = moveFor(id), mine = WAYS[id] ?? {}, out: Loose = {};
  for (const card of cardsOf(move)) { const way = mine[card] ?? (card === 'setup' ? START : null); if (typeof way === 'string') out[card] = way; }
  return out;
}
/** Every picture of a lift that has to be drawn, solved on this body. */
/** One step: him, what he holds and lies on, and how far into the rep he is. empty: there is no picture of it. */
export type Moment = { solved: ReturnType<ReturnType<typeof perform>['by']>, gear: Loose[], bench: Loose|null, k: number, stands?: string[], view?: string, empty?: boolean };
export async function momentsOf(id, body, { cards = null }: { cards?: string[]|null } = {}) {
  const move = moveFor(id), lift = dialCup(onLegPiece((await loadLifts([id]))[id])), mine = WAYS[id] ?? {}, show = perform(lift, body, { brace: false }), out: Record<string, Moment> = {}, own = { gear: lift.gear ?? [], bench: lift.bench ?? null };
  const solved = (m) => { const p = m.rest ? settleOn(body, m.rest)(m.pose).solved : (settleOn(body, [])(m.pose)).solved, s = capped(body.rig, p), done = m.hands ? m.hands(body.rig, s) : s; return { ...done, feet: { L: m.pose.legs.L.foot, R: m.pose.legs.R.foot } }; };
  const [start, far, back] = repCards(move);
  for (const card of cardsOf(move)) {
    if (cards && !cards.includes(card)) continue;
    if (card === start) out[card] = { ...own, k: 0, solved: show.by(0) };
    else if (card === far) out[card] = { ...own, k: 1, solved: show.by(1) };
    else if (card === back) out[card] = { ...own, k: 0.5, solved: show.by(0.5) };
    else if (card === 'mistake') { const w = WRONGS[id]; if (w) { const m = w(body, lift); out[card] = { ...own, k: m.k ?? 1, ...m, solved: m.solved ?? solved(m) }; } else if (lift.wrong && w !== null) out[card] = { ...own, k: 1, solved: show.by(1, 0, 1, null, 0, 1) }; }
    else if (typeof mine[card] === 'function') { const m = mine[card](body, lift); out[card] = { ...own, k: 0, bench: null, ...m, solved: m.empty ? show.by(0) : m.solved ?? solved(m) }; }
  }
  return out;
}
/** Where a moment is seen from: its own side, or the lift's. */
export const viewOf = (m, main) => ({ ...main, ...m.view });
/** { step: file name } for a lift: every step that has a picture, the ones that share one by the same name. */
export async function filesOf(id, body) {
  const drawn = Object.keys(await momentsOf(id, body)), same = samesOf(id), out: Loose = {};
  for (const card of cardsOf(moveFor(id))) { let c = card; for (let n = 0; same[c] && n < 5; n++) c = same[c]; if (drawn.includes(c)) out[card] = `${id}-${c}`; }
  return out;
}
/** Of those, the ones something shows (how-show.ts, how-pics.ts): both ends of the rep, the mistake, and the way in where that has to be learned. Only these are made and kept. */
export async function shownOf(id, body) {
  const [start, far] = repCards(moveFor(id)), way = teachingFor(id).stills.some((s) => !s.role && isSetup(s.at));
  return Object.fromEntries(Object.entries(await filesOf(id, body)).filter(([card]) => [start, far, 'mistake'].includes(card) || (way && isSetup(card))));
}
