/**
 * The pictures on a lift's how-to page: the 3D lifter at every step, the way in and out and the mistake to avoid with it, drawn beforehand (tools/lifter3d/how.mjs),
 * so the page costs a few kilobytes a step and needs no 3D. No drawing stands beside him: a step that has no picture yet has its words alone, and so has one whose
 * picture doesn't come. A lift whose pictures aren't made yet has the one from the list (stills.js), at the far end of its rep.
 *
 *   standIn(move, k)   him where the live one can't be (a weak phone, less motion): the start of the rep, and its far end once k is past half way; of a gentle move all of him, then close by the muscle it pulls
 *   wrongIn(move)      the mistake to avoid in the same place, or null: then the words say it alone
 *   howUrl(id, card)   the address of a step's picture, or null
 */
import { HOW } from '../lifter3d/how/index.js';
import { esc, farCard, title } from './card.js';
import { moveFor } from './technique.js';
import { hasStill, bigUrl } from './stills.js';
import { wears } from './wears.js';
import { avoids } from './part-film.js';

/** Of him in the tank, or bare if that was chosen (wears.js): only that one is ever fetched. */
const at = (file) => new URL(`../lifter3d/how/${wears() === 'bare' ? 'bare/' : ''}${file}`, import.meta.url).href;
const atMove = (file) => new URL(`../lifter3d/moves/stills/${wears() === 'bare' ? 'bare/' : ''}${file}`, import.meta.url).href;
export const howUrl = (id, card) => (HOW[id] ? HOW[id].steps[card] && at(`${HOW[id].steps[card]}.webp`) : hasStill(id) && card === farCard(moveFor(id)) && bigUrl(id)) || null;
const inPlace = (move, card, images, says = title(move, card)) => `<svg class="st-fig st-stand-in" viewBox="0 0 200 200" role="img" aria-label="${esc(`${move.name}, ${says.toLowerCase()}`)}">${images}</svg>`;
const image = (url, on = true) => (url ? `<image href="${esc(url)}" width="200" height="200" opacity="${on ? 1 : 0}"/>` : '');
/** As an SVG, so it stands on the page just as the live one does. Both pictures are in it, so the change at the turn waits for nothing. */
export function standIn(move, k) {
  if (move.gentle) return inPlace(move, null, image(atMove(`${move.id}-in.webp`), k <= 0.5) + image(atMove(`${move.id}-held.webp`), k > 0.5), 'held');
  const far = farCard(move), [a, b] = [howUrl(move.id, 'start'), howUrl(move.id, far)], past = !a || k > 0.5;
  return b && inPlace(move, past ? far : 'start', image(a, !past) + image(b, past));
}
export const wrongIn = (move) => (howUrl(move.id, 'mistake') ? inPlace(move, 'mistake', image(howUrl(move.id, 'mistake')), avoids(move.id)) : null);
