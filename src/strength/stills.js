/**
 * The 3D lifter as a still picture, where nothing moves: the start page's lift cards and the body page. The same man, from the same side as in a set, at the
 * far end of the rep, drawn beforehand (tools/lifter3d/stills.mjs), so a page of lifts costs a few kilobytes each and no 3D. No words and no arrow: a
 * card says which lift it is, and how it is done stands on the how-to sheet, which keeps its drawings until the working muscle reads as clearly on him.
 *
 *   stillPic(move)the picture, or the drawing for a lift that isn't in 3D
 *   nearPic(move)  the same picture where it stands large (the finish page): twice the dots for a screen that shows them, and looked at closer (still-focus.js)
 *   flat(move)     the drawing: also what takes the picture's place when it can't be fetched (technique-ui.js, wireTechnique)
 */
import { MOVED } from './in3d.js';
import { wears } from './wears.js';
import { cardSvg, repBox, esc } from './card.js';
import { focusStyle } from './still-focus.js';

const has = new Set(MOVED);
export const hasStill = (id) => has.has(id);
/** The pictures of him in what they chose (wears.js): the tank's lie here, the bare ones one folder down. */
const folder = () => `../lifter3d/stills/${wears() === 'bare' ? 'bare/' : ''}`;
export const stillUrl = (id) => new URL(`${folder()}${id}-far.webp`, import.meta.url).href;
export const flat = (move) => cardSvg(move, 1, { mode: 'demo', clean: true, box: repBox(move) });
export const stillPic = (move) => (has.has(move.id) ? `<img class="st-still" src="${esc(stillUrl(move.id))}" data-lift="${esc(move.id)}" alt="" width="480" height="480" loading="lazy" decoding="async">` : flat(move));
const FRAME = '(orientation: landscape) and (min-height: 421px), (orientation: landscape) and (pointer: fine)';
export const bigUrl = (id) => new URL(`${folder()}big/${id}-far.webp`, import.meta.url).href;
export const nearPic = (move) => (has.has(move.id) ? stillPic(move).replace('<img ', `<img srcset="${esc(stillUrl(move.id))} 480w, ${esc(bigUrl(move.id))} 960w" sizes="${FRAME.split(', ').map((m) => `${m} 22vw`).join(', ')}, 90px" style="${focusStyle(move.id)}" `) : flat(move));
