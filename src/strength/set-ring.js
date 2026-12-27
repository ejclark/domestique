/**
 * The mark of a set's one cue (set-cues.js): the words light where they stand, and on him a ring closes on the spot they name and a short line draws the thing to keep.
 * In the pink of the rest before it (rest-wire.js), on the same canvas, but without the long line from the words to him: tried, and in a set it pulled the eyes across the
 * whole screen, ran over his legs, and was louder than the number. He watches the lifter for the pace, so the mark is where he looks already.
 *
 *   setRing(canvas) -> { draw(now, spot), clear() }   now: set-cues.js cueNow, null puts it out; spot: in3d.js spotNow, px of the window, or null
 */
import { rgbOf } from './rest-wire.js';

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
    const live = canvas.parentNode, unit = W / live.offsetWidth || 1, css = getComputedStyle(live), [color, night] = ['--wire', '--shade'].map((n) => rgbOf(css.getPropertyValue(n)));
    const [at, a, b] = [spot.at, ...spot.line].map(([p, q]) => [p - box.left, q - box.top]), to = [0, 1].map((i) => a[i] + (b[i] - a[i]) * now.land), lit = (rgb, o) => `rgba(${rgb},${(o * now.power).toFixed(3)})`;
    x.lineCap = 'round';
    for (const [w, style] of [[6.4, lit(night, 0.55)], [3.4, lit(color, 1)]]) { x.strokeStyle = style; x.lineWidth = w * unit; x.beginPath(); x.moveTo(...a); x.lineTo(...to); x.stroke(); } // a dark edge in place of a glow: light on his skin reads as color on the muscle
    const r = (6.5 + 26 * (1 - now.land)) * unit;
    for (const [w, style] of [[5, lit(night, 0.55 * now.land)], [2.6, lit(color, now.land)]]) { x.strokeStyle = style; x.lineWidth = w * unit; x.beginPath(); x.arc(...at, r, 0, 7); x.stroke(); }
    if (now.land > 0.6) { x.fillStyle = lit(color.map((c) => Math.round(c + (255 - c) * 0.7)), (now.land - 0.6) / 0.4); x.beginPath(); x.arc(...at, 3 * unit, 0, 7); x.fill(); }
  }
  return { draw, clear };
}
