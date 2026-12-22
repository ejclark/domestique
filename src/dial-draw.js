/**
 * Dial's drawing: one gauge, as big as the screen is wide, for the number the coach is coaching. The gauge is the
 * Power view's own (gaugeFan in cluster-draw.js), so the two can't drift apart: the tapered needle, the quiet zones, the
 * cyan stretch (Eric, Dec 22: "a long, elongated triangular shape. To give it more granular definition"). Round it,
 * what Dial has always had: the time left, big, what comes next, and the other two numbers small.
 *
 * Its scale is the whole range of zones, not zoomed on the step as it was, so the gap in watts or beats is said in words
 * under the number, and the two edges asked for are named on the rail.
 */
import { W, CX, CY, f1, cap, clockText, span, fanPoint, fanShare, gaugeFan, statusText, esc } from './cluster-draw.js';

/** The room above the fan's centre: its rail, the rider's dot and the edge numbers outside it. */
const ABOVE = 198;
/** Heights: the clock with its bar; the gauge, with its words under the centre line, where a needle lying flat can't
 * cross them; the card for what is next; the foot. */
const CLOCK_H = 102;
const GAUGE_H = ABOVE + 34;
const CARD_H = 72;
const FOOT_H = 30;
/** Dial with everything on it; with less room its clock and next step move to the step row the other views use. */
export const DIAL_FULL = CLOCK_H + GAUGE_H + CARD_H + FOOT_H + 8;
export const DIAL_SHORT = GAUGE_H + FOOT_H + 6;

/** The edges asked for, named outside the rail; two too close to tell apart share one label. A rest's floor has no name. */
function edges(m) {
  const at = (t) => { const [x, y] = fanPoint(t, 188); return `x="${f1(Math.min(W - 24, Math.max(24, x)))}" y="${f1(y + 5)}" text-anchor="middle"`; };
  if (!m.band) return `<text class="dl-edge" ${at(0)}></text><text class="dl-edge" ${at(1)}></text>`;
  const { lo, hi } = m.band;
  const [t0, t1] = [fanShare(m, lo), fanShare(m, hi)];
  const tight = lo > 0 && (t1 - t0) * Math.PI * 188 < 36;
  return `<text class="dl-edge" ${at(tight ? (t0 + t1) / 2 : t0)}>${tight ? `${lo}\u2013${hi}` : lo || ''}</text><text class="dl-edge" ${at(t1)}>${tight ? '' : hi}</text>`;
}

/** The clock on top: the step's name, the time left as the biggest thing on screen, a bar that fills to the step's end. */
function clockBlock(s) {
  const t = clockText(s.leftMs);
  const done = s.ms ? Math.min(1, Math.max(0, 1 - s.leftMs / s.ms)) : 0;
  return `<text class="st-n" x="${CX}" y="14" text-anchor="middle">${esc(s.name)}</text>`
    + `<text class="st-t" x="${CX}" y="80" text-anchor="middle" style="font-size:${t.length > 5 ? 60 : 78}px">${t}<tspan class="cl-unit" dx="8">left</tspan></text>`
    + `<rect class="st-bg" x="20" y="92" width="${W - 40}" height="8" rx="4"/><rect class="st-fill" x="20" y="92" height="8" rx="4" style="width:${f1((W - 40) * done)}px"/>`;
}

/** What comes next, in the plan's cyan. */
function nextCard(s, y) {
  const n = s.next;
  return `<rect class="dl-next" x="20" y="${f1(y)}" width="${W - 40}" height="${CARD_H}" rx="12"/>`
    + `<text class="dl-next-k" x="34" y="${f1(y + 20)}">NEXT \u00b7 IN ${clockText(s.leftMs)}</text>`
    + `<text class="dl-next-n" x="34" y="${f1(y + 44)}">${esc(n ? cap(n.name) : 'Finish')}</text>`
    + `<text class="dl-next-d" x="34" y="${f1(y + 64)}">${esc(n ? `${span(n.ms)}${n.target ? `${n.target.startsWith('under') ? ' ' : ' at '}${n.target}` : ''}` : 'last step')}</text>`;
}

/**
 * @param {object} m the coached number's cluster (powerCluster or hrCluster)
 * @param {{facts?: object|null, other: {text: string, rpm: string}, h?: number}} o facts: stepFacts(), or null when the
 *   step row has them or the ride has no steps; other: the two numbers at the foot; h: the height to fill, in units of
 *   which the width is 412
 */
export function dialClusterSvg(m, { facts = null, other, h = 0 }) {
  const need = facts ? DIAL_FULL : DIAL_SHORT;
  const H = Math.max(need, Math.min(h, need + 60));
  const gap = (H - need) / (facts ? 3 : 2); // room to spare goes between the parts, never into stretching one
  const top = facts ? CLOCK_H + gap : 0;
  const unit = m.kind === 'hr' ? 'bpm' : 'W';
  const p = [facts ? clockBlock(facts) : ''];
  p.push(`<g transform="translate(0 ${f1(top + ABOVE - CY)})">${gaugeFan(m)}${edges(m)}`
    + `<text class="cl-big dl-big" x="${CX}" y="${CY - 22}" text-anchor="middle">${m.value ?? '--'}<tspan class="cl-unit" dx="4">${unit}</tspan></text>`
    + `${m.zone < 0 ? `<text class="cl-st dl-act" data-ask="free" data-far="true" data-near="false" x="${CX}" y="${CY + 25}" text-anchor="middle">${m.kind === 'hr' ? 'no heart signal' : ''}</text>` : statusText(m, CX, CY + 25, 'dl-act', 'middle')}</g>`);
  if (facts) p.push(nextCard(facts, top + GAUGE_H + gap));
  p.push(`<text class="dl-other" x="20" y="${f1(H - 8)}">${esc(other.text)}</text><text class="dl-other" x="${W - 20}" y="${f1(H - 8)}" text-anchor="end">${esc(other.rpm)}</text>`);
  const words = m.ask ? `. ${cap(m.ask.words)}` : '';
  return `<svg class="cl cl-dial" viewBox="0 0 ${W} ${f1(H)}" role="img" aria-label="${esc(`${m.value ?? '--'} ${unit}${m.zone >= 0 ? `, Z${m.zone + 1}` : ''}${words}${facts ? `. ${clockText(facts.leftMs)} left` : ''}`)}">${p.join('')}</svg>`;
}
