/**
 * Drawing for the clusters (clusters.js), each an SVG 412 wide that keeps
 * one shape from second to second, so an in-place update (svg-morph.js)
 * lets the needle, bars and rings glide. Folded, a cluster is one row: its
 * lead number and the one fact that goes with it. Open, it shows its
 * detail. All colour comes from classes (cluster.css), so a style pick
 * (the board's Ink, Telemetry ...) is a stylesheet, not a redraw.
 */
import { POWER_ZONES, HR_ZONES, clock } from './zones.js';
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
  p.push(head('power', 'POWER', `${m.pct ?? '--'}% of FTP ${m.ftp} W`, true));
  const total = m.zonesMs.reduce((a, b) => a + b, 0);
  POWER_ZONES.forEach((z, i) => {
    const t0 = share(z.lo);
    const t1 = share(Math.min(z.hi, FAN_MAX));
    const gap = 0.006;
    p.push(`<path class="cl-zone" data-on="${i === m.zone}" d="${arc(t0 + gap, t1 - gap, 150)}" style="stroke:${ZONE_COLORS[i]}"/>`);
    const tz = total ? m.zonesMs[i] / total : 0;
    p.push(`<path class="cl-zt" d="${arc(t0 + gap, t1 - gap, 172)}" style="stroke:${ZONE_COLORS[i]};stroke-width:${f1(2 + tz * 16)}px"/>`);
    const [lx, ly] = fanPoint((t0 + t1) / 2, 126);
    p.push(`<text class="cl-zl" x="${f1(lx)}" y="${f1(ly + 4)}" text-anchor="middle">Z${i + 1}</text>`);
  });
  const [fx0, fy0] = fanPoint(share(1), 140);
  const [fx1, fy1] = fanPoint(share(1), 186);
  p.push(`<line class="cl-ftp" x1="${f1(fx0)}" y1="${f1(fy0)}" x2="${f1(fx1)}" y2="${f1(fy1)}"/>`);
  const tv = m.smooth ? share(m.smooth / m.ftp) : 0;
  p.push(`<g class="cl-needle" data-zone="${m.zone}" style="transform:rotate(${f1(-90 + tv * 180)}deg);opacity:${m.smooth ? 1 : 0.25}"><path d="M 200 152 L 206 96 L 212 152 Z"/></g>`);
  p.push(`<text class="cl-big" x="206" y="226" text-anchor="middle">${m.value ?? '--'}<tspan class="cl-unit" dx="4">W</tspan></text>`);
  // the beating dot sits just left of the words, wherever their length puts them
  const hx = 206 - (holdWords.length * 9.4) / 2;
  p.push(`<circle class="cl-beat" data-state="${m.hold.state}" cx="${f1(hx - 12)}" cy="276" r="5"/>`);
  p.push(`<text class="cl-hold" data-state="${m.hold.state}" x="${f1(hx)}" y="282">${esc(holdWords)}</text>`);
  // the reserve above FTP, as a thin bar under the hold time: full when fresh, empty when spent
  p.push(`<rect class="cl-res-bg" x="146" y="292" width="120" height="4" rx="2"/><rect class="cl-res" x="146" y="292" height="4" rx="2" style="width:${f1(120 * m.tank)}px"/>`);
  const y = 336;
  const cells = [['avg', m.avg], ...m.best.map((b) => [b.s < 60 ? `best ${b.s} s` : `best ${b.s / 60} min`, b.w])];
  cells.forEach(([k, v], i) => {
    const x = 20 + i * 96;
    p.push(`<text class="cl-k" x="${x}" y="${y}">${k}</text><text class="cl-v" x="${x}" y="${y + 26}">${v ?? '--'}<tspan class="cl-vu" dx="3">W</tspan></text>`);
  });
  const tz = top(m.zonesMs);
  p.push(`<text class="cl-k" x="20" y="${y + 54}">${tz.length ? `outer rim: time in each zone · most ${tz.map(([ms, i]) => `Z${i + 1} ${clock(ms)}`).join(' · ')}` : 'time in zones starts when you pedal'}</text>`);
  return `<svg class="cl cl-power" data-open="true" viewBox="0 0 ${W} ${y + 66}" role="img" aria-label="Power: ${esc(lead)}">${p.join('')}</svg>`;
}

/**
 * Heart rate. Folded: "171 bpm · Z4 Threshold · 90% of max". Open: the last two minutes as a line over the
 * zone bands, the near-max line dashed and named, then average, peak and time in zones.
 */
export function hrClusterSvg(m, open = true) {
  const lead = `${m.value ?? '--'} bpm${m.zone >= 0 ? ` · Z${m.zone + 1} ${esc(m.zoneName)}` : ''}${m.pctMax ? ` · ${m.pctMax}% of max` : ''}`;
  if (!open) return `<svg class="cl cl-hr" data-open="false" data-near="${m.nearMax}" viewBox="0 0 ${W} 56" role="img" aria-label="Heart rate: ${lead}">${head('hr', 'HEART RATE', lead, false)}</svg>`;
  const p = [];
  p.push(head('hr', 'HEART RATE', `of max ${m.maxHr} bpm`, true));
  // trace box: 50% to 100% of max, last 120 s, left to right
  const x0 = 20;
  const x1 = W - 20;
  const y0 = 150;
  const y1 = 250;
  const yOf = (hr) => y1 - Math.min(1, Math.max(0, (hr / m.maxHr - 0.5) / 0.5)) * (y1 - y0);
  HR_ZONES.forEach((z, i) => {
    const a = yOf(Math.min(1, z.hi) * m.maxHr);
    const b = yOf(Math.max(0.5, z.lo) * m.maxHr);
    if (b - a > 0.5) p.push(`<rect class="cl-band" data-on="${i === m.zone}" x="${x0}" y="${f1(a)}" width="${x1 - x0}" height="${f1(b - a)}" style="fill:${HR_COLORS[i]}"/>`);
  });
  const yNear = yOf(0.9 * m.maxHr);
  p.push(`<line class="cl-near" x1="${x0}" y1="${f1(yNear)}" x2="${x1}" y2="${f1(yNear)}"/><text class="cl-near-t" x="${x1}" y="${y0 - 6}" text-anchor="end">dashed: 90% of max</text>`);
  const n = 120;
  const pts = m.trace.map((h, i) => (h ? `${f1(x1 - ((m.trace.length - 1 - i) * (x1 - x0)) / (n - 1))},${f1(yOf(h))}` : null)).filter(Boolean);
  p.push(`<polyline class="cl-trace" points="${pts.join(' ')}"/>`);
  const lastY = m.value ? yOf(m.value) : y1;
  p.push(`<circle class="cl-dot" data-near="${m.nearMax}" cx="${x1}" cy="${f1(lastY)}" r="6"/>`);
  p.push(`<text class="cl-k" x="${x0}" y="${y1 + 18}">2 min ago</text><text class="cl-k" x="${x1}" y="${y1 + 18}" text-anchor="end">now</text>`);
  p.push(`<text class="cl-big cl-big-hr" x="20" y="120">${m.value ?? '--'}<tspan class="cl-unit" dx="4">bpm</tspan></text>`);
  p.push(`<text class="cl-sub" x="${W - 20}" y="96" text-anchor="end">${m.zone >= 0 ? `Z${m.zone + 1} ${esc(m.zoneName)}` : 'no reading'}</text>`);
  p.push(`<text class="cl-sub" data-near="${m.nearMax}" x="${W - 20}" y="120" text-anchor="end">${m.pctMax ? `${m.pctMax}% of max${m.nearMax ? ', near max' : ''}` : ''}</text>`);
  const y = 300;
  [['avg', m.avg], ['peak', m.peak]].forEach(([k, v], i) => {
    const x = 20 + i * 96;
    p.push(`<text class="cl-k" x="${x}" y="${y}">${k}</text><text class="cl-v" x="${x}" y="${y + 26}">${v ?? '--'}<tspan class="cl-vu" dx="3">bpm</tspan></text>`);
  });
  const total = m.zonesMs.reduce((a, b) => a + b, 0);
  let bx = 212;
  m.zonesMs.forEach((ms, i) => {
    const w = total ? (ms / total) * 180 : 0;
    p.push(`<rect class="cl-tz" x="${f1(bx)}" y="${y + 8}" width="${f1(w)}" height="16" style="fill:${HR_COLORS[i]}"/>`);
    bx += w;
  });
  p.push(`<text class="cl-k" x="212" y="${y}">time in zones</text>`);
  return `<svg class="cl cl-hr" data-open="true" data-near="${m.nearMax}" viewBox="0 0 ${W} ${y + 44}" role="img" aria-label="Heart rate: ${esc(lead)}">${p.join('')}</svg>`;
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
