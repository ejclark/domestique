/**
 * Drawing for the clusters (clusters.js), each an SVG 412 wide that keeps
 * one shape from second to second, so an in-place update (svg-morph.js)
 * lets the needle, bars and rings glide. Folded, a cluster is one row: its
 * lead number and the one fact that goes with it. Open, it shows its
 * detail. All colour comes from classes (cluster.css), so a style pick
 * (the board's Ink, Telemetry ...) is a stylesheet, not a redraw.
 */
import { POWER_ZONES, HR_ZONES } from './zones.js';

const W = 412;
const f1 = (n) => (Math.round(n * 10) / 10).toString();
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** A folded cluster's top row: its name, where it stands in words, and a mark that says a tap opens it. */
function head(kind, label, m, h = 34) {
  return `<g class="cl-head" data-fold="${kind}">
    <rect class="cl-hit" x="0" y="0" width="${W}" height="${h}"/>
    <text class="cl-name" x="20" y="20">${label}</text>
    <path class="cl-chev" d="M 376 11 l 8 8 l 8 -8"/>
  </g>${statusText(m, W - 46, 21, 'cl-fz', 'end')}`;
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** The zone in words, and once the heart is in the last zone, how many beats are left ("Z5 · 3 to max"). */
const zoneName = (m) => (!m.nearMax ? `Z${m.zone + 1} ${esc(m.zoneName)}` : `Z${m.zone + 1} · ${m.toMax} to max`);

/**
 * Where you stand, in words, the act first: "Push +12 W · Z4", "On target · Z5"; with nothing asked, the zone and its
 * name. Asked by zone only (no band), it says that: "aim Z4, you're in Z3".
 */
function statusText(m, x, y, cls, anchor = 'start') {
  if (m.zone < 0) return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${m.lost ? 'no signal' : ''}</text>`;
  const z = `Z${m.zone + 1}`;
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
  p.push(`<text class="cl-fv" x="20" y="68">${m.value ?? '--'}<tspan class="cl-unit" dx="4">${unit}</tspan></text>`);
  facts.forEach(([k, v, u], i) => {
    const x = 188 + i * 74;
    p.push(`<text class="cl-k" x="${x}" y="42">${k}</text><text class="cl-v" x="${x}" y="68">${v ?? '--'}${u ? `<tspan class="cl-vu" dx="${u === '%' ? 1 : 3}">${u}</tspan>` : ''}</text>`);
  });
  p.push(zoneStrip(20, 86, W - 40, zones, m));
  return `<svg class="cl cl-${kind}" data-open="false" viewBox="0 0 ${W} 102" role="img" aria-label="${kind === 'hr' ? 'Heart rate' : 'Power'}: ${esc(lead)}">${p.join('')}</svg>`;
}

/** How close to the change the next step's target shows. */
const SOON_MS = 20000;
const clockText = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600); return `${h ? `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A length said plainly, so it is never read as a clock: "3 min", "30 s", "1:30". */
const span = (ms) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : ms % 60000 ? clockText(ms) : `${ms / 60000} min`);

/**
 * The step row on top of all three views: time left, a bar that fills to the step's end, and what comes next with its
 * length (Eric: the upcoming step on every view; riders, Dec 22: "How much longer?" had no answer on these screens,
 * and the ride clock was read as time left).
 * In the last seconds the small line on top gives way to the next step's target, so the change finds you ready.
 * @param {{leftMs: number, ms: number, name: string, next: {name: string, ms: number, target?: string}|null}} s
 */
export function stepSvg(s) {
  const t = clockText(s.leftMs);
  const size = t.length > 5 ? 34 : t.length > 4 ? 44 : 52;
  const next = s.next ? `Next: ${s.next.name}${/\d$/.test(s.next.name) ? ',' : ''} ${span(s.next.ms)}` : 'Next: finish';
  const done = s.ms ? Math.min(1, Math.max(0, 1 - s.leftMs / s.ms)) : 0;
  const soon = Boolean(s.next?.target) && s.leftMs <= SOON_MS;
  return `<svg class="cl cl-step" viewBox="0 0 ${W} 70" role="img" aria-label="${esc(`${t} left, ${s.name}. ${next}`)}">`
    + `<text class="st-t" x="20" y="44" style="font-size:${size}px">${t}<tspan class="cl-unit" dx="6">left</tspan></text>`
    + `<text class="st-n" data-soon="${soon}" x="${W - 20}" y="18" text-anchor="end">${esc(soon ? `then ${s.next.target}` : s.name)}</text><text class="st-next" x="${W - 20}" y="44" text-anchor="end">${esc(next)}</text>`
    + `<rect class="st-bg" x="20" y="56" width="${W - 40}" height="8" rx="4"/><rect class="st-fill" x="20" y="56" height="8" rx="4" style="width:${f1((W - 40) * done)}px"/></svg>`;
}

/** Point on the power fan: a share (0 = left end, 1 = right end) of a half circle. */
const CX = 206;
const CY = 176; // the fan's centre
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
  const p = [];
  const tv = m.smooth ? share(m.smooth / m.ftp) : 0;
  // zones are quiet and told apart by place and label; colour has two jobs: where you are (lit) and where to aim (cyan)
  POWER_ZONES.forEach((z, i) => {
    const t0 = share(z.lo);
    const t1 = share(Math.min(z.hi, FAN_MAX));
    const gap = 0.006;
    p.push(`<path class="cl-zone" data-on="${i === m.zone}" d="${arc(t0 + gap, t1 - gap, R_ZONE)}"/>`);
    const at = (t0 + t1) / 2;
    const [lx, ly] = fanPoint(at, 116);
    // the needle would cross a label close to it; the zone you're in is named in words, so that one steps aside
    p.push(`<text class="cl-zl" data-aim="${i === m.aim}" data-under="${Boolean(m.smooth) && Math.abs(at - tv) < 0.055}" x="${f1(lx)}" y="${f1(ly + 5)}" text-anchor="middle">Z${i + 1}</text>`);
  });
  // the rail: a thin track outside the fan; the watts asked for are lit like an active tab
  p.push(`<path class="cl-track" d="${arc(0, 1, R_TRACK)}"/>`);
  const tab = m.band ? [share(m.band.lo / m.ftp), share(m.band.hi / m.ftp)] : m.aim >= 0 ? [share(POWER_ZONES[m.aim].lo) + 0.004, share(Math.min(POWER_ZONES[m.aim].hi, FAN_MAX)) - 0.004] : null;
  if (tab) p.push(`<path class="cl-tab" d="${arc(tab[0], Math.max(tab[0] + 0.01, tab[1]), R_TRACK)}"/>`);
  const on = m.ask ? m.ask.state === 'on' : m.aim >= 0 && m.aim === m.zone;
  p.push(`<g class="cl-needle" data-zone="${m.zone}" style="transform:rotate(${f1(-90 + tv * 180)}deg);opacity:${m.smooth ? 1 : 0.25}"><path d="M ${CX - 6} ${CY - 94} L ${CX} ${CY - R_ZONE} L ${CX + 6} ${CY - 94} Z"/><line class="cl-link" x1="${CX}" y1="${CY - R_ZONE}" x2="${CX}" y2="${CY - R_TRACK}"/><circle class="cl-rider" data-on-aim="${on}" cx="${CX}" cy="${CY - R_TRACK}" r="8"/></g>`);
  p.push(`<text class="cl-big" x="${CX}" y="150" text-anchor="middle">${m.value ?? '--'}<tspan class="cl-unit" dx="4">W</tspan></text>`);
  // the ride's average sits right under the live watts (Eric, Dec 21: closer to the live power), same kind of number
  p.push(`<text class="cl-avg" x="${CX}" y="178" text-anchor="middle">ride avg ${m.avg ?? '--'} W</text>`);
  p.push(cornerStatus(m, act));
  // one row of one kind of number (Eric, Dec 21: % of FTP belongs here); "holds 10 min" under the watts was read as time left
  p.push(factRow([['can hold', ...hold], ['of FTP', m.pct, '%'], ...m.best.map((b) => [b.s < 60 ? `best ${b.s} s` : `best ${b.s / 60} min`, b.w, 'W'])], 20, 75, 210, 86));
  // the reserve above FTP, a thin bar under how long you could hold: full when fresh, empty when spent
  p.push(`<rect class="cl-res-bg" x="20" y="243" width="58" height="4" rx="2"/><rect class="cl-res" x="20" y="243" height="4" rx="2" style="width:${f1(58 * m.tank)}px"/>`);
  if (zones) p.push(zoneBar(m.zonesMs, 20, 272, W - 40, 'time in zones'));
  return `<svg class="cl cl-power" data-open="true" viewBox="0 0 ${W} ${zones ? 304 : 254}" role="img" aria-label="Power: ${esc(lead)}">${p.join('')}</svg>`;
}

/** The open fan's two free corners: your zone on the left, the act on the right. */
function cornerStatus(m, act) {
  const ask = m.ask ?? act;
  if (!ask && m.aim >= 0 && m.zone >= 0) return `<text class="cl-corner" x="20" y="22"></text>${statusText(m, W - 20, 22, 'cl-aimw', 'end')}`;
  return `<text class="cl-corner" x="20" y="22">${m.zone >= 0 ? `Z${m.zone + 1}` : ''}</text><text class="cl-corner cl-st" data-ask="${ask?.state ?? 'free'}" data-far="${Boolean(ask?.far)}" x="${W - 16}" y="22" text-anchor="end">${ask ? cap(ask.words) : ''}</text>`;
}

/**
 * Heart rate. Folded: "171 bpm · Z4 Threshold · 90% of max". Open: the number with % of max, beats left to max, average
 * and peak beside it, where it stands in words, then the five zones as one flat strip, the zone you're in lit, with an accent filled
 * as far through that zone as your heart is (Eric, Dec 21: "straight up heart zones"; the line over time is for the
 * after-ride read). In a rest the fourth number is how far your heart has come down since the hard part. A strap
 * that went quiet says so, with the last reading and what to check.
 * @param {object} m hrCluster @param {boolean} [open]
 * @param {{extra?: Array, zones?: boolean, act?: object|null}} [o] as powerClusterSvg
 */
export function hrClusterSvg(m, open = true, { extra, zones = true, act = null } = {}) {
  const lead = `${m.value ?? '--'} bpm${m.zone >= 0 ? ` · Z${m.zone + 1} ${esc(m.zoneName)}` : ''}${m.pctMax ? ` · ${m.pctMax}% of max` : ''}`;
  if (!open) return folded('hr', 'HEART RATE', m, 'bpm', extra ?? [['avg bpm', m.avg, ''], ['of max', m.pctMax, '%'], ['peak bpm', m.peak, '']], HR_ZONES.length, lead);
  const p = [];
  p.push(`<text class="cl-big cl-big-hr" x="16" y="84">${m.value ?? '--'}<tspan class="cl-unit" dx="4">bpm</tspan></text>`);
  p.push(factRow([['of max', m.pctMax, '%'], ['to max', m.toMax, '']], 280, 66, 18));
  p.push(factRow([['avg', m.avg, ''], m.dropped === null || m.dropped === undefined ? ['peak', m.peak, ''] : ['down', m.dropped, '']], 280, 66, 66));
  // the coach's ask for power sits on the same line when power is what it coaches: riders on this view took a calm
  // "Z3 Tempo" for "keep going" while the power below was 12 W short (Dec 22)
  if (m.zone >= 0) p.push(statusText(m, 20, 116, 'cl-sub'));
  else p.push(`<text class="cl-sub" data-near="true" x="20" y="116">${m.lost?.last ? `last ${m.lost.last} bpm, ${clockText(m.lost.sec * 1000)} ago: check the strap` : 'no heart signal: check the strap'}</text>`);
  p.push(`<text class="cl-sub cl-st" data-ask="${act?.state ?? 'free'}" data-far="${Boolean(act?.far)}" x="${W - 20}" y="116" text-anchor="end">${act && !m.ask && m.zone >= 0 ? `Power: ${act.words}` : ''}</text>`);
  // the strip: five equal steps, Z1 to Z5, quiet; yours lit and filled as far through it as you are
  const x0 = 20;
  const sw = (W - 40) / HR_ZONES.length;
  const y = 156;
  const h = 52;
  HR_ZONES.forEach((z, i) => {
    const x = x0 + i * sw;
    const on = i === m.zone;
    p.push(`<rect class="cl-seg" data-on="${on}" data-hot="${Boolean(m.hot) && i === HR_ZONES.length - 1}" x="${f1(x + 1.5)}" y="${y}" width="${f1(sw - 3)}" height="${h}" rx="6"/>`);
    // how far through your zone: a thin bar under the strip, never a fill over the label (coordinator review, Dec 22)
    if (on) p.push(`<rect class="cl-acc-bg" x="${f1(x + 1.5)}" y="${y + h + 5}" width="${f1(sw - 3)}" height="5" rx="2.5"/>`);
    p.push(`<rect class="cl-acc" x="${f1(x + 1.5)}" y="${y + h + 5}" height="5" rx="2.5" style="width:${f1(on ? Math.max(5, (sw - 3) * m.zoneFrac) : 0)}px"/>`);
    p.push(`<text class="cl-segl" data-on="${on}" data-aim="${i === m.aim}" x="${f1(x + sw / 2)}" y="${y + h / 2 + 7}" text-anchor="middle">Z${i + 1}</text>`);
  });
  // the rail above the strip, lit over the beats asked for, and your heart riding it, linked down to your zone
  const ty = y - 18;
  p.push(`<line class="cl-track" x1="${x0}" y1="${ty}" x2="${W - 20}" y2="${ty}"/>`);
  if (m.tab) p.push(`<line class="cl-tab" x1="${f1(x0 + m.tab[0] * sw + 1.5)}" y1="${ty}" x2="${f1(x0 + m.tab[1] * sw - 1.5)}" y2="${ty}"/>`);
  const on = m.ask ? m.ask.state === 'on' : m.aim >= 0 && m.aim === m.zone;
  const mx = m.zone >= 0 ? x0 + m.zone * sw + 1.5 + (sw - 3) * m.zoneFrac : x0;
  p.push(`<g class="cl-hmark" style="transform:translate(${f1(mx)}px,0px);opacity:${m.zone >= 0 ? 1 : 0}"><line class="cl-link" x1="0" y1="${ty}" x2="0" y2="${y - 3}"/><circle class="cl-rider" data-on-aim="${on}" cx="0" cy="${ty}" r="8"/></g>`);
  if (zones) p.push(zoneBar(m.zonesMs, 20, 240, W - 40, 'time in zones'));
  return `<svg class="cl cl-hr" data-open="true" data-near="${m.nearMax}" viewBox="0 0 ${W} ${zones ? 272 : 224}" role="img" aria-label="Heart rate: ${esc(lead)}">${p.join('')}</svg>`;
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

/** A thin straight strip of n zones with your place in it lit and marked, and a cyan tab over the stretch asked for. */
function zoneStrip(x, y, w, n, m, sh = 8) {
  const sw = w / n;
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(`<rect class="ov-zs" data-on="${i === m.zone}" x="${f1(x + i * sw + 1)}" y="${y}" width="${f1(sw - 2)}" height="${sh}" rx="2"/>`);
  if (m.tab) parts.push(`<line class="cl-tab ov-tab" x1="${f1(x + m.tab[0] * sw + 2)}" y1="${y - 7}" x2="${f1(x + Math.max(m.tab[0] + 0.15, m.tab[1]) * sw - 2)}" y2="${y - 7}"/>`);
  parts.push(`<rect class="ov-zm" x="${f1(m.zone >= 0 ? x + m.zone * sw + 1 + (sw - 6) * (m.zoneFrac ?? 0) : x)}" y="${y - 5}" width="4" height="${sh + 10}" rx="2" style="opacity:${m.zone >= 0 ? 1 : 0}"/>`);
  return parts.join('');
}

/**
 * Overview, a one-screen view (focus on): the four core numbers in a 2 x 2, each as big as its quarter's width
 * allows, with its label (and unit) right above it and a straight zone strip right under power and heart rate.
 * A glance is about 2 s (NHTSA's guideline for a look away), and a simple straight-bar comparison reads in under
 * 300 ms (Blascheck et al., Microsoft Research), so each number gets one strip and nothing else. The unit sits by
 * the label, so the number can take the whole width of its quarter without running past it.
 * @param {{power: object, hr: object, cells: object[], h: number}} o
 */
export function overviewSvg({ power, hr, cells, h = 520 }) {
  const p = [];
  const upper = Math.round(h * 0.58); // power and heart carry a strip and words, so they get the taller row
  const PAD = 20;
  const cell = (c, x, y, half, m, n) => {
    const chars = c.key === 'mph' ? 4 : 3;
    const size = Math.min(104, Math.floor((W / 2 - 2 * PAD) / (chars * 0.6)), Math.floor((half - (m ? 116 : 70)) / 0.74));
    const blockH = 16 + 10 + size * 0.73 + (m ? 64 : c.missing ? 28 : 0);
    const top = y + (half - blockH) / 2;
    const base = top + 26 + size * 0.73;
    p.push(`<text class="cl-k ov-k" x="${x + PAD}" y="${f1(top + 14)}">${c.label}<tspan class="ov-u" dx="8">${c.unit}</tspan></text>`);
    p.push(`<text class="ov-v" data-missing="${Boolean(c.missing)}" x="${x + PAD}" y="${f1(base)}" style="font-size:${size}px">${c.text}</text>`);
    if (c.missing) p.push(`<text class="cl-miss ov-miss" x="${x + PAD}" y="${f1(base + 26)}">${c.missing}</text>`);
    if (m) {
      p.push(zoneStrip(x + PAD, base + 22, W / 2 - 2 * PAD, n, m, 14));
      // the act on its own line, large; the zone rides beside it, small
      const words = m.zone < 0 ? '' : m.ask ? cap(m.ask.words) : zoneName(m);
      p.push(`<text class="ov-z cl-st" data-ask="${m.ask?.state ?? 'free'}" data-far="${Boolean(m.ask?.far)}" data-near="${Boolean(m.warn)}" x="${x + PAD}" y="${f1(base + 64)}">${words}${m.ask ? `<tspan class="ov-z2" dx="8">Z${m.zone + 1}</tspan>` : ''}</text>`);
    }
  };
  const pick = (k) => cells.find((c) => c.key === k);
  cell(pick('power'), 0, 0, upper, power, POWER_ZONES.length);
  cell(pick('hr'), W / 2, 0, upper, hr, HR_ZONES.length);
  cell(pick('rpm'), 0, upper, h - upper);
  cell(pick('mph'), W / 2, upper, h - upper);
  p.push(`<line class="ov-rule" x1="${W / 2}" y1="16" x2="${W / 2}" y2="${h - 16}"/><line class="ov-rule" x1="16" y1="${upper}" x2="${W - 16}" y2="${upper}"/>`);
  return `<svg class="cl ov" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(cells.map((c) => `${c.label} ${c.text} ${c.unit}`).join('; '))}">${p.join('')}</svg>`;
}
