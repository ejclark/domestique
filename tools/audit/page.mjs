/**
 * Checks on what the ride page really draws (rebuild step 4). The old audit
 * measured a hand-written spec from the dial era, so it couldn't fail when
 * the page changed (core principle 2: a check that can't fail isn't a
 * check). These read the Focus trace's own SVG, as traceSvg renders it for
 * the live page, and the stylesheets the page loads.
 *
 * Each check returns rows {persona, what, value, need, ok, sev}. sev is the
 * heuristic severity (0 to 4) a failure would carry. test/audit.test.js runs
 * every check against renders known to be broken (past bugs), so each one is
 * shown to fail before its pass is trusted.
 */
import { arcmin, fontFor, contrast } from './vision.mjs';

/** CSS px per trace unit on the Pixel 6 (412 px wide, 388 px panel; tools/e2e/devices.mjs). */
export const PX = 388 / 400;
export const VIEW = { w: W, h: H };
import { LANES, W, H } from '../../src/trace.js';

/** The trace header (numbers, push cue, zone lines) ends where the power lane starts. */
const HEADER_END = LANES.power[0] - 2;

/**
 * Who reads what, and from where. primary: acted on mid-effort, read at the
 * Peloton's 75 cm (16 arcmin, ISO 9241-303). reference: checked at a glance
 * from 60 cm (10 arcmin). label: names a reading (7 arcmin at 75 cm).
 */
export const ROLES = {
  'tr-num': { role: 'primary', mm: 750, min: 16, sev: 4 },
  'tr-state': { role: 'reference', mm: 600, min: 10, sev: 3 },
  'tr-zone': { role: 'reference', mm: 600, min: 10, sev: 2 },
  // the coached row's direction in words (F-40) and the countdown before a step change (F-22): acted on
  'tr-dir': { role: 'reference', mm: 600, min: 10, sev: 3 },
  'tr-count': { role: 'primary', mm: 750, min: 16, sev: 3 },
  'tr-next': { role: 'reference', mm: 600, min: 10, sev: 3 },
  // The meaning line explains the zone for a rider still learning them: read once, on an easy
  // stretch, so it is held to the label floor (a deliberate trade for width, Dec 19).
  'tr-mean': { role: 'label', mm: 750, min: 7, sev: 2 },
  'tr-name': { role: 'label', mm: 750, min: 7, sev: 1 },
  'tr-scale': { role: 'label', mm: 750, min: 7, sev: 1 },
  'tr-lname': { role: 'label', mm: 750, min: 7, sev: 1 },
  'tr-unit': { role: 'label', mm: 750, min: 7, sev: 1 },
  'tr-target': { role: 'label', mm: 750, min: 7, sev: 1 },
  'zb-key': { role: 'label', mm: 750, min: 7, sev: 1 },
  'tr-time': { role: 'label', mm: 750, min: 7, sev: 1 },
};

/** Estimated width of a string in trace units. */
export const width = (str, size) => [...str].reduce((t, ch) => t + size * (ch === ' ' ? 0.3 : /[0-9]/.test(ch) ? 0.6 : /[A-Z▲▼✓]/.test(ch) ? 0.75 : 0.46), 0);

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

/**
 * The text elements of an SVG, with a box estimated from font size.
 * Character widths measured off deploy screenshots (Dec 19): Space Grotesk
 * capitals with the zone tag's letter spacing about 0.75 em (first measure,
 * 0.67, missed the zone tags colliding at 17 units), lower case about
 * 0.46 em, digits 0.6 em, spaces 0.3 em.
 * @param {string} svg
 */
export function texts(svg) {
  const out = [];
  for (const m of svg.matchAll(/<text\b([^>]*)>(.*?)<\/text>/gs)) {
    const tag = m[1];
    const str = m[2].replace(/<title>.*?<\/title>/s, '').replace(/<[^>]+>/g, '').trim();
    const cls = attr(tag, 'class') ?? '';
    const size = Number(attr(tag, 'font-size') ?? 12);
    const x = Number(attr(tag, 'x'));
    const y = Number(attr(tag, 'y'));
    const w = width(str, size);
    const anchor = attr(tag, 'text-anchor') ?? 'start';
    const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    out.push({ cls, m: attr(tag, 'data-m'), z: attr(tag, 'data-z'), fill: attr(tag, 'fill'), str, size, x0, x1: x0 + w, y0: y - size * 0.8, y1: y + size * 0.2 });
  }
  return out;
}

/** The rects of an SVG by class. */
export function rects(svg, cls) {
  return [...svg.matchAll(/<rect\b([^>]*)\/?>/g)]
    .map((m) => m[1])
    .filter((t) => (attr(t, 'class') ?? '') === cls)
    .map((t) => ({ m: attr(t, 'data-m'), x: Number(attr(t, 'x')), y: Number(attr(t, 'y')), w: Number(attr(t, 'width')), h: Number(attr(t, 'height')) }));
}

const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Size from the saddle: each text's capitals against its role's minimum.
 * @param {string} svg
 */
export function sizeChecks(svg) {
  const rows = [];
  const seen = new Set();
  for (const t of texts(svg)) {
    const r = ROLES[t.cls];
    if (!r || seen.has(`${t.cls}:${t.m}`)) continue;
    seen.add(`${t.cls}:${t.m}`);
    const px = t.size * PX;
    const a = arcmin(px, r.mm);
    rows.push({ persona: r.mm === 750 ? 'peloton' : 'glance', what: `${t.cls}${t.m ? ` ${t.m}` : ''} (${r.role})`, value: `${a.toFixed(1)}′ (${px.toFixed(0)} px)`, need: `${r.min}′ (${fontFor(r.min, r.mm).toFixed(0)} px)`, ok: a >= r.min, sev: r.sev });
  }
  return rows;
}

/**
 * Layout: everything inside the frame, nothing in the header on top of
 * anything else, the zone scale a thin bar beside the lane (round 9's bug
 * drew it across the labels), and each live number shown once.
 * @param {string} svg
 * @param {{power?: number|null, hr?: number|null, rpm?: number|null}} live
 */
export function layoutChecks(svg, live = {}) {
  const rows = [];
  const all = texts(svg);
  const out = all.filter((t) => t.x0 < 0 || t.x1 > VIEW.w || t.y0 < 0 || t.y1 > VIEW.h);
  rows.push({ persona: 'fit', what: 'text inside the 412 px frame', value: out.map((t) => t.str).join(', ') || 'all inside', need: 'all inside', ok: !out.length, sev: 3 });
  const head = svg.includes('trace-svg zb') ? all : all.filter((t) => t.y1 <= HEADER_END + 4); // zone bars: every text is header
  const hits = [];
  for (let i = 0; i < head.length; i++) for (let j = i + 1; j < head.length; j++) if (overlap(head[i], head[j])) hits.push(`${head[i].str} / ${head[j].str}`);
  rows.push({ persona: 'fit', what: 'header text clear of each other', value: hits.join('; ') || 'none touch', need: 'none touch', ok: !hits.length, sev: 3 });
  const wide = rects(svg, 'zscale').filter((r) => r.w > 6);
  rows.push({ persona: 'fit', what: 'zone scale stays a thin bar beside the lane', value: wide.length ? `${wide.length} drawn ${Math.max(...wide.map((r) => r.w))} wide` : 'thin', need: '≤ 6 units', ok: !wide.length, sev: 3 });
  const dup = [];
  for (const [m, v] of Object.entries(live)) {
    if (v == null) continue;
    const n = all.filter((t) => t.str === String(Math.round(v)) && t.cls === 'tr-num').length;
    const extra = all.filter((t) => t.str === String(Math.round(v)) && t.cls !== 'tr-num' && t.cls !== 'tr-scale').length;
    if (n !== 1 || extra) dup.push(`${m} ${Math.round(v)}×${n + extra}`);
  }
  // a big number with no colour of its own draws black, invisible at night (Dec 19, the speed number)
  const bare = all.filter((t) => t.cls === 'tr-num' && !t.fill).map((t) => t.m);
  rows.push({ persona: 'night', what: 'every big number has its own colour', value: bare.join(', ') || 'all coloured', need: 'all coloured', ok: !bare.length, sev: 3 });
  rows.push({ persona: 'repeats', what: 'each live number shown once', value: dup.join(', ') || 'once each', need: 'once each', ok: !dup.length, sev: 2 });
  return rows;
}

/**
 * The zone scale from theme.css: night fills (also the night zone words)
 * and day zone words (--zN-ink in the day block), each as [zone, '#rrggbb'].
 * @param {string} themeCss
 */
export function zoneTokens(themeCss) {
  const at = themeCss.indexOf(':root[data-theme="day"]');
  const day = themeCss.slice(at, themeCss.indexOf('}', at));
  const grab = (src, suffix) => [...src.matchAll(new RegExp(`--z(\\d)${suffix}:\\s*(#[0-9a-f]{6})`, 'gi'))].map((m) => [m[1], m[2]]);
  return { night: grab(themeCss.slice(0, at), ''), day: grab(day, '-ink') };
}

/**
 * Zone words in their zone's colour must read on the panel, night and day
 * (WCAG AA 4.5:1). Colours are read from theme.css's zone tokens; story.css
 * must paint zone words with them (var(--zc), the day ink by day).
 * @param {string} storyCss @param {string} themeCss
 */
export function zoneContrast(storyCss, themeCss) {
  const rows = [];
  const panel = { night: themeCss.match(/--panel-solid:\s*(#[0-9a-f]{6})/i)[1], day: themeCss.slice(themeCss.indexOf('[data-theme="day"]')).match(/--panel-solid:\s*(#[0-9a-f]{6})/i)[1] };
  const z = zoneTokens(themeCss);
  const wired = /\.tr-zone \{ fill: var\(--zc\)/.test(storyCss) && /data-theme="day"\][^{]*\.tr-zone[^{]*\{ fill: var\(--zc-ink\)/.test(storyCss);
  for (const [mode, list] of [['night', z.night], ['day', z.day]]) {
    const worst = list.map(([n, c]) => [n, contrast(c, panel[mode])]).sort((a, b) => a[1] - b[1])[0];
    rows.push({ persona: mode, what: `zone words, worst zone (Z${worst?.[0]})`, value: worst ? worst[1].toFixed(2) : 'none found', need: '4.5', ok: wired && Boolean(worst) && worst[1] >= 4.5 && list.length >= 7, sev: 3 });
  }
  return rows;
}

/** Which way a line tells the rider to go: up, down, or null (hold, info). */
const WAY = { up: 'up', down: 'down', hot: 'down', lost: 'down' };

/**
 * Glance under a second (sweaty-hand S4): one primary instruction at a time.
 * The lines that tell the rider to act (the coached row's direction, the
 * coached state) must agree on one way, so a one-second look gives one
 * thing to do. A countdown to the next step is a "then", not a rival.
 * @param {string} svg
 */
export function instructionChecks(svg) {
  const ways = new Set();
  const said = [];
  for (const m of svg.matchAll(/<text\b([^>]*)>(.*?)<\/text>/gs)) {
    const tag = m[1];
    const cls = attr(tag, 'class') ?? '';
    const acted = cls.includes('tr-dir') || (cls.includes('tr-state') && attr(tag, 'data-coached') === 'true');
    const way = acted ? WAY[attr(tag, 'data-dir')] : null;
    if (!way) continue;
    ways.add(way);
    said.push(`${way}: ${m[2].replace(/<[^>]+>/g, '').trim()}`);
  }
  return [{ persona: 'glance', what: 'one instruction: the lines that say act agree', value: ways.size > 1 ? said.join(' / ') : said[0] ?? 'nothing to act on', need: 'one way', ok: ways.size <= 1, sev: 3 }];
}
