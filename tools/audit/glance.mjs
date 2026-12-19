/**
 * A text rendering of a Focus screen state, for blind-rider glance checks.
 *
 * A blind rider (a fresh agent with no repo access) can't see pixels, and raw
 * SVG hides colour in CSS classes. describe() turns the zone-bars SVG into
 * rows, top to bottom, with each element's words, colour, size and shape, the
 * way the night theme paints them (story.css / trace.css). The zone bar
 * becomes a 35-character strip so position on it reads at a glance.
 *
 * Keep COLOR in step with the CSS: it mirrors those rules by hand.
 *
 * CLI: node tools/audit/glance.mjs  prints the walkthrough states (STATES).
 */
import { zoneBarsSvg } from '../../src/zone-bars.js';

const NAMED = { 'var(--power)': 'sand (warm white)', 'var(--hr)': 'orchid', 'var(--cadence)': 'pale grey' };
// theme.css --z1..--z7: one periwinkle scale, light and dark tones alternating
const ZONE = { 1: 'pale slate', 2: 'blue', 3: 'pale periwinkle', 4: 'indigo', 5: 'pale lavender', 6: 'violet', 7: 'pale lilac' };
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const size = (fs) => (fs >= 40 ? 'huge' : fs >= 30 ? 'large' : fs >= 17 ? 'medium' : 'small');

/** Colour and emphasis of one text element, as the night theme paints it. */
function look(tag) {
  const cls = attr(tag, 'class') ?? '';
  const fill = attr(tag, 'fill');
  if (attr(tag, 'data-empty')) return 'muted blue-grey, faded';
  if (fill && NAMED[fill]) return NAMED[fill];
  if (cls.includes('tr-zone')) return `${ZONE[attr(tag, 'data-z')]} zone tag`;
  if (cls.includes('tr-state')) {
    if (attr(tag, 'data-coached') !== 'true') return 'muted blue-grey';
    return attr(tag, 'data-dir') === 'ok' ? 'lime, bold' : 'dark bold text inside a filled amber pill';
  }
  if (cls.includes('tr-next') || cls.includes('tr-count')) return 'cyan, bold';
  if (cls.includes('tr-dir')) return attr(tag, 'data-dir') === 'ok' ? 'lime, bold' : 'amber, bold';
  if (attr(tag, 'data-drift')) return 'amber, bold';
  if (attr(tag, 'data-empty')) return 'muted blue-grey';
  return cls.includes('tr-unit') ? 'grey' : 'light grey';
}

/** One zone bar as a strip: lit zone in capitals, [ ] the target, ^ you, > heading, ~ next step. */
function strip(svg, m) {
  const N = 35;
  const X0 = 12;
  const X1 = 388;
  const col = (x) => Math.max(0, Math.min(N - 1, Math.round(((x - X0) / (X1 - X0)) * (N - 1))));
  const segs = [...svg.matchAll(new RegExp(`<rect class="zb-seg" data-m="${m}" data-z="(\\d)"( data-lit="true")?`, 'g'))];
  if (!segs.length) return null;
  const n = segs.length;
  const row = Array.from({ length: N }, (_, i) => {
    const z = Math.min(n, Math.floor((i / N) * n) + 1);
    return segs[z - 1][2] ? String(z) : '·';
  });
  const marks = Array(N).fill(' ');
  const t = svg.match(new RegExp(`class="zb-target" data-m="${m}" d="M([\\d.]+),[\\d.]+ L[\\d.]+,[\\d.]+ M([\\d.]+)`));
  if (t) { marks[col(+t[1])] = '['; marks[col(+t[2])] = ']'; }
  const nx = svg.match(new RegExp(`class="zb-next" data-m="${m}" x="([\\d.]+)" y="[\\d.]+" width="([\\d.]+)"`));
  if (nx) for (let i = col(+nx[1]); i <= col(+nx[1] + +nx[2]); i++) if (marks[i] === ' ') marks[i] = '~';
  const mk = svg.match(new RegExp(`class="zb-mark" data-m="${m}" d="M([\\d.]+)`));
  if (mk) marks[col(+mk[1])] = '^';
  const zones = Array.from({ length: n }, (_, i) => `${i + 1}`).join(' ');
  const empty = svg.includes(`class="zb-bar-empty" data-m="${m}"`) ? ' (bar dimmed, no reading)' : '';
  return `  zone bar ${zones} (equal widths; digit = the zone you are in, lit in its colour)${empty}\n  |${row.join('')}|\n  |${marks.join('')}|  [ ] = target band, ^ = you${nx ? ', ~ = dashed cyan box' : ''}${svg.includes('zb-heading') && m === 'hr' ? ', an arrow points from you to where heart rate is heading' : ''}`;
}

/**
 * Describe a zone-bars SVG as text rows, top to bottom.
 * @param {string} svg
 * @returns {string}
 */
export function describe(svg) {
  const items = [];
  for (const m of svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
    const tag = m[1];
    if ((attr(tag, 'class') ?? '').includes('zb-key')) continue;
    items.push({ y: +attr(tag, 'y'), x: +attr(tag, 'x'), s: `"${m[2]}" (${look(tag)}, ${size(+attr(tag, 'font-size'))})` });
  }
  for (const m of ['power', 'hr']) {
    const by = svg.match(new RegExp(`<rect class="zb-seg" data-m="${m}" data-z="1"[^>]* y="([\\d.]+)"`));
    const s = strip(svg, m);
    if (by && s) items.push({ y: +by[1] + 11, x: 0, s: `\n${s}` });
  }
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = [];
  for (const it of items) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - it.y) <= 6 && !it.s.startsWith('\n') && !last.parts[0].s.startsWith('\n')) last.parts.push(it);
    else rows.push({ y: it.y, parts: [it] });
  }
  return rows.map((r) => (r.parts[0].s.startsWith('\n') ? r.parts[0].s.slice(1) : `- ${r.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join('   |   ')}`)).join('\n');
}

/** The cognitive-walkthrough states (FTP 220 W, max heart rate 190). */
export const STATES = {
  'A start of a hard interval': { live: { watts: 150, hr: 128, rpm: 88 }, band: { power: [230, 255], hr: [160, 175] }, lead: 'power' },
  'B mid-interval, drifting high': { live: { watts: 290, hr: 166, rpm: 95 }, band: { power: [230, 255], hr: [160, 175] }, lead: 'power' },
  'C ten seconds before the step changes': { live: { watts: 245, hr: 170, rpm: 92 }, band: { power: [230, 255] }, next: { power: [90, 120] }, nextIn: 10, lead: 'power' },
  'D heart-rate ride, no power meter': { live: { watts: null, hr: 150, rpm: null }, band: { hr: [130, 145] }, lead: 'hr', hrHeading: 156 },
};

/** Render one state with the real drawing function. */
export const render = (s) => zoneBarsSvg({ ftp: 220, maxHr: 190, zoneMs: { power: [0, 0, 0, 60000, 40000, 0, 0], hr: [0, 0, 0, 30000, 0] }, ...s }).svg;

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, s] of Object.entries(STATES)) console.log(`### Screen ${name.split(' ')[0]}\n${describe(render(s))}\n`);
}
