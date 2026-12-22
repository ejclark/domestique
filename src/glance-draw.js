/**
 * The glance views as SVG strings, from one glance model (glance.js). Each
 * was drawn first as a sketch with the app's real chrome reserved, chosen by
 * Eric (Dec 21) after a first-glance comprehension check scored them 7 of 7:
 * - Bars (sketch E2) is drawn as the sketch itself: glance-sketch.js.
 * - Loop (E1): an elongated track you go round once per step ("horse track
 *   ... makes me think 'lap'"), with time left inside and, since Dec 22, the
 *   same zone strips as every other view under it (cluster-draw.js stripCell):
 *   its own watts bar was "less polished, lower fidelity" (Eric).
 * Every view shows what's next and when. The picture carries the instruction;
 * words show only when m.words is on. Moving parts are set through inline
 * style (width, transform, dash), so an in-place update (svg-morph.js) lets
 * CSS glide them; every element is always drawn, so the shape never changes.
 */
import { clock } from './zones.js';
import { stripCell } from './cluster-draw.js';

const W = 400;
const H = 540;
export const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f1 = (n) => (Math.round(n * 10) / 10).toString();

/** Share (0-1) of a value on the model's fixed scale. */
export function shareOf(v, [b0, b1]) {
  return Math.min(1, Math.max(0, (v - b0) / (b1 - b0)));
}

/** "Rest · 3 min under 110 W" -> ["Rest", "3 min under 110 W"]. */
function nextParts(m) {
  if (!m.next) return ['Finish', 'last step'];
  const [name, ...rest] = m.next.text.split(' · ');
  return [name, rest.join(' · ')];
}

const svg = (cls, m, parts) => `<svg class="g-svg cl ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${m.title}. ${clock(m.leftMs)} left. ${m.say}. Target ${m.bandText}. Next: ${m.next ? m.next.text : 'finish'}.`)}">${parts.join('')}</svg>`;

const LOOP = { cx: 200, top: 26, a: 150, straight: 150 };
const STRIP = { x: 84, w: 232 }; // clear of the track's inner edge down to the second strip's foot

/** A point on the loop at a share of the lap, from the finish line at the top, clockwise. */
export function loopPoint(t) {
  const { cx, top, a, straight } = LOOP;
  const per = 2 * Math.PI * a + 2 * straight;
  let s = (((t % 1) + 1) % 1) * per;
  const cyTop = top + a;
  const cyBot = cyTop + straight;
  const q = (Math.PI * a) / 2;
  if (s < q) { const ang = -Math.PI / 2 + s / a; return [cx + a * Math.cos(ang), cyTop + a * Math.sin(ang)]; }
  s -= q;
  if (s < straight) return [cx + a, cyTop + s];
  s -= straight;
  if (s < Math.PI * a) { const ang = s / a; return [cx + a * Math.cos(ang), cyBot + a * Math.sin(ang)]; }
  s -= Math.PI * a;
  if (s < straight) return [cx - a, cyBot - s];
  s -= straight;
  const ang = Math.PI + s / a;
  return [cx + a * Math.cos(ang), cyTop + a * Math.sin(ang)];
}

/** Loop (sketch E1). @param {object} m a glance model, with words and strips (cluster-views.js stripsNow) */
export function loopSvg(m) {
  const p = [];
  const { cx, top, a, straight } = LOOP;
  const d = `M ${cx} ${top} A ${a} ${a} 0 0 1 ${cx + a} ${top + a} L ${cx + a} ${top + a + straight} A ${a} ${a} 0 0 1 ${cx - a} ${top + a + straight} L ${cx - a} ${top + a} A ${a} ${a} 0 0 1 ${cx} ${top} Z`;
  p.push(`<path class="g-loop" d="${d}" pathLength="100"/>`);
  p.push(`<path class="g-loop-done" d="${d}" pathLength="100" style="stroke-dasharray:${f1(m.frac * 100)} 100"/>`);
  p.push(`<line class="g-finish" x1="${cx}" x2="${cx}" y1="${top - 16}" y2="${top + 16}"/>`);
  p.push(`<text class="g-end-t" x="${cx}" y="${top + 36}" text-anchor="middle">FINISH</text>`);
  // which way round: an arrow just past the start line, clockwise
  p.push(`<path class="g-dir" d="M ${cx + 26} ${top - 9} L ${cx + 40} ${top} L ${cx + 26} ${top + 9}"/>`);
  const [lead, other] = m.strips; // the coached number, then the other one
  const [dx, dy] = loopPoint(m.frac);
  p.push(`<circle class="g-dot" data-state="${lead.m.ask?.state ?? m.state}" r="14" cx="0" cy="0" style="transform:translate(${f1(dx)}px,${f1(dy)}px)"/>`);
  // the title's two parts on their own lines, so neither runs into the ring (Eric's Pixel 6, Dec 22: "Interval 1 of
  // 1 · 0 left after this" crossed it; the ring's inside is about 210 px wide this high)
  const [stepWords, ...after] = String(m.title ?? '').split(' · ');
  p.push(`<text class="g-title" x="${cx}" y="90" text-anchor="middle">${esc(stepWords)}</text>`);
  if (after.length) p.push(`<text class="g-small" x="${cx}" y="108" text-anchor="middle">${esc(after.join(' · '))}</text>`);
  p.push(`<text class="g-small" x="${cx}" y="${after.length ? 125 : 120}" text-anchor="middle">one lap = this ${m.rest ? 'rest' : m.kind === 'work' ? 'interval' : 'step'}</text>`);
  p.push(`<text class="g-time" x="${cx}" y="200" text-anchor="middle">${clock(m.leftMs)}</text>`);
  p.push(`<text class="g-time-k" x="${cx}" y="226" text-anchor="middle">left</text>`);
  // the coached number's strip, and the other one's under it, as wide as the straights allow; alone, it takes the middle
  p.push(stripCell(lead.m, { ...STRIP, y: other ? 268 : 300 }, lead));
  if (other) p.push(stripCell(other.m, { ...STRIP, y: 362 }, other));
  p.push(`<text class="g-say g-say-s" data-state="${m.state}" x="${cx}" y="418" text-anchor="middle">${m.words ? esc(m.say) : ''}</text>`);
  p.push(`<text class="g-rpm" x="${cx}" y="440" text-anchor="middle">${esc(m.rpm)}</text>`);
  const [name, detail] = nextParts(m);
  const ny = top + 2 * a + straight + 30;
  p.push(`<text class="g-next-line" x="${cx}" y="${ny}" text-anchor="middle">${esc(`Next in ${clock(m.leftMs)}: ${name}`)}</text>`);
  p.push(`<text class="g-next-d" x="${cx}" y="${ny + 22}" text-anchor="middle">${esc(detail)}</text>`);
  return svg('g-loopv', m, p);
}
