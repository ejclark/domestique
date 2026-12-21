/**
 * The glance views as SVG strings, from one glance model (glance.js). Each
 * was drawn first as a sketch with the app's real chrome reserved, chosen by
 * Eric (Dec 21) after a first-glance comprehension check scored them 7 of 7:
 * - Bars (sketch E2): a time bar filling to the step's end, and a power bar
 *   that stops short of, sits in or runs past the cyan target box.
 * - Dial (F3): a needle on an arc with the target as a cyan stretch.
 * - Loop (E1): an elongated track you go round once per step ("horse track
 *   ... makes me think 'lap'"), with time and a small target bar inside.
 * Every view shows what's next and when. The picture carries the instruction;
 * words show only when m.words is on. Moving parts are set through inline
 * style (width, transform, dash), so an in-place update (svg-morph.js) lets
 * CSS glide them; every element is always drawn, so the shape never changes.
 */
import { clock } from './zones.js';

const W = 400;
const H = 560;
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

const svg = (cls, m, parts) => `<svg class="g-svg ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${m.title}. ${clock(m.leftMs)} left. ${m.say}. Target ${m.bandText}. Next: ${m.next ? m.next.text : 'finish'}.`)}">${parts.join('')}</svg>`;

/** The pillars and the words line every view shares. */
function foot(m, parts) {
  parts.push(`<text class="g-other" data-m="${m.mode === 'power' ? 'hr' : 'power'}" x="16" y="${H - 12}">${esc(m.other)}</text>`);
  parts.push(`<text class="g-rpm" x="${W - 16}" y="${H - 12}" text-anchor="end">${esc(m.rpm)}</text>`);
}

/** A next-step card at y, as wide as the view. */
function nextCard(m, y, parts, h = 96) {
  const [name, detail] = nextParts(m);
  parts.push(`<rect class="g-next" x="16" y="${y}" width="${W - 32}" height="${h}" rx="12"/>`);
  parts.push(`<text class="g-next-k" x="32" y="${y + 24}">NEXT · IN ${clock(m.leftMs)}</text>`);
  parts.push(`<text class="g-next-n" x="32" y="${y + 56}">${esc(name)}</text>`);
  parts.push(`<text class="g-next-d" x="32" y="${y + 80}">${esc(detail)}</text>`);
}

/** A bar of the coached number against its target box, x0..x1 at y, h high. */
function powerBar(m, x0, x1, y, h, parts, labels = true) {
  const w = x1 - x0;
  const px = (v) => x0 + shareOf(v, m.scale) * w;
  const bx0 = px(m.band[0]);
  const bx1 = px(m.band[1]);
  const end = m.value === null ? x0 : px(m.value);
  parts.push(`<rect class="g-ptrack" x="${x0}" y="${y}" width="${w}" height="${h}" rx="${h / 4}"/>`);
  parts.push(`<rect class="g-box" x="${f1(bx0)}" y="${y - 4}" width="${f1(Math.max(4, bx1 - bx0))}" height="${h + 8}" rx="8"/>`);
  parts.push(`<rect class="g-pfill" data-state="${m.state}" x="${x0}" y="${y + 6}" height="${h - 12}" rx="${(h - 12) / 4}" style="width:${f1(Math.max(0, end - x0))}px"/>`);
  // the arrow at the bar's end points the way to go; it fades out on target
  const dir = m.state === 'under' ? 1 : m.state === 'over' ? -1 : 0;
  parts.push(`<path class="g-arrow" data-state="${m.state}" d="M -7 -10 L 7 0 L -7 10 Z" style="transform:translate(${f1(end + 14 * (dir || 1))}px,${f1(y + h / 2)}px) scaleX(${dir || 1});opacity:${dir ? 1 : 0}"/>`);
  if (labels) {
    // edges too close to label apart get one "212–240" over the box's middle
    const tight = !m.rest && bx1 - bx0 < 44;
    parts.push(`<text class="g-edge" x="${f1(tight ? (bx0 + bx1) / 2 : bx0)}" y="${y - 10}" text-anchor="middle">${m.rest ? '' : tight ? `${m.band[0]}–${m.band[1]}` : m.band[0]}</text>`);
    parts.push(`<text class="g-edge" x="${f1(bx1)}" y="${y - 10}" text-anchor="middle">${tight ? '' : m.band[1]}</text>`);
  }
}

/** Bars (sketch E2). @param {object} m a glance model, with words */
export function barsSvg(m) {
  const p = [];
  p.push(`<text class="g-title" x="16" y="24">${esc(m.title)}</text>`);
  p.push(`<text class="g-time" x="16" y="108">${clock(m.leftMs)}<tspan class="g-time-k" dx="10">left</tspan></text>`);
  p.push(`<rect class="g-ttrack" x="16" y="126" width="${W - 32}" height="30" rx="8"/>`);
  p.push(`<rect class="g-tfill" x="16" y="126" height="30" rx="8" style="width:${f1(m.frac * (W - 32))}px"/>`);
  for (const k of [1, 2, 3]) p.push(`<line class="g-tick" x1="${f1(16 + ((W - 32) * k) / 4)}" x2="${f1(16 + ((W - 32) * k) / 4)}" y1="148" y2="156"/>`);
  p.push(`<line class="g-end" x1="${W - 16}" x2="${W - 16}" y1="120" y2="162"/>`);
  p.push(`<text class="g-small" x="16" y="178">${clock(m.stepMs - m.leftMs)} done</text>`);
  p.push(`<text class="g-end-t" x="${W - 16}" y="178" text-anchor="end">END ${clock(m.stepMs)}</text>`);
  p.push(`<text class="g-say" data-state="${m.state}" x="16" y="224">${m.words ? esc(m.say) : ''}</text>`);
  powerBar(m, 16, W - 16, 262, 64, p);
  p.push(`<text class="g-pv" data-state="${m.state}" x="28" y="304">${m.value ?? '--'} ${m.unit}</text>`);
  p.push(`<text class="g-small" x="16" y="352">${m.words ? esc(m.gap) : ''}</text>`);
  nextCard(m, 372, p);
  foot(m, p);
  return svg('g-bars', m, p);
}

/** A point on the dial's arc at a share (0 = left end, 1 = right end). */
export function dialPoint(t, r = 140, cx = 200, cy = 360) {
  const a = Math.PI * (1 - t);
  return [cx + Math.cos(a) * r, cy - Math.sin(a) * r];
}

/** Dial (sketch F3). @param {object} m a glance model, with words */
export function dialSvg(m) {
  const p = [];
  const arc = 'M 60 360 A 140 140 0 0 1 340 360';
  const t0 = shareOf(m.band[0], m.scale) * 100;
  const t1 = shareOf(m.band[1], m.scale) * 100;
  const tv = m.value === null ? 0 : shareOf(m.value, m.scale);
  p.push(`<text class="g-title" x="200" y="24" text-anchor="middle">${esc(m.title)}</text>`);
  p.push(`<text class="g-time" x="200" y="104" text-anchor="middle">${clock(m.leftMs)}<tspan class="g-time-k" dx="10">left</tspan></text>`);
  p.push(`<rect class="g-ttrack" x="16" y="122" width="${W - 32}" height="10" rx="5"/>`);
  p.push(`<rect class="g-tfill" x="16" y="122" height="10" rx="5" style="width:${f1(m.frac * (W - 32))}px"/>`);
  p.push(`<path class="g-arc" d="${arc}" pathLength="100"/>`);
  p.push(`<path class="g-arc-box" d="${arc}" pathLength="100" style="stroke-dasharray:${f1(t1 - t0)} 100;stroke-dashoffset:${f1(-t0)}"/>`);
  // the needle is yours: it swings from the centre to your number (riders read a rim marker as the target)
  p.push(`<g class="g-needle" data-state="${m.state}" style="transform:rotate(${f1(-90 + tv * 180)}deg)"><line x1="200" y1="360" x2="200" y2="236"/><circle cx="200" cy="360" r="9"/></g>`);
  for (const [v, show] of [[m.band[0], !m.rest], [m.band[1], true]]) {
    const [x, y] = dialPoint(shareOf(v, m.scale), 186);
    p.push(`<text class="g-edge" x="${f1(x)}" y="${f1(y + 4)}" text-anchor="middle">${show ? v : ''}</text>`);
  }
  p.push(`<text class="g-dv" data-state="${m.state}" x="200" y="420" text-anchor="middle">${m.value ?? '--'}<tspan class="g-du" dx="8">${m.unit}</tspan></text>`);
  p.push(`<text class="g-say" data-state="${m.state}" x="200" y="200" text-anchor="middle">${m.words ? esc(m.say) : ''}</text>`);
  nextCard(m, 430, p, 90);
  foot(m, p);
  return svg('g-dial', m, p);
}

const LOOP = { cx: 200, top: 26, a: 150, straight: 150 };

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

/** Loop (sketch E1). @param {object} m a glance model, with words */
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
  const [dx, dy] = loopPoint(m.frac);
  p.push(`<circle class="g-dot" data-state="${m.state}" r="14" cx="0" cy="0" style="transform:translate(${f1(dx)}px,${f1(dy)}px)"/>`);
  p.push(`<text class="g-title" x="${cx}" y="98" text-anchor="middle">${esc(m.title)}</text>`);
  p.push(`<text class="g-small" x="${cx}" y="120" text-anchor="middle">one lap = this ${m.rest ? 'rest' : m.kind === 'work' ? 'interval' : 'step'}</text>`);
  p.push(`<text class="g-time" x="${cx}" y="200" text-anchor="middle">${clock(m.leftMs)}</text>`);
  p.push(`<text class="g-time-k" x="${cx}" y="226" text-anchor="middle">left</text>`);
  powerBar(m, 70, 330, 272, 48, p);
  p.push(`<text class="g-lv" data-state="${m.state}" x="${cx}" y="354" text-anchor="middle">${m.value ?? '--'} ${m.unit}</text>`);
  p.push(`<text class="g-say g-say-s" data-state="${m.state}" x="${cx}" y="374" text-anchor="middle">${m.words ? esc(m.say) : ''}</text>`);
  const [name, detail] = nextParts(m);
  const ny = top + 2 * a + straight + 30;
  p.push(`<text class="g-next-line" x="${cx}" y="${ny}" text-anchor="middle">${esc(`Next in ${clock(m.leftMs)}: ${name}`)}</text>`);
  p.push(`<text class="g-next-d" x="${cx}" y="${ny + 22}" text-anchor="middle">${esc(detail)}</text>`);
  foot(m, p);
  return svg('g-loopv', m, p);
}
