/**
 * The light of a set's one cue (set-cues.js): from under its words to the spot on him they name, where a ring closes as he comes to it, then gone. The same light as in the
 * rest before it (rest-wire.js), on the same canvas, but thinner and dimmer: in a set the number is the loudest thing on the screen.
 *
 *   setWire(canvas) -> { draw(now, spot), clear() }   now: set-cues.js cueNow, null puts it out; spot: in3d.js spotNow, px of the window, or null
 */
import { route, drawWire, drawLanding } from '../wire.js';
import { rgbOf } from './rest-wire.js';

/** How much of the rest's light a set gets. */
export const QUIET = 0.62;

/** Under the words, along to where the spot is not far, then to it. Level for as long as it can be, so it reads as an underline that goes on. @returns {number[][]} */
export function wayTo({ left, end, base, spot, unit }) {
  const down = Math.abs(spot[1] - base), bend = Math.max(end + 14 * unit, spot[0] - Math.max(24 * unit, down * 0.9));
  return [[left, base], [bend, base], spot];
}

export function setWire(canvas) {
  const x = canvas.getContext?.('2d'), words = document.getElementById('set-cue'); let clean = true;
  const clear = () => { if (clean) return; clean = true; words.style.removeProperty('--lit'); x?.clearRect(0, 0, canvas.width, canvas.height); };
  function draw(now, spot) {
    if (!now) return clear();
    words.style.setProperty('--lit', now.power.toFixed(2)); clean = false;
    if (!x) return;
    const box = canvas.getBoundingClientRect(), { width: W, height: H } = box, dots = Math.min(globalThis.devicePixelRatio || 1, 1.5), px = [W, H].map((v) => Math.round(v * dots));
    if (canvas.width !== px[0] || canvas.height !== px[1]) [canvas.width, canvas.height] = px;
    x.setTransform(dots, 0, 0, dots, 0, 0); x.clearRect(0, 0, W, H);
    if (!spot || W < 2) return;
    const live = canvas.parentNode, unit = W / live.offsetWidth || 1, color = rgbOf(getComputedStyle(live).getPropertyValue('--wire')), said = document.createRange(); said.selectNodeContents(words);
    const w = said.getBoundingClientRect(), on = ([a, b]) => [a - box.left, b - box.top], [left, end, base] = [w.left - box.left, w.right - box.left, w.bottom - box.top + 5 * unit], at = on(spot.at), power = now.power * QUIET;
    const way = route(wayTo({ left, end, base, spot: at, unit }), 12 * unit);
    drawWire(x, way, { color, power, width: 2.4 * unit, to: way.length * now.way });
    if (now.land > 0) { const mark = route(spot.line.map(on), 1); drawWire(x, mark, { color, power: power * now.land, width: 3 * unit, to: mark.length * now.land }); drawLanding(x, at, { color, power: now.land * power, ring: 1 - now.land, r: 4.4 * unit }); }
  }
  return { draw, clear };
}
