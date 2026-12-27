/**
 * The mark of a set's one cue (set-cues.js): the words light where they stand, and on him a ring closes on the spot they name and leaves a short line on the thing to keep.
 * The line and the ring are the rest's own (../wire.js, as rest-wire.js draws them), in the same light blue (--cue), so a new look for them comes to both at once. Left out is the
 * long line from the words to him: tried, and in a set it pulled the eyes across the whole screen, ran over his legs, and was louder than the number. He watches the lifter for the
 * pace, so the mark is where he looks already.
 *
 *   setRing(canvas) -> { draw(now, spot), clear() }   now: set-cues.js cueNow, null puts it out; spot: in3d.js spotNow, its points and its lines, px of the window, or null
 */
import { route, drawWire, drawLanding } from '../wire.js';
import { rgbOf } from './rest-wire.js';
import { markOf } from './set-cues.js';

export function setRing(canvas) {
  const x = canvas.getContext?.('2d'), words = document.getElementById('set-cue'); let clean = true;
  const clear = () => { if (clean) return; clean = true; words.style.removeProperty('--lit'); x?.clearRect(0, 0, canvas.width, canvas.height); };
  function draw(now, spot) {
    if (!now) return clear();
    words.style.setProperty('--lit', now.power.toFixed(2)); clean = false;
    if (!x) return;
    const box = canvas.getBoundingClientRect(), { width: W, height: H } = box, dots = Math.min(globalThis.devicePixelRatio || 1, 2), px = [W, H].map((v) => Math.round(v * dots));
    if (canvas.width !== px[0] || canvas.height !== px[1]) [canvas.width, canvas.height] = px;
    x.setTransform(dots, 0, 0, dots, 0, 0); x.clearRect(0, 0, W, H);
    if (!spot || W < 2 || now.land <= 0) return;
    const live = canvas.parentNode, unit = W / live.offsetWidth || 1, css = getComputedStyle(live), [color, edge] = ['--cue', '--shade'].map((n) => rgbOf(css.getPropertyValue(n))), on = ([p, q]) => [p - box.left, q - box.top];
    const { ring, line } = markOf(now);
    if (line > 0) for (const l of spot.line) { const way = route(l.map(on), 1); if (way.length > 1) drawWire(x, way, { color, power: line, width: 3.2 * unit, bare: Infinity, edge }); }
    for (const p of spot.at) drawLanding(x, on(p), { color, power: ring, ring: 1 - now.land, r: 5.4 * unit, bare: true });
  }
  return { draw, clear };
}
