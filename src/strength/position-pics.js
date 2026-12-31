/**
 * "Practice the position" where the live 3D lifter can't be, or isn't there yet: him as a still, at the end of the very step the words are about, with weights only
 * in a round that has them. Drawn beforehand by the lesson's own scene (tools/lifter3d/position-stills.mjs), so the still and the live one can't say two things.
 */
import { mirrored, roundOf, stepsOf } from './position.js';
import { wears } from './wears.js';

/** @param {{lift: string, round: number, step: number}} at */
export const stepFile = (at) => `${at.lift}-${stepsOf(at)[at.step].part}${roundOf(at).bells ? '-bells' : ''}`;
export const stepUrl = (at) => new URL(`../lifter3d/way-in/stills/${wears() === 'bare' ? 'bare/' : ''}${stepFile(at)}.webp`, import.meta.url).href;
/** One picture for both feet: the other one in front is the same picture turned round (strength-lesson.css), as the live one does it. */
export const stepPic = (at) => `<img class="st-pos-still" src="${stepUrl(at)}" data-turned="${mirrored(at)}" alt="" width="860" height="860" decoding="async">`;
