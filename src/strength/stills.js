/**
 * The 3D lifter as a still picture, where nothing moves: the start page's lift cards and the body page. The same man, from the same side as in a set, at the
 * far end of the rep, drawn beforehand (tools/lifter3d/stills.mjs), so a page of lifts costs a few kilobytes each and no 3D. No words and no arrow: a
 * card says which lift it is, and how it is done stands on the how-to sheet, which keeps its drawings until the working muscle reads as clearly on him.
 *
 *   stillPic(move)the picture, or the drawing for a lift that isn't in 3D
 *   flat(move)     the drawing: also what takes the picture's place when it can't be fetched (technique-ui.js, wireTechnique)
 */
import { MOVED } from './in3d.js';
import { cardSvg, repBox, esc } from './card.js';

const has = new Set(MOVED);
export const hasStill = (id) => has.has(id);
export const stillUrl = (id) => new URL(`../lifter3d/stills/${id}-far.webp`, import.meta.url).href;
export const flat = (move) => cardSvg(move, 1, { mode: 'demo', clean: true, box: repBox(move) });
export const stillPic = (move) => (has.has(move.id) ? `<img class="st-still" src="${esc(stillUrl(move.id))}" data-lift="${esc(move.id)}" alt="" width="480" height="480" loading="lazy" decoding="async">` : flat(move));
