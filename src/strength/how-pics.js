/**
 * The pictures on a lift's how-to page: the 3D lifter at every step, the way in and out and the mistake to avoid with it, drawn beforehand (tools/lifter3d/how.mjs),
 * so the page costs a few kilobytes a step and needs no 3D. No drawing stands beside him: a step that has no picture yet has its words alone, and so has one whose
 * picture doesn't come. A lift whose pictures aren't made yet has the one from the list (stills.js), at the far end of its rep.
 *
 *   standIn(move, k)   him where the live one can't be (a weak phone, less motion): the start of the rep, and its far end once k is past half way
 *   wrongIn(move)      the mistake to avoid in the same place, or null: then the words say it alone
 *   howPic(id, card)   the step's picture, or ''  howUrl(id, card): its address          howFilm(id)   the address of its rep as a film, or null
 *   closer(id, n)      how a laptop looks at him closer, for a lift with n steps (how-pics.css): { rows: 1 or 2, style: where he is in all of its pictures }
 */
import { HOW } from '../lifter3d/how/index.js';
import { esc, farCard, title } from './card.js';
import { moveFor } from './technique.js';
import { hasStill, bigUrl } from './stills.js';
import { wears } from './wears.js';

/** Of him in the tank, or bare if that was chosen (wears.js): only that one is ever fetched. */
const at = (file) => new URL(`../lifter3d/how/${wears() === 'bare' ? 'bare/' : ''}${file}`, import.meta.url).href;
export const howUrl = (id, card) => (HOW[id] ? HOW[id].steps[card] && at(`${HOW[id].steps[card]}.webp`) : hasStill(id) && card === farCard(moveFor(id)) && bigUrl(id)) || null;
export const howPic = (id, card) => (howUrl(id, card) ? `<img class="st-how" src="${esc(howUrl(id, card))}" alt="" width="640" height="640" loading="lazy" decoding="async">` : '');
/**
 * A step's picture is a whole room, and a laptop across the room needs the man. All steps abreast give a standing lift its height, two rows give a lying one with few steps its width: whichever shows
 * him larger, on the page's own drawing (864 by 491, strength-wide.css). Measured where he is by tools/lifter3d/how.mjs.
 */
export function closer(id, n) {
  const [x, y, wide, h] = HOW[id]?.box ?? [0.5, 0.5, 1, 1], w = Math.max(0.45, wide), one = Math.min((832 - 10 * (n - 1)) / (n + 0.35) / w, 200 / h), two = Math.min((n > 7 ? 77 : 108) / h, 200 / w); // eight steps have more to say in two rows, and it takes his height
  return { rows: n < 6 || (n < 9 && one > two) ? 1 : 2, style: `--bx: ${x}; --by: ${y}; --bw: ${w}; --bh: ${h}` };
}
export const howFilm = (id) => (HOW[id]?.film ? at(`${id}.mp4`) : null);
const inPlace = (move, card, images) => `<svg class="st-fig st-stand-in" viewBox="0 0 200 200" role="img" aria-label="${esc(`${move.name}, ${title(move, card).toLowerCase()}`)}">${images}</svg>`;
const image = (url, on = true) => (url ? `<image href="${esc(url)}" width="200" height="200" opacity="${on ? 1 : 0}"/>` : '');
/** As an SVG, so it stands on the page just as the live one does. Both pictures are in it, so the change at the turn waits for nothing. */
export function standIn(move, k) {
  const far = farCard(move), [a, b] = [howUrl(move.id, 'start'), howUrl(move.id, far)], past = !a || k > 0.5;
  return b && inPlace(move, past ? far : 'start', image(a, !past) + image(b, past));
}
export const wrongIn = (move) => (howUrl(move.id, 'mistake') ? inPlace(move, 'mistake', image(howUrl(move.id, 'mistake'))) : null);
/** The rep as it moves, over the still of the step it was asked from (sec: how far into the rep that step is), so nothing goes dark while it comes. */
export const filmPic = (id, card, sec) => `${howPic(id, card)}<video src="${esc(howFilm(id))}#t=${sec}" muted loop autoplay playsinline disablepictureinpicture></video>`;
