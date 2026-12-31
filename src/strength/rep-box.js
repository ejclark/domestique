/**
 * A lift framed by its whole rep, on the first screen of a phone: whatever size or shape its place has, no weight and no hand ever leaves the picture, and he is as large as that allows.
 * The arithmetic is the sheet's own (lift-phone-start.css .st-rep): here stand only the shares of the square picture it works with. All of it is of the films' camera (lifter3d/how/), never of
 * the list's stills, which stand closer: a film starts on its first picture, and nothing jumps.
 *
 *   repPic(id)      his picture at the far end of the rep, in its frame; null for a lift with none
 *   repUrl(id)      that picture's address
 *   repStyle(id)    where he is in it, over all of the rep: --l --t --r --b from the box how.mjs measures, and --low
 */
import { HOW } from '../lifter3d/how/index.js';
import { howUrl } from './how-pics.js';
import { farCard } from './card.js';
import { moveFor } from './technique.js';

/** The lowest thing that moves in the rep, a share of the picture. What only stands lower (feet, a bench's foot) may lie under the words. Measured in the films, each picture against the others. */
export const LOW = {
  'split-squat': 0.87, 'rfe-split-squat': 0.88, 'rfe-1half': 0.88, 'goblet-squat': 0.88, 'db-squat': 0.88, 'bodyweight-squat': 0.84, 'reverse-lunge': 0.91, 'leg-extension': 0.79, 'leg-curl': 0.74, 'calf-raise': 0.93, 'calf-raise-bw': 0.94,
  rdl: 0.82, 'ez-rdl': 0.84, 'sl-rdl': 0.83, 'db-hip-thrust': 0.75, 'ez-hip-thrust': 0.72, 'glute-bridge': 0.9, 'reverse-crunch': 0.93, 'dead-bug': 0.84, 'db-bench': 0.44, 'incline-press': 0.41, 'close-press': 0.63, 'floor-press': 0.72,
  'ez-floor-press': 0.88, 'push-up': 0.79, 'seated-ohp': 0.52, ohp: 0.47, 'ez-ohp': 0.47, 'lateral-raise': 0.59, 'lean-lateral-raise': 0.67, 'band-lateral-raise': 0.9, triceps: 0.43, 'skull-crusher': 0.59, kickback: 0.7, row: 0.69, 'cs-row': 0.62,
  'ez-row': 0.72, 'band-row': 0.79, 'band-pull-apart': 0.56, 'face-pull': 0.35, 'pull-up': 0.9, 'chin-up': 0.9, 'rear-delt-fly': 0.55, curl: 0.61, 'hammer-curl': 0.63, 'incline-curl': 0.71, 'preacher-curl': 0.69, 'ez-curl': 0.61, 'ez-reverse-curl': 0.61, 'band-curl': 0.87,
};
/** The box is measured on the rep's two ends; in three curls the weights swing out a little farther between them. */
const SWING = 0.03;

/** @returns {{l: number, t: number, r: number, b: number, low: number}|null} shares of the picture */
export function repBox(id) {
  const box = HOW[id]?.box; if (!box) return null;
  const [x, y, w, h] = box, cut = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  const [l, t, r, b] = [x - w / 2 - SWING / 2, y - h / 2, x + w / 2 + SWING / 2, y + h / 2].map(cut);
  return { l, t, r, b, low: Math.max(LOW[id] ?? b, cut(t + (b - t) / 2)) }; // a press moves only its upper half: half of him is the least that shows
}
export const repStyle = (id) => { const b = repBox(id); return b ? Object.entries(b).map(([k, v]) => `--${k}: ${v}`).join('; ') : ''; };
export const repUrl = (id) => howUrl(id, farCard(moveFor(id))) ?? howUrl(id, 'start');
/** @param {string} id @param {string} [name] what the browser follows it by when it grows out of its tile @param {{soon?: boolean}} [o] soon: it stands on the first screen, so it doesn't wait for the page to be laid out */
export function repPic(id, name = '', { soon = false } = {}) {
  const url = repBox(id) && repUrl(id); if (!url) return null;
  const pic = Object.assign(document.createElement('span'), { className: 'st-tile-pic st-rep' });
  pic.setAttribute('style', `${repStyle(id)}${name ? `; view-transition-name: ${name}` : ''}`);
  const img = Object.assign(document.createElement('img'), { className: 'st-still', src: url, alt: '', width: 640, height: 640 });
  Object.assign(img, { loading: soon ? 'eager' : 'lazy', decoding: 'async' }); pic.append(img);
  img.dataset.lift = id; // a picture that doesn't come gives its place to the lift's name (stills.js framed)
  return pic;
}
