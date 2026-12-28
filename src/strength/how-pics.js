/**
 * The pictures on a lift's how-to page: the 3D lifter at every step, the way in and out and the mistake to avoid with it, drawn beforehand (tools/lifter3d/how.mjs),
 * so the page costs a few kilobytes a step and needs no 3D. No drawing stands beside him: a step that has no picture yet has its words alone, and so has one whose
 * picture doesn't come. A lift whose pictures aren't made yet has the one from the list (stills.js), at the far end of its rep.
 *
 *   howPic(id, card)   the step's picture, or ''          howFilm(id)   the address of its rep as a film, or null
 */
import { HOW } from '../lifter3d/how/index.js';
import { esc, farCard } from './card.js';
import { moveFor } from './technique.js';
import { hasStill, bigUrl } from './stills.js';

const at = (file) => new URL(`../lifter3d/how/${file}`, import.meta.url).href;
const urlOf = (id, card) => (HOW[id] ? HOW[id].steps[card] && at(`${HOW[id].steps[card]}.webp`) : hasStill(id) && card === farCard(moveFor(id)) && bigUrl(id)) || null;
export const howPic = (id, card) => (urlOf(id, card) ? `<img class="st-how" src="${esc(urlOf(id, card))}" alt="" width="640" height="640" loading="lazy" decoding="async">` : '');
export const howFilm = (id) => (HOW[id]?.film ? at(`${id}.mp4`) : null);
/** The rep as it moves, over the still of the step it was asked from (sec: how far into the rep that step is), so nothing goes dark while it comes. */
export const filmPic = (id, card, sec) => `${howPic(id, card)}<video src="${esc(howFilm(id))}#t=${sec}" muted loop autoplay playsinline disablepictureinpicture></video>`;
