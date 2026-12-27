/**
 * The mark of a set's one cue (set-cues.js): the words light where they stand, and on him a ring closes on the spot they name and leaves a short line on the thing to keep.
 * In its own light blue (theme.css --cue): not the red of a mistake, nor a pink that can pass for it, not the green of Go, not the white of the count. On the canvas of the rest's
 * wire, but without the long line from the words to him: tried, and in a set it pulled the eyes across the whole screen, ran over his legs, and was louder than the number. He
 * watches the lifter for the pace, so the mark is where he looks already.
 *
 *   setRing(canvas) -> { draw(now, spot), clear() }   now: set-cues.js cueNow, null puts it out; spot: in3d.js spotNow, px of the window, or null
 */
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
    const live = canvas.parentNode, unit = W / live.offsetWidth || 1, css = getComputedStyle(live), [color, night] = ['--cue', '--shade'].map((n) => rgbOf(css.getPropertyValue(n)));
    const [at, ...line] = [spot.at, ...spot.line].map(([p, q]) => [p - box.left, q - box.top]), { ring, line: whole } = markOf(now), lit = (rgb, o) => `rgba(${rgb},${o.toFixed(3)})`;
    x.lineCap = 'round';
    // a dark edge in place of a glow: light on his skin reads as color on the muscle
    if (whole > 0) for (const [w, r, style] of [[6.2, 5.9, lit(night, 0.55 * whole)], [3.2, 4.4, lit(color, whole)]]) {
      x.strokeStyle = x.fillStyle = style; x.lineWidth = (spot.bar ? w + 2 : w) * unit; x.beginPath(); x.moveTo(...line[0]); x.lineTo(...line[1]); x.stroke();
      if (!spot.bar) for (const p of line) { x.beginPath(); x.arc(...p, r * unit, 0, 7); x.fill(); } // both ends alike, as on a measure
    }
    if (ring > 0.01) { x.strokeStyle = lit(color, ring); x.lineWidth = 3 * unit; x.beginPath(); x.arc(...at, (6 + 16 * (1 - now.land)) * unit, 0, 7); x.stroke(); } // it closes on the spot and is gone: what stays is the line
  }
  return { draw, clear };
}
