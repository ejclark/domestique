/**
 * Drawing for the clusters (clusters.js), each an SVG 412 wide that keeps
 * one shape from second to second, so an in-place update (svg-morph.js)
 * lets the needle, bars and rings glide. Folded, a cluster is one row: its
 * lead number and the one fact that goes with it. Open, it shows its
 * detail. All colour comes from classes (cluster.css), so a style pick
 * (the board's Ink, Telemetry ...) is a stylesheet, not a redraw.
 */
import { POWER_ZONES, HR_ZONES } from './zones.js';
import { ZONE_COLORS, HR_COLORS } from './ring.js';

const W = 412;
const f1 = (n) => (Math.round(n * 10) / 10).toString();
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const top = (ms, n = 3) => ms.map((v, i) => [v, i]).filter(([v]) => v >= 1000).sort((a, b) => b[0] - a[0]).slice(0, n);

/** The row every cluster shows on top: its name, its lead, and a fold mark that says which way a tap goes. */
function head(kind, label, lead, open, h = 56) {
  return `<g class="cl-head" data-fold="${kind}">
    <rect class="cl-hit" x="0" y="0" width="${W}" height="${h}"/>
    <text class="cl-name" x="20" y="24">${label}</text>
    <text class="cl-lead" x="20" y="48">${lead}</text>
    <path class="cl-chev" d="${open ? 'M 376 30 l 10 -10 l 10 10' : 'M 376 20 l 10 10 l 10 -10'}"/>
  </g>`;
}

/** The header's right side: where you should be against where you are, in words, so colour is never the only signal. */
function aimWords(m) {
  if (m.aim < 0 || m.zone < 0) return '';
  const inIt = m.aim === m.zone;
  return `<text class="cl-aimw" data-in="${inIt}" x="${W - 52}" y="30" text-anchor="end">${inIt ? `in your zone, Z${m.aim + 1}` : `aim Z${m.aim + 1}, you're in Z${m.zone + 1}`}</text>`;
}

/** Time in each zone as one bar of quiet greys, darker to lighter by zone, each part labelled by its zone when wide enough. */
function zoneBar(ms, x, y, w, label) {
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

/** Point on the power fan: a share (0 = left end, 1 = right end) of a half circle. */
export function fanPoint(t, r, cx = 206, cy = 250) {
  const a = Math.PI * (1 - t);
  return [cx + Math.cos(a) * r, cy - Math.sin(a) * r];
}
const FAN_MAX = 1.6; // the fan spans 0 to 160% of FTP
const share = (frac) => Math.min(1, Math.max(0, frac / FAN_MAX));

function arc(t0, t1, r, cx = 206, cy = 250) {
  const [x0, y0] = fanPoint(t0, r, cx, cy);
  const [x1, y1] = fanPoint(t1, r, cx, cy);
  return `M ${f1(x0)} ${f1(y0)} A ${r} ${r} 0 0 1 ${f1(x1)} ${f1(y1)}`;
}

/**
 * Power. Folded: "226 W · Z5 VO2 max · holds 8 min". Open: a fan of the seven zones with a needle at your
 * power (smoothed), each zone's outer rim as thick as the time spent in it; the watts and how long they hold
 * at its heart; then average and best efforts.
 */
export function powerClusterSvg(m, open = true) {
  const holdWords = m.hold.state === 'rest' ? 'easy' : `holds ${m.hold.text} ${m.hold.unit}`;
  const lead = `${m.value ?? '--'} W${m.zone >= 0 ? ` · Z${m.zone + 1} ${esc(m.zoneName)}` : ''} · ${holdWords}`;
  if (!open) return `<svg class="cl cl-power" data-open="false" viewBox="0 0 ${W} 56" role="img" aria-label="Power: ${lead}">${head('power', 'POWER', lead, false)}</svg>`;
  const p = [];
  p.push(head('power', 'POWER', '', true));
  p.push(aimWords(m));
  // zones are quiet and told apart by place and label; colour has two jobs: where you are (lit) and where to aim (cyan)
  POWER_ZONES.forEach((z, i) => {
    const t0 = share(z.lo);
    const t1 = share(Math.min(z.hi, FAN_MAX));
    const gap = 0.006;
    p.push(`<path class="cl-zone" data-on="${i === m.zone}" d="${arc(t0 + gap, t1 - gap, 150)}"/>`);
    const [lx, ly] = fanPoint((t0 + t1) / 2, 126);
    p.push(`<text class="cl-zl" data-on="${i === m.zone}" data-aim="${i === m.aim}" x="${f1(lx)}" y="${f1(ly + 4)}" text-anchor="middle">Z${i + 1}</text>`);
  });
  // the track: a thin rail outside the fan; the stretch over the zone to chase is lit like an active tab
  p.push(`<path class="cl-track" d="${arc(0, 1, 176)}"/>`);
  if (m.aim >= 0) p.push(`<path class="cl-tab" d="${arc(share(POWER_ZONES[m.aim].lo) + 0.004, share(Math.min(POWER_ZONES[m.aim].hi, FAN_MAX)) - 0.004, 176)}"/>`);
  const tv = m.smooth ? share(m.smooth / m.ftp) : 0;
  p.push(`<g class="cl-needle" data-zone="${m.zone}" style="transform:rotate(${f1(-90 + tv * 180)}deg);opacity:${m.smooth ? 1 : 0.25}"><path d="M 200 152 L 206 96 L 212 152 Z"/><line class="cl-link" x1="206" y1="96" x2="206" y2="74"/><circle class="cl-rider" data-on-aim="${m.aim >= 0 && m.aim === m.zone}" cx="206" cy="74" r="8"/></g>`);
  p.push(`<text class="cl-big" x="206" y="222" text-anchor="middle">${m.value ?? '--'}<tspan class="cl-unit" dx="4">W</tspan></text>`);
  // the ride's average sits right under the live watts (Eric, Dec 21: closer to the live power), same kind of number
  p.push(`<text class="cl-avg" x="206" y="250" text-anchor="middle">avg ${m.avg ?? '--'} W</text>`);
  // the beating dot sits just left of the words, wherever their length puts them
  const hx = 206 - (holdWords.length * 9.4) / 2;
  p.push(`<circle class="cl-beat" data-state="${m.hold.state}" cx="${f1(hx - 12)}" cy="282" r="5"/>`);
  p.push(`<text class="cl-hold" data-state="${m.hold.state}" x="${f1(hx)}" y="288">${esc(holdWords)}</text>`);
  // the reserve above FTP, as a thin bar under the hold time: full when fresh, empty when spent
  p.push(`<rect class="cl-res-bg" x="146" y="298" width="120" height="4" rx="2"/><rect class="cl-res" x="146" y="298" height="4" rx="2" style="width:${f1(120 * m.tank)}px"/>`);
  const y = 336;
  // one row of power-as-a-share and power records, label over number (Eric, Dec 21: % of FTP belongs here)
  const cells = [[`of FTP ${m.ftp}`, m.pct, '%'], ...m.best.map((b) => [b.s < 60 ? `best ${b.s} s` : `best ${b.s / 60} min`, b.w, 'W'])];
  cells.forEach(([k, v, u], i) => {
    const x = 20 + i * 96;
    p.push(`<text class="cl-k" x="${x}" y="${y}">${k}</text><text class="cl-v" x="${x}" y="${y + 26}">${v ?? '--'}<tspan class="cl-vu" dx="${u === '%' ? 1 : 3}">${u}</tspan></text>`);
  });
  p.push(zoneBar(m.zonesMs, 20, y + 52, W - 40, 'time in zones'));
  return `<svg class="cl cl-power" data-open="true" viewBox="0 0 ${W} ${y + 82}" role="img" aria-label="Power: ${esc(lead)}">${p.join('')}</svg>`;
}

/**
 * Heart rate. Folded: "171 bpm · Z4 Threshold · 90% of max". Open: the number, then the five zones as one flat
 * strip, the zone you're in lit, with an accent filled as far through that zone as your heart is (Eric, Dec 21:
 * "straight up heart zones", flatter and more compact; the line over time is for the after-ride read). The
 * near-max line sits at 90%, where Z5 starts. Then average, peak and time in zones.
 */
export function hrClusterSvg(m, open = true) {
  const lead = `${m.value ?? '--'} bpm${m.zone >= 0 ? ` · Z${m.zone + 1} ${esc(m.zoneName)}` : ''}${m.pctMax ? ` · ${m.pctMax}% of max` : ''}`;
  if (!open) return `<svg class="cl cl-hr" data-open="false" data-near="${m.nearMax}" viewBox="0 0 ${W} 56" role="img" aria-label="Heart rate: ${lead}">${head('hr', 'HEART RATE', lead, false)}</svg>`;
  const p = [];
  p.push(head('hr', 'HEART RATE', '', true));
  p.push(aimWords(m));
  p.push(`<text class="cl-big cl-big-hr" x="20" y="124">${m.value ?? '--'}<tspan class="cl-unit" dx="4">bpm</tspan></text>`);
  p.push(`<text class="cl-sub" x="${W - 20}" y="96" text-anchor="end">${m.zone >= 0 ? `Z${m.zone + 1} ${esc(m.zoneName)}` : 'no reading'}</text>`);
  const warn = m.nearMax && m.aim !== HR_ZONES.length - 1;
  p.push(`<text class="cl-sub" data-near="${warn}" x="${W - 20}" y="122" text-anchor="end">${m.pctMax ? `${m.pctMax}% of max${warn ? ', near max' : ''}` : ''}</text>`);
  // the strip: five equal steps, Z1 to Z5, quiet; yours lit and filled as far through it as you are
  const x0 = 20;
  const sw = (W - 40) / HR_ZONES.length;
  const y = 164;
  const h = 40;
  // Z5 warms only when you are close to max and it isn't the zone you were asked for (hard intervals go there on purpose)
  const hot = m.pctMax !== null && m.pctMax >= 87 && m.aim !== HR_ZONES.length - 1;
  HR_ZONES.forEach((z, i) => {
    const x = x0 + i * sw;
    const on = i === m.zone;
    p.push(`<rect class="cl-seg" data-on="${on}" data-hot="${hot && i === HR_ZONES.length - 1}" x="${f1(x + 1.5)}" y="${y}" width="${f1(sw - 3)}" height="${h}" rx="6"/>`);
    p.push(`<rect class="cl-acc" x="${f1(x + 1.5)}" y="${y}" height="${h}" rx="6" style="width:${f1(on ? Math.max(6, (sw - 3) * m.zoneFrac) : 0)}px"/>`);
    p.push(`<text class="cl-segl" data-on="${on}" data-aim="${i === m.aim}" x="${f1(x + sw / 2)}" y="${y + h / 2 + 6}" text-anchor="middle">Z${i + 1}</text>`);
  });
  // the track above the strip, its lit tab over the zone to chase, and your heart riding it, linked down to your zone
  const ty = y - 18;
  p.push(`<line class="cl-track" x1="${x0}" y1="${ty}" x2="${W - 20}" y2="${ty}"/>`);
  if (m.aim >= 0) p.push(`<line class="cl-tab" x1="${f1(x0 + m.aim * sw + 1.5)}" y1="${ty}" x2="${f1(x0 + (m.aim + 1) * sw - 1.5)}" y2="${ty}"/>`);
  const mx = m.zone >= 0 ? x0 + m.zone * sw + 1.5 + (sw - 3) * m.zoneFrac : x0;
  p.push(`<g class="cl-hmark" style="transform:translate(${f1(mx)}px,0px);opacity:${m.zone >= 0 ? 1 : 0}"><line class="cl-link" x1="0" y1="${ty}" x2="0" y2="${y + h}"/><circle class="cl-rider" data-on-aim="${m.aim >= 0 && m.aim === m.zone}" cx="0" cy="${ty}" r="8"/></g>`);
  const ry = y + h + 52;
  [['avg', m.avg], ['peak', m.peak]].forEach(([k, v], i) => {
    const x = 20 + i * 96;
    p.push(`<text class="cl-k" x="${x}" y="${ry}">${k}</text><text class="cl-v" x="${x}" y="${ry + 26}">${v ?? '--'}<tspan class="cl-vu" dx="3">bpm</tspan></text>`);
  });
  p.push(zoneBar(m.zonesMs, 212, ry, 180, 'time in zones'));
  return `<svg class="cl cl-hr" data-open="true" data-near="${m.nearMax}" viewBox="0 0 ${W} ${ry + 44}" role="img" aria-label="Heart rate: ${esc(lead)}">${p.join('')}</svg>`;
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

/** A thin straight strip of zones with your place in it lit (a straight bar reads faster than a round one). */
function zoneStrip(x, y, w, colors, zone, frac, aim = -1) {
  const sw = w / colors.length;
  return colors.map((c, i) => `<rect class="ov-zs" data-on="${i === zone}" x="${f1(x + i * sw + 1)}" y="${y}" width="${f1(sw - 2)}" height="8" rx="2"/>${i === aim ? `<line class="cl-tab ov-tab" x1="${f1(x + i * sw + 1)}" y1="${y - 6}" x2="${f1(x + (i + 1) * sw - 1)}" y2="${y - 6}"/>` : ''}`).join('')
    + `<rect class="ov-zm" x="${f1(zone >= 0 ? x + zone * sw + (sw - 2) * frac - 2 : x)}" y="${y - 5}" width="4" height="18" rx="2" style="opacity:${zone >= 0 ? 1 : 0}"/>`;
}

/**
 * Overview, a one-screen view (focus on): the four core numbers in a 2 x 2, each as big as the screen allows, with
 * a straight zone strip under power and heart rate. A glance is about 2 s (NHTSA's guideline for a look away), and
 * a simple straight-bar comparison reads in under 300 ms (Blascheck et al., Microsoft Research), so each number gets
 * one strip and nothing else.
 * @param {{power: object, hr: object, cells: object[], h: number}} o
 */
export function overviewSvg({ power, hr, cells, h = 520 }) {
  const p = [];
  const half = h / 2;
  const cell = (c, x, y, extra) => {
    p.push(`<text class="cl-k ov-k" x="${x + 20}" y="${y + 34}">${c.label}</text>`);
    p.push(`<text class="ov-v" data-missing="${Boolean(c.missing)}" x="${x + 20}" y="${y + half * 0.62}">${c.text}<tspan class="ov-u" dx="4">${c.unit}</tspan></text>`);
    if (c.missing) p.push(`<text class="cl-miss ov-miss" x="${x + 20}" y="${y + half * 0.62 + 30}">${c.missing}</text>`);
    if (extra) p.push(extra);
  };
  const pPOWER = cells.find((c) => c.key === 'power');
  const pHR = cells.find((c) => c.key === 'hr');
  const powerFrac = power.zone >= 0 && power.smooth ? Math.min(1, Math.max(0, (power.smooth / power.ftp - POWER_ZONES[power.zone].lo) / (Math.min(POWER_ZONES[power.zone].hi, 1.6) - POWER_ZONES[power.zone].lo))) : 0;
  cell(pPOWER, 0, 0, zoneStrip(20, half * 0.62 + 22, 166, ZONE_COLORS, power.zone, powerFrac, power.aim) + `<text class="ov-z" x="20" y="${f1(half * 0.62 + 56)}">${power.zone >= 0 ? `Z${power.zone + 1}${power.aim >= 0 ? (power.aim === power.zone ? ' · on aim' : ` · aim Z${power.aim + 1}`) : ` ${esc(power.zoneName)}`}` : ''}</text>`);
  cell(pHR, W / 2, 0, zoneStrip(W / 2 + 20, half * 0.62 + 22, 166, HR_COLORS, hr.zone, hr.zoneFrac, hr.aim) + `<text class="ov-z" data-near="${hr.nearMax}" x="${W / 2 + 20}" y="${f1(half * 0.62 + 56)}">${hr.zone >= 0 ? `Z${hr.zone + 1}${hr.aim >= 0 ? (hr.aim === hr.zone ? ' · on aim' : ` · aim Z${hr.aim + 1}`) : ` ${esc(hr.zoneName)}`}` : ''}</text>`);
  cell(cells.find((c) => c.key === 'rpm'), 0, half);
  cell(cells.find((c) => c.key === 'mph'), W / 2, half);
  p.push(`<line class="ov-rule" x1="${W / 2}" y1="16" x2="${W / 2}" y2="${h - 16}"/><line class="ov-rule" x1="16" y1="${half}" x2="${W - 16}" y2="${half}"/>`);
  return `<svg class="cl ov" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(cells.map((c) => `${c.label} ${c.text} ${c.unit}`).join('; '))}">${p.join('')}</svg>`;
}
