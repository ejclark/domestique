/**
 * The pictures on a lift's how-to page: the 3D lifter at every step, the way in and out and the mistake to avoid with it, drawn beforehand (tools/lifter3d/how.mjs),
 * so the page costs a few kilobytes a step and needs no 3D. No drawing stands beside him: a step that has no picture yet has its words alone, and so has one whose
 * picture doesn't come. A lift whose pictures aren't made yet has the one from the list (stills.js), at the far end of its rep.
 *
 *   standIn(move, k)   him where the live one can't be (a weak phone, less motion): the start of the rep, and its far end once k is past half way
 *   howPic(id, card)   the step's picture, or ''          howFilm(id)   the address of its rep as a film, or null
 */
import { HOW } from '../lifter3d/how/index.js';
import { esc, farCard, title } from './card.js';
import { moveFor } from './technique.js';
import { hasStill, bigUrl } from './stills.js';

/** The bare set, until the tank's is drawn. */
const at = (file) => new URL(`../lifter3d/how/${'bare/'}${file}`, import.meta.url).href;
const urlOf = (id, card) => (HOW[id] ? HOW[id].steps[card] && at(`${HOW[id].steps[card]}.webp`) : hasStill(id) && card === farCard(moveFor(id)) && bigUrl(id)) || null;
export const howPic = (id, card) => (urlOf(id, card) ? `<img class="st-how" src="${esc(urlOf(id, card))}" alt="" width="640" height="640" loading="lazy" decoding="async">` : '');
export const howFilm = (id) => (HOW[id]?.film ? at(`${id}.mp4`) : null);
/** As an SVG, so it stands on the page just as the drawing of the lift did. Both pictures are in it, so the change at the turn waits for nothing. */
export function standIn(move, k) {
  const far = farCard(move), [a, b] = [urlOf(move.id, 'start'), urlOf(move.id, far)], past = !a || k > 0.5, one = (url, on) => (url ? `<image href="${esc(url)}" width="200" height="200" opacity="${on ? 1 : 0}"/>` : '');
  return b && `<svg class="st-fig st-stand-in" viewBox="0 0 200 200" role="img" aria-label="${esc(`${move.name}, ${title(move, past ? far : 'start').toLowerCase()}`)}">${one(a, !past)}${one(b, past)}</svg>`;
}
/** The rep as it moves, over the still of the step it was asked from (sec: how far into the rep that step is), so nothing goes dark while it comes. */
export const filmPic = (id, card, sec) => `${howPic(id, card)}<video src="${esc(howFilm(id))}#t=${sec}" muted loop autoplay playsinline disablepictureinpicture></video>`;
