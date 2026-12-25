/**
 * Drawing for the clusters (clusters.js), each an SVG 412 wide that keeps
 * one shape from second to second, so an in-place update (svg-morph.js)
 * lets the needle, bars and rings glide. Folded, a cluster is one row: its
 * lead number and the one fact that goes with it. Open, it shows its
 * detail. All colour comes from classes (cluster.css), so a style pick
 * (the board's Ink, Telemetry ...) is a stylesheet, not a redraw.
 */
import { POWER_ZONES, HR_ZONES } from './zones.js';
import { ICONS, ICON_OF } from './icons.js';

export const W = 412;
export const f1 = (n) => (Math.round(n * 10) / 10).toString();
export const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** A folded cluster's top row: its name, where it stands in words, and a mark that says a tap opens it. */
function head(kind, label, m, h = 34) {
  return `<g class="cl-head" data-fold="${kind}">
    <rect class="cl-hit" x="0" y="0" width="${W}" height="${h}"/>
    <text class="cl-name" x="20" y="20">${label}</text>
    <path class="cl-chev" d="M 376 11 l 8 8 l 8 -8"/>
  </g>${statusText(m, W - 46, 21, 'cl-fz', 'end')}`;
}

/** The heart beats on through a pause, so its big number keeps its colour while the rest goes grey (paused.css). */
const LIVE = (m) => (m.kind === 'hr' ? ' hr-live' : '');

export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** The zone in words, and once the heart is in the last zone, how many beats are left ("Z5 · 3 to max"). */
const zoneName = (m) => (!m.nearMax ? `Z${m.zone + 1} ${esc(m.zoneName)}` : `Z${m.zone + 1} · ${m.toMax} to max`);

/**
 * Where you stand, in words, the act first: "Push +12 W · Z4", "On target · Z5"; with nothing asked, the zone and its
 * name. Asked by zone only (no band), it says that: "aim Z4, you're in Z3". Paused, nothing is asked: the zone alone.
 */
export function statusText(m, x, y, cls, anchor = 'start') {
  if (m.zone < 0) return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${m.lost ? 'no signal' : ''}</text>`;
  const z = `Z${m.zone + 1}`;
  if (m.held) return `<text class="${cls} cl-st" data-ask="free" data-far="false" data-near="${Boolean(m.warn)}" x="${x}" y="${y}" text-anchor="${anchor}">${zoneName(m)}</text>`;
  const words = m.ask ? `${cap(m.ask.words)} · ${z}` : m.aim < 0 ? zoneName(m) : m.aim === m.zone ? `in your zone, ${z}` : `aim Z${m.aim + 1}, you're in ${z}`;
  const state = m.ask?.state ?? (m.aim < 0 ? 'free' : m.aim === m.zone ? 'on' : 'off');
  return `<text class="${cls} cl-st" data-ask="${state}" data-far="${Boolean(m.ask?.far)}" data-near="${Boolean(m.warn)}" x="${x}" y="${y}" text-anchor="${anchor}">${words}</text>`;
}

/** Time in each zone as one bar of quiet greys, darker to lighter by zone, each part labelled by its zone when wide enough. */
function zoneBar(ms, x, y, w, label) { // y: the label's baseline; the bar ends 26 under it
  const total = ms.reduce((a, b) => a + b, 0);
  let bx = x;
  const parts = ms.map((v, i) => {
    const pw = total ? (v / total) * w : 0;
    const r = `<rect class="cl-tz" data-z="${i}" x="${f1(bx)}" y="${y + 8}" width="${f1(pw)}" height="18"/>${pw > 22 ? `<text class="cl-tzl" x="${f1(bx + pw / 2)}" y="${y + 21}" text-anchor="middle">Z${i + 1}</text>` : ''}`;
    bx += pw;
    return r;
  });
  return `<text class="cl-k" x="${x}" y="${y}">${label}</text>${parts.join('')}`;
}

/**
 * A folded cluster in raw form (Eric, Dec 22: folded, "closer to the raw data form", so he still sees the
 * wattage): the lead number large, three facts label over number, and a thin zone strip with the stretch asked for
 * (cyan tab) and where you are (lit, with a marker), so where you should be stays visible when folded.
 */
function folded(kind, label, m, unit, facts, zones, lead) {
  const p = [head(kind, label, m)];
  p.push(`<text class="cl-fv${LIVE(m)}" x="20" y="68">${m.value ?? '--'}<tspan class="cl-unit" dx="4">${unit}</tspan></text>`);
  facts.forEach(([k, v, u], i) => {
    const x = 188 + i * 74;
    p.push(`<text class="cl-k" x="${x}" y="42">${k}</text><text class="cl-v" x="${x}" y="68">${v ?? '--'}${u ? `<tspan class="cl-vu" dx="${u === '%' ? 1 : 3}">${u}</tspan>` : ''}</text>`);
  });
  p.push(zoneStrip(20, 86, W - 40, zones, m));
  return `<svg class="cl cl-${kind}" data-open="false" viewBox="0 0 ${W} 102" role="img" aria-label="${kind === 'hr' ? 'Heart rate' : 'Power'}: ${esc(lead)}">${p.join('')}</svg>`;
}

/** How close to the change the next step's target shows. */
const SOON_MS = 20000;
export const clockText = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600); return `${h ? `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A length said plainly, so it is never read as a clock: "3 min", "30 s", "1:30". */
export const span = (ms) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : ms % 60000 ? clockText(ms) : `${ms / 60000} min`);

/**
 * The step row on top of all three views: time left, a bar that fills to the step's end, and what comes next with its
 * length (Eric: the upcoming step on every view; riders, Dec 22: "How much longer?" had no answer on these screens,
 * and the ride clock was read as time left).
 * Both steps give their target: a view that never said the watts to hold, now or next, sent its rider to another view to find
 * them (critics, ADR 0094). In the last seconds the next line lights, so the change finds you ready.
 * @param {{leftMs: number, ms: number, name: string, target?: string, next: {name: string, ms: number, kind?: string, target?: string}|null}} s
 */
export function stepSvg(s) {
  const t = clockText(s.leftMs);
  const size = t.length > 5 ? 34 : t.length > 4 ? 44 : 52;
  const to = s.next?.kind !== 'rest' && s.next?.target; // a rest is a rest; an effort is its number
  const next = s.next ? `Next: ${to || s.next.name}${to || /\d$/.test(s.next.name) ? ',' : ''} ${span(s.next.ms)}` : 'Next: finish';
  const done = s.ms ? Math.min(1, Math.max(0, 1 - s.leftMs / s.ms)) : 0;
  const soon = Boolean(s.next?.target) && s.leftMs <= SOON_MS;
  return `<svg class="cl cl-step" viewBox="0 0 ${W} 70" role="img" aria-label="${esc(`${t} left, ${s.name}${s.target ? `, ${s.target}` : ''}. ${next}`)}">`
    + `<text class="st-t" x="20" y="44" style="font-size:${size}px">${t}<tspan class="cl-unit" dx="6">left</tspan></text>`
    + `<text class="st-n" x="${W - 20}" y="18" text-anchor="end">${esc(s.name)}${s.target ? `<tspan class="st-to" dx="8">${esc(s.target)}</tspan>` : ''}</text><text class="st-next" data-soon="${soon}" x="${W - 20}" y="44" text-anchor="end">${esc(next)}</text>`
    + `<rect class="st-bg" x="20" y="56" width="${W - 40}" height="8" rx="4"/><rect class="st-fill" x="20" y="56" height="8" rx="4" style="width:${f1((W - 40) * done)}px"/></svg>`;
}

/** Heights of the two parts Dial and Overview share: the clock with its bar, and the card for what is next. */
export const CLOCK_H = 102;
export const CARD_H = 72;

/** The clock on top: the step's name, the time left as the biggest thing on screen, a bar that fills to the step's end. */
export function clockBlock(s) {
  const t = clockText(s.leftMs);
  const done = s.ms ? Math.min(1, Math.max(0, 1 - s.leftMs / s.ms)) : 0;
  return `<text class="st-n" x="${CX}" y="14" text-anchor="middle">${esc(s.name)}</text>`
    + `<text class="st-t" x="${CX}" y="80" text-anchor="middle" style="font-size:${t.length > 5 ? 60 : 78}px">${t}<tspan class="cl-unit" dx="8">left</tspan></text>`
    + `<rect class="st-bg" x="20" y="92" width="${W - 40}" height="8" rx="4"/><rect class="st-fill" x="20" y="92" height="8" rx="4" style="width:${f1((W - 40) * done)}px"/>`;
}

/** What comes next, in the plan's cyan. */
export function nextCard(s, y) {
  const n = s.next;
  return `<rect class="dl-next" x="20" y="${f1(y)}" width="${W - 40}" height="${CARD_H}" rx="12"/>`
    + `<text class="dl-next-k" x="34" y="${f1(y + 20)}">NEXT \u00b7 IN ${clockText(s.leftMs)}</text>`
    + `<text class="dl-next-n" x="34" y="${f1(y + 44)}">${esc(n ? cap(n.name) : 'Finish')}</text>`
    + `<text class="dl-next-d" x="34" y="${f1(y + 64)}">${esc(n ? `${span(n.ms)}${n.target ? `${n.target.startsWith('under') ? ' ' : ' at '}${n.target}` : ''}` : 'last step')}</text>`;
}

/** Point on the power fan: a share (0 = left end, 1 = right end) of a half circle. */
export const CX = 206;
export const CY = 176; // the fan's centre
const R_ZONE = 142;
const R_TRACK = 164;
export function fanPoint(t, r, cx = CX, cy = CY) {
  const a = Math.PI * (1 - t);
  return [cx + Math.cos(a) * r, cy - Math.sin(a) * r];
}
const FAN_MAX = 1.6; // the fan spans 0 to 160% of FTP
const share = (frac) => Math.min(1, Math.max(0, frac / FAN_MAX));

function arc(t0, t1, r) {
  const [x0, y0] = fanPoint(t0, r);
  const [x1, y1] = fanPoint(t1, r);
  return `M ${f1(x0)} ${f1(y0)} A ${r} ${r} 0 0 1 ${f1(x1)} ${f1(y1)}`;
}

/** What a gauge fan needs from each number: its zones, the rider's own anchor, and where a share of it sits (0 to 1). */
const FANS = {
  power: { zones: POWER_ZONES, anchor: (m) => m.ftp, at: share },
  hr: { zones: HR_ZONES, anchor: (m) => m.maxHr, at: (frac) => Math.min(1, Math.max(0, (frac - 0.5) / 0.5)) }, // half of max to max
};

/** Where a reading sits on its number's fan, 0 at the left end to 1 at the right. @param {object} m a cluster @param {number} v watts or bpm */
export const fanShare = (m, v) => FANS[m.kind].at(v / FANS[m.kind].anchor(m));

/**
 * The one gauge every ride view uses (Power, Heart rate, Dial; ADR 0050): the number's zones as a fan of quiet segments, yours lit, with a long tapered needle
 * at your number and, on a thin rail outside it, a rider dot over the cyan stretch asked for. The number at its heart is
 * the caller's to draw. Power runs to 160% of FTP in seven zones, heart rate from half of max to max in five.
 * @param {object} m powerCluster or hrCluster
 */
export function gaugeFan(m) {
  const { zones, at } = FANS[m.kind];
  const p = [];
  const tv = m.value ? fanShare(m, m.value) : 0;
  // zones are quiet and told apart by place and label; colour has two jobs: where you are (lit) and where to aim (cyan)
  zones.forEach((z, i) => {
    const t0 = at(z.lo);
    const t1 = at(z.hi);
    const gap = 0.006;
    p.push(`<path class="cl-zone" data-on="${i === m.zone}" data-hot="${Boolean(m.hot) && i === zones.length - 1}" d="${arc(t0 + gap, t1 - gap, R_ZONE)}"/>`);
    const mid = (t0 + t1) / 2;
    const [lx, ly] = fanPoint(mid, 116);
    // the needle would cross a label close to it; the zone you're in is named in words, so that one steps aside
    p.push(`<text class="cl-zl" data-aim="${i === m.aim}" data-under="${Boolean(m.value) && Math.abs(mid - tv) < 0.055}" x="${f1(lx)}" y="${f1(ly + 5)}" text-anchor="middle">Z${i + 1}</text>`);
  });
  // the rail: a thin track outside the fan; the stretch asked for is lit like an active tab
  p.push(`<path class="cl-track" d="${arc(0, 1, R_TRACK)}"/>`);
  const tab = m.band ? [fanShare(m, m.band.lo), fanShare(m, m.band.hi)] : m.aim >= 0 ? [at(zones[m.aim].lo) + 0.004, at(zones[m.aim].hi) - 0.004] : null;
  if (tab) p.push(`<path class="cl-tab" d="${arc(tab[0], Math.max(tab[0] + 0.01, tab[1]), R_TRACK)}"/>`);
  const on = m.ask ? m.ask.state === 'on' : !m.held && m.aim >= 0 && m.aim === m.zone;
  p.push(`<g class="cl-needle" data-zone="${m.zone}" style="transform:rotate(${f1(-90 + tv * 180)}deg);opacity:${m.value ? 1 : 0.25}"><path d="M ${CX - 6} ${CY - 94} L ${CX} ${CY - R_ZONE} L ${CX + 6} ${CY - 94} Z"/><line class="cl-link" x1="${CX}" y1="${CY - R_ZONE}" x2="${CX}" y2="${CY - R_TRACK}"/><circle class="cl-rider" data-on-aim="${on}" cx="${CX}" cy="${CY - R_TRACK}" r="8"/></g>`);
  return p.join('');
}

/** A row of label-over-number cells; a cell is [label, value, unit]. */
function factRow(cells, x0, gap, y, first = gap) {
  return cells.map(([k, v, u], i) => {
    const x = x0 + (i ? first + (i - 1) * gap : 0);
    return `<text class="cl-k" x="${x}" y="${y}">${k}</text><text class="cl-v" x="${x}" y="${y + 26}">${v ?? '--'}<tspan class="cl-vu" dx="${u === '%' ? 1 : 3}">${u}</tspan></text>`;
  }).join('');
}

/**
 * Power. Folded: "226 W · Z5 VO2 max · holds 8 min". Open: a fan of the seven zones with a needle at your power, the
 * watts asked for lit on the rail outside it, the watts and the ride's average at its heart, then one row of power
 * numbers: how long you could hold this, % of FTP, best efforts.
 * @param {object} m powerCluster @param {boolean} [open]
 * @param {{extra?: Array, zones?: boolean, act?: object|null}} [o] extra: folded, the facts beside the number; zones: open, add time in zones;
 *   act: the other number's ask, when the coach is coaching that one, so the act is always beside the biggest number
 */
export function powerClusterSvg(m, open = true, { extra, zones = true, act = null } = {}) {
  const hold = m.hold.state === 'rest' ? ['easy', ''] : [m.hold.text, m.hold.unit];
  const lead = `${m.value ?? '--'} W${m.zone >= 0 ? ` · Z${m.zone + 1} ${esc(m.zoneName)}` : ''} · ${m.hold.state === 'rest' ? 'easy' : `holds ${m.hold.text} ${m.hold.unit}`}`;
  if (!open) return folded('power', 'POWER', m, 'W', extra ?? [['avg W', m.avg, ''], ['of FTP', m.pct, '%'], ['can hold', hold[0], hold[1]]], POWER_ZONES.length, lead);
  const p = [gaugeFan(m), heart(m, `ride avg ${m.avg ?? '--'} W`), cornerStatus(m, act)];
  // one row of one kind of number (Eric, Dec 21: % of FTP belongs here); "holds 10 min" under the watts was read as time left
  p.push(factRow([['can hold', ...hold], ['of FTP', m.pct, '%'], ...m.best.map((b) => [b.s < 60 ? `best ${b.s} s` : `best ${b.s / 60} min`, b.w, 'W'])], 20, 75, 210, 86));
  // the reserve above FTP, a thin bar under how long you could hold: full when fresh, empty when spent
  p.push(`<rect class="cl-res-bg" x="20" y="243" width="58" height="4" rx="2"/><rect class="cl-res" x="20" y="243" height="4" rx="2" style="width:${f1(58 * m.tank)}px"/>`);
  if (zones) p.push(zoneBar(m.zonesMs, 20, 272, W - 40, 'time in zones'));
  return `<svg class="cl cl-power" data-open="true" viewBox="0 0 ${W} ${zones ? 304 : 254}" role="img" aria-label="Power: ${esc(lead)}">${p.join('')}</svg>`;
}

/**
 * The number at a gauge's heart, one template for every gauge (Power, Heart rate, Dial). The digits stand dead centre,
 * alone in their text: a unit after them pushed the number aside, more for "bpm" than for "W" (Eric, Dec 22: the big 183
 * "is off centered because it gets pushed by the label"). What it is, is a small heart or bolt in one fixed spot above;
 * the unit stays in the drawing's spoken label, in the line under the number and in the folded row.
 * @param {object} m its cluster @param {{cls?: string, y?: number}} [o] a size of its own, and the baseline that goes with it
 */
export function gaugeNumber(m, { cls = '', y = CY - 16 } = {}) {
  const name = ICON_OF[m.kind];
  const ico = ICONS[name].map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join('');
  return `<g class="cl-ico" data-icon="${name}" transform="translate(${CX - 15.6} ${CY - 98}) scale(1.3)">${ico}</g>`
    // letter-spacing (-2 px) is laid out after the last digit too, so the ink's middle is 1 px right of the anchor
    + `<text class="cl-big ${cls}${LIVE(m)}" x="${CX - 1}" y="${y}" text-anchor="middle">${m.value ?? '--'}</text>`;
}

/** What stands at the heart of an open gauge: the live number, and under it one line of the same kind, the ride's average. */
function heart(m, under) {
  return `${gaugeNumber(m)}<text class="cl-avg" x="${CX}" y="183" text-anchor="middle">${under}</text>`; // right under the live number (Eric, Dec 21)
}

/** An open gauge's two free corners: your zone on the left, the act on the right. */
function cornerStatus(m, act) {
  const ask = m.ask ?? act;
  // the other number's act stands beside this one, so its unit has to say whose it is: "Push +5 W", "W on target"
  const words = !ask ? '' : !m.ask && act.state === 'on' ? `${m.kind === 'hr' ? 'W' : 'bpm'} on target` : cap(ask.words);
  const zone = (t) => `<text class="cl-corner" data-near="${Boolean(m.warn)}" x="20" y="22">${t}</text>`;
  if (!ask && !m.held && m.aim >= 0 && m.zone >= 0) return `${zone('')}${statusText(m, W - 20, 22, 'cl-aimw', 'end')}`;
  return `${zone(m.zone >= 0 ? `Z${m.zone + 1}` : '')}<text class="cl-corner cl-st" data-ask="${ask?.state ?? 'free'}" data-far="${Boolean(ask?.far)}" x="${W - 16}" y="22" text-anchor="end">${words}</text>`;
}

/**
 * Heart rate. Folded: "171 bpm · Z4 Threshold · 90% of max". Open: the same gauge as power, on the five heart rate zones
 * (Eric, Dec 22: gauges have "the same exact shape, and the mechanics should be identical"; only the numbers and zones
 * differ), then one row of heart numbers: % of max, beats left to max, and the peak, or in a rest how far your heart has
 * come down since the hard part. A strap that went quiet says so in that row, with the last reading and what to check.
 * @param {object} m hrCluster @param {boolean} [open]
 * @param {{extra?: Array, zones?: boolean, act?: object|null}} [o] as powerClusterSvg
 */
export function hrClusterSvg(m, open = true, { extra, zones = true, act = null } = {}) {
  const lead = `${m.value ?? '--'} bpm${m.zone >= 0 ? ` · Z${m.zone + 1} ${esc(m.zoneName)}` : ''}${m.pctMax ? ` · ${m.pctMax}% of max` : ''}`;
  if (!open) return folded('hr', 'HEART RATE', m, 'bpm', extra ?? [['avg bpm', m.avg, ''], ['of max', m.pctMax, '%'], ['peak bpm', m.peak, '']], HR_ZONES.length, lead);
  const p = [gaugeFan(m), heart(m, `ride avg ${m.avg ?? '--'} bpm`), cornerStatus(m, act)];
  if (m.zone >= 0) p.push(factRow([['of max', m.pctMax, '%'], ['beats to max', m.toMax, ''], m.dropped === null || m.dropped === undefined ? ['peak', m.peak, 'bpm'] : ['down', m.dropped, 'bpm']], 20, 140, 210));
  else p.push(`<text class="cl-sub" data-near="true" x="20" y="232">${m.lost?.last ? `last ${m.lost.last} bpm, ${clockText(m.lost.sec * 1000)} ago: check the strap` : 'no heart signal: check the strap'}</text>`);
  if (zones) p.push(zoneBar(m.zonesMs, 20, 272, W - 40, 'time in zones'));
  return `<svg class="cl cl-hr" data-open="true" data-near="${m.nearMax}" viewBox="0 0 ${W} ${zones ? 304 : 254}" role="img" aria-label="Heart rate: ${esc(lead)}">${p.join('')}</svg>`;
}

/** The four core numbers in a row; a missing sensor says so in words. */
export function coreSvg(cells) {
  const p = [];
  cells.forEach((c, i) => {
    const x = 20 + i * 96;
    p.push(`<text class="cl-k" x="${x}" y="22">${c.label}</text>`);
    p.push(`<text class="cl-v" data-missing="${Boolean(c.missing)}" x="${x}" y="50">${c.text}<tspan class="cl-vu" dx="3">${c.unit}</tspan></text>`);
    p.push(`<text class="cl-miss" x="${x}" y="68">${c.missing ?? ''}</text>`);
  });
  return `<svg class="cl cl-core" viewBox="0 0 ${W} 76" role="img" aria-label="${esc(cells.map((c) => `${c.label} ${c.text} ${c.unit}${c.missing ? `, ${c.missing}` : ''}`).join('; '))}">${p.join('')}</svg>`;
}

/**
 * A thin straight strip of n zones with your place in it lit and marked, and a cyan tab over the stretch asked for.
 * named: each zone's name inside it, so all seven can be counted; the lit one leaves its place to the marker (the caller
 * says that zone in words).
 */
export function zoneStrip(x, y, w, n, m, sh = 8, named = false) {
  const sw = w / n;
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(`<rect class="ov-zs" data-on="${i === m.zone}" x="${f1(x + i * sw + 1)}" y="${y}" width="${f1(sw - 2)}" height="${sh}" rx="2"${named ? ' data-named="true"' : ''}/>${named ? `<text class="ov-zl" x="${f1(x + (i + 0.5) * sw)}" y="${f1(y + sh / 2 + 4.5)}" text-anchor="middle">${i === m.zone ? '' : `Z${i + 1}`}</text>` : ''}`);
  if (m.tab) parts.push(`<line class="cl-tab ov-tab" x1="${f1(x + m.tab[0] * sw + 2)}" y1="${y - 7}" x2="${f1(x + Math.max(m.tab[0] + 0.15, m.tab[1]) * sw - 2)}" y2="${y - 7}"/>`);
  parts.push(`<rect class="ov-zm" x="${f1(m.zone >= 0 ? x + m.zone * sw + 1 + (sw - 6) * (m.zoneFrac ?? 0) : x)}" y="${y - 5}" width="4" height="${sh + 10}" rx="2" style="opacity:${m.zone >= 0 ? 1 : 0}"/>`);
  return parts.join('');
}

/**
 * One number in its own box: its label (and unit) right above it, as big as the box allows, and under power and heart
 * rate a zone strip with the act in words. The unit sits by the label, so the number can take the whole width.
 * @param {object} c a coreStrip cell @param {{x: number, y: number, w: number, h: number}} box
 * @param {object|null} [m] its cluster, for the strip @param {number} [n] how many zones
 */
export function numberCell(c, { x, y, w, h }, m = null, n = 0) {
  const PAD = 20;
  const chars = c.key === 'mph' ? 4 : 3;
  const size = Math.min(104, Math.floor((w - 2 * PAD) / (chars * 0.6)), Math.floor((h - (m ? 116 : c.missing ? 70 : 42)) / 0.74));
  const blockH = 16 + 10 + size * 0.73 + (m ? 64 : c.missing ? 28 : 0);
  const top = y + (h - blockH) / 2;
  const base = top + 26 + size * 0.73;
  const p = [`<text class="cl-k ov-k" x="${x + PAD}" y="${f1(top + 14)}">${c.label}<tspan class="ov-u" dx="8">${c.unit}</tspan></text>`,
    `<text class="ov-v" data-missing="${Boolean(c.missing)}" data-lost="${Boolean(c.lost)}" x="${x + PAD}" y="${f1(base)}" style="font-size:${size}px">${c.text}</text>`];
  if (c.missing) p.push(`<text class="cl-miss ov-miss" data-lost="${Boolean(c.lost)}" x="${x + PAD}" y="${f1(base + 26)}">${c.missing}</text>`);
  if (m) {
    p.push(zoneStrip(x + PAD, base + 22, w - 2 * PAD, n, m, 14));
    // the act on its own line, large; the zone rides beside it, small
    const words = m.zone < 0 ? '' : m.ask ? cap(m.ask.words) : zoneName(m);
    p.push(`<text class="ov-z cl-st" data-ask="${m.ask?.state ?? 'free'}" data-far="${Boolean(m.ask?.far)}" data-near="${Boolean(m.warn)}" x="${x + PAD}" y="${f1(base + 64)}">${words}${m.ask ? `<tspan class="ov-z2" dx="8">Z${m.zone + 1}</tspan>` : ''}</text>`);
  }
  return p.join('');
}

/** What the words beside a number say: a lost sensor, the act (none while paused), the beats left near max, or its zone's name when wanted. */
function actWords(m, { missing = '', held = false, names = false } = {}) {
  if (missing) return missing;
  if (held) return '';
  return m.ask ? cap(m.ask.words) : m.nearMax && m.warn ? `${m.toMax} to max` : names ? esc(m.zoneName) : '';
}

/**
 * One number over its zone strip in a box of any width, for a view with a picture of its own around it (Loop: inside the
 * track): the number with its unit, the act or zone in words at the right end, the strip, and under the stretch asked for
 * its own edges. The parts are always drawn, so an in-place update glides the marker.
 * @param {object} m its cluster @param {{x: number, y: number, w: number}} box y: the number's baseline; it ends 52 under it
 * @param {{unit: string, missing?: string, held?: boolean}} o missing: what a sensor that went quiet says
 */
export function stripCell(m, { x, y, w }, { unit, missing = '', held = false }) {
  const n = FANS[m.kind].zones.length;
  const act = actWords(m, { missing, held }).replace(new RegExp(` ${unit}$`), ''); // its unit stands beside the number; "Ease to 150 W" beside a heart keeps its own
  const place = m.zone < 0 ? '' : `Z${m.zone + 1}`;
  const edges = !m.band ? '' : m.band.lo > 0 ? `${m.band.lo}\u2013${m.band.hi} ${unit}` : `under ${m.band.hi} ${unit}`;
  const half = edges.length * 4.1; // half its width at 14 px, so the words stay over the strip
  const mid = m.tab ? x + ((m.tab[0] + m.tab[1]) / 2) * (w / n) : x + w / 2;
  const said = (t) => t || '\u00a0'; // an empty text has no node, and the morph would rebuild the drawing
  return `<text class="sc-v${LIVE(m)}" data-missing="${m.value === null}" x="${x}" y="${y}">${m.value ?? '--'}<tspan class="cl-unit" dx="3">${unit}</tspan></text>`
    + `<text class="ov-wz" x="${x + w}" y="${y - 21}" text-anchor="end">${said(act ? place : '')}</text>`
    + `<text class="ov-w sc-w cl-st" data-ask="${m.ask?.state ?? 'free'}" data-far="${Boolean(m.ask?.far)}" data-near="${Boolean(m.warn || missing)}" data-long="${act.length > 11}" x="${x + w}" y="${y}" text-anchor="end">${said(act || place)}</text>`
    + zoneStrip(x, y + 18, w, n, m, 18, true)
    + `<text class="sc-aim" x="${f1(Math.min(x + w - half, Math.max(x + half, mid)))}" y="${y + 52}" text-anchor="middle">${said(edges)}</text>`;
}

/**
 * One number across the whole width, the same shape for power and heart rate: the number, its act or zone in words beside
 * it, and under both one strip of all its zones, as wide as the screen. The cadence stands beside the watts, smaller. A
 * speed worth a look (speed-moment.js) stands in the free corner over the words, and only then.
 * @param {object} c its coreStrip cell @param {object} m its cluster @param {number} n zones
 * @param {{y: number, h: number, size?: number}} box size: the most the number may grow to
 * @param {{pair?: object|null, fast?: ReturnType<import('./speed-moment.js').SpeedMoment['add']>, nudge?: boolean, held?: boolean}} [o]
 *   pair: the cadence's cell; nudge: the \u00b1 that says a tap here changes the target; held: paused, so nothing is asked; names: false
 *   on a workout, where "Recovery" beside the heart read as an order while the step said push (simulated riders, Dec 22)
 */
export function wideCell(c, m, n, { y, h, size: most = 68 }, { pair = null, fast = null, nudge = false, held = false, names = true } = {}) {
  const size = Math.min(most, Math.floor((h - 74) / 0.74));
  const top = y + (h - (26 + size * 0.73 + 42)) / 2;
  const base = top + 26 + size * 0.73;
  const place = m.zone < 0 ? '' : `Z${m.zone + 1}`;
  const act = c.lost || (m.zone < 0 && !m.ask) ? c.missing ?? '' : actWords(m, { held, names });
  const nx = c.key === 'hr' ? 120 : 106;
  const px = 18 + size * 1.98; // three digits wide, and a breath
  const p = [`<text class="cl-k ov-k" x="20" y="${f1(top + 14)}">${c.label}<tspan class="ov-u" dx="8">${c.unit}</tspan></text>`,
    nudge ? `<rect class="ov-pm" x="${nx}" y="${f1(top - 2)}" width="30" height="21" rx="7"/><text class="ov-pmt" x="${nx + 15}" y="${f1(top + 14)}" text-anchor="middle">\u00b1</text>` : '',
    `<text class="ov-v${LIVE(m)}" data-missing="${Boolean(c.missing)}" data-lost="${Boolean(c.lost)}" x="18" y="${f1(base)}" style="font-size:${size}px">${c.text}</text>`,
    pair ? `<text class="ov-v ov-pair" x="${f1(px)}" y="${f1(base)}" style="font-size:${Math.round(size * 0.46)}px">${pair.text}</text><text class="cl-k ov-u2" x="${f1(px + 1)}" y="${f1(base - size * 0.46 * 0.73 - 9)}">rpm</text>` : '',
    `<text class="ov-w cl-st" data-ask="${m.ask?.state ?? 'free'}" data-far="${Boolean(m.ask?.far)}" data-near="${Boolean(m.warn || c.lost)}" x="${W - 20}" y="${f1(base)}" text-anchor="end">${act || place}</text>`,
    `<text class="ov-wz" x="${W - 20}" y="${f1(base - 25)}" text-anchor="end">${act ? place : ''}</text>`,
    zoneStrip(20, f1(base + 20) * 1, W - 40, n, m, 18, true)];
  if (fast) p.push(`<g class="ov-fast" data-state="${fast.state}"><rect x="${W - 192}" y="${f1(top - 9)}" width="172" height="30" rx="15"/><text x="${W - 106}" y="${f1(top + 11.5)}" text-anchor="middle">${fast.mph.toFixed(1)} mph \u00b7 ${fast.state === 'best' ? 'new best' : `best ${fast.best.toFixed(1)}`}</text></g>`);
  return p.join('');
}

/**
 * Overview with no step to show (a free ride): power and cadence side by side, because the two together tell the gear
 * (Eric, Dec 22), and heart rate on its own: over them, or under them when the ride is coached by power. On a workout the steps join in (overview-steps.js).
 * A glance is about 2 s (NHTSA's guideline for a look away), and a simple straight-bar comparison reads in under
 * 300 ms (Blascheck et al., Microsoft Research), so each number gets one strip and nothing else.
 * @param {{power: object, hr: object, cells: object[], h: number, fast?: object|null, lead?: 'hr'|'power'}} o a cell left out drops out, and the rest closes up
 */
export function overviewSvg({ power, hr, cells, h = 520, fast = null, lead = 'hr' }) {
  const heartFirst = lead === 'hr';
  const upper = Math.round(h * (heartFirst ? 0.46 : 0.54));
  const pair = heartFirst ? { y: upper, h: h - upper } : { y: 0, h: upper };
  const heart = heartFirst ? { y: 0, h: upper, size: 104 } : { y: upper, h: h - upper };
  const pick = (k) => cells.find((c) => c.key === k);
  const rpm = pick('rpm');
  const split = rpm ? 246 : W;
  const p = [
    numberCell(pick('power'), { x: 0, w: split, ...pair }, power, POWER_ZONES.length),
    rpm ? numberCell(rpm, { x: split, w: W - split, ...pair }) : '',
    wideCell(pick('hr'), hr, HR_ZONES.length, heart, { fast }),
    `<line class="ov-rule" x1="16" y1="${upper}" x2="${W - 16}" y2="${upper}"/>`,
  ];
  return `<svg class="cl ov" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(cells.map((c) => `${c.label} ${c.text} ${c.unit}`).join('; '))}">${p.join('')}</svg>`;
}
