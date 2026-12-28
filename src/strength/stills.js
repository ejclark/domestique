/**
 * The 3D lifter as a still picture, where nothing moves: the start page's lift cards and the body page. The same man, from the same side as in a set, at the
 * far end of the rep, drawn beforehand (tools/lifter3d/stills.mjs), so a page of lifts costs a few kilobytes each and no 3D. No words and no arrow: a
 * card says which lift it is, and how it is done stands on the how-to sheet, which has him at every step (how-pics.js).
 *
 *   stillPic(move)  the picture, or the frame for a lift that isn't in 3D
 *   nearPic(move)  the same picture where it stands large (the finish page): twice the dots for a screen that shows them, and looked at closer (still-focus.js)
 *   frame(move)    an empty frame with the lift's name: what stands there when the picture can't be fetched. framed(document) sees to it on a page. Never a drawing of another man.
 */
import { MOVED } from './in3d.js';
import { wears } from './wears.js';
import { esc } from './card.js';
import { moveFor } from './technique.js';
import { focusStyle } from './still-focus.js';

const has = new Set(MOVED);
export const hasStill = (id) => has.has(id);
/** The pictures of him in what they chose (wears.js): the tank's lie here, the bare ones one folder down. */
const folder = () => `../lifter3d/stills/${wears() === 'bare' ? 'bare/' : ''}`;
export const stillUrl = (id) => new URL(`${folder()}${id}-far.webp`, import.meta.url).href;
export const frame = (move) => `<span class="st-still st-still-none" style="display: grid; place-items: center; box-sizing: border-box; aspect-ratio: 1; padding: 6px; border: 1px solid var(--rule); color: var(--text); font: 600 13px/1.25 var(--font-text); text-align: center"><span>${esc(move.name)}</span></span>`;
/** Once a page: a picture that doesn't come gives its place to the frame. */
export const framed = (doc) => doc?.addEventListener?.('error', ({ target: n }) => { if (n?.classList?.contains?.('st-still') && n.dataset.lift) n.outerHTML = frame(moveFor(n.dataset.lift)); }, true);
export const stillPic = (move) => (has.has(move.id) ? `<img class="st-still" src="${esc(stillUrl(move.id))}" data-lift="${esc(move.id)}" alt="" width="480" height="480" loading="lazy" decoding="async">` : frame(move));
const FRAME = '(orientation: landscape) and (min-height: 421px), (orientation: landscape) and (pointer: fine)';
export const bigUrl = (id) => new URL(`${folder()}big/${id}-far.webp`, import.meta.url).href;
export const nearPic = (move) => (has.has(move.id) ? stillPic(move).replace('<img ', `<img srcset="${esc(stillUrl(move.id))} 480w, ${esc(bigUrl(move.id))} 960w" sizes="${FRAME.split(', ').map((m) => `${m} 22vw`).join(', ')}, 90px" style="${focusStyle(move.id)}" `) : frame(move));
