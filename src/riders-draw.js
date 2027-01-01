/**
 * Riders' drawing: everyone on the group ride, one row each, so "who is working harder, and are we together?" reads
 * from place (Eric, Dec 22: the riders table "that's its own view to have separate", like "breaking metrics apart").
 *
 * Each row leads with the rider's share of their own FTP, because riders with different fitness compare fairly only
 * by share. Under it runs the strip of zones the other views use, on the seven power zones; the strips line up one above the other, so two marks
 * near each other mean riding together. Watts, cadence and % of max heart rate sit beside the lead number.
 * You come first, with the coach's act and the stretch asked for on your own strip only.
 */
import { W, f1, cap, esc, zoneStrip } from './cluster-draw.js';
import { POWER_ZONES } from './zones.js';
import { BEAKER_DISC } from './experiments.js';
import { NONE } from './kit/read/reading.js';

const PAD = 20;
/** A row is never taller than this, or two riders would drift apart and stop reading as a pair. */
const ROW_MAX = 196;
/** A row shorter than this keeps the name, the share and the strip, and drops the other numbers. */
const ROW_FULL = 128;

/** How a rider's effort sits against yours, in zones; '' when either has no reading. @param {object} r @param {object} me rows from duo.js */
export function apart(r, me) {
  if (!me || r.stale || me.stale || r.zone < 0 || me.zone < 0) return '';
  const d = r.zone - me.zone;
  return d ? `${Math.abs(d)} zone${Math.abs(d) > 1 ? 's' : ''} ${d > 0 ? 'harder' : 'easier'}` : 'with you';
}

/** One rider's row, rh high, from y. */
function row(r, me, y, rh, act) {
  const full = rh >= ROW_FULL;
  // the pretend partner is an experiment, so the Lab's beaker stands before the name (lab-mode.css)
  const p = [`${r.lab ? `<g class="rd-lab" transform="translate(${PAD} ${f1(y + 7)})">${BEAKER_DISC}</g>` : ''}<text class="rd-n" x="${PAD + (r.lab ? 28 : 0)}" y="${f1(y + 24)}">${esc(r.name)}</text>`];
  const zone = r.zone >= 0 && !r.stale ? `Z${r.zone + 1}` : '';
  const say = r.stale ? 'signal lost \u00b7 your ride carries on' : r.you ? (act ? cap(act.words) : '') : apart(r, me);
  const status = [say, zone].filter(Boolean).join(' \u00b7 ');
  p.push(`<text class="rd-say cl-st" data-ask="${(r.you && act?.state) || 'free'}" data-far="${r.stale || Boolean(r.you && act?.far)}" x="${W - PAD}" y="${f1(y + 24)}" text-anchor="end">${esc(status)}</text>`);
  if (full) {
    const base = y + 30 + Math.min(72, rh - 86);
    p.push(`<text class="cl-fv rd-pct" x="${PAD}" y="${f1(base)}">${esc(r.pct.replace('%', ''))}<tspan class="cl-unit" dx="4">% FTP</tspan></text>`);
    [['of max', r.hr.replace('%', ''), '%'], ['cadence', r.rpm, ''], ['watts', r.watts.replace(' W', '') || NONE, '']].forEach(([k, v, u], i) => {
      const x = 214 + i * 66;
      p.push(`<text class="cl-k" x="${x}" y="${f1(base - 26)}">${k}</text><text class="cl-v" x="${x}" y="${f1(base)}">${esc(v)}<tspan class="cl-vu" dx="1">${v === NONE ? '' : u}</tspan></text>`);
    });
  } else p.push(`<text class="cl-v" x="120" y="${f1(y + 24)}">${esc(r.pct)}</text>`);
  // the strip Overview and every folded number use, so a mark means the same thing on each
  const sh = full ? 14 : 8;
  p.push(zoneStrip(PAD, y + rh - sh - (full ? 18 : 10), W - 2 * PAD, POWER_ZONES.length, { zone: r.zone, zoneFrac: r.zoneFrac, tab: r.you ? act?.tab : null }, sh));
  return `<g class="rd-r" data-you="${r.you}" data-stale="${r.stale}">${p.join('')}</g>`;
}

/**
 * @param {Array<object>} list rows() from duo.js, you first
 * @param {{h?: number, act?: {words: string, state: string, far: boolean, tab: number[]|null}|null}} [o] h: the height to
 *   fill (the width is 412); act: what the coach asks of you, with the stretch asked for on the power zones when power
 *   is what it coaches
 */
export function ridersSvg(list, { h = 340, act = null } = {}) {
  const me = list.find((r) => r.you);
  const alone = list.length < 2;
  const n = Math.max(2, list.length);
  const rh = Math.min(ROW_MAX, h / n);
  const p = list.map((r, i) => (i ? `<line class="ov-rule" x1="${PAD}" y1="${f1(i * rh)}" x2="${W - PAD}" y2="${f1(i * rh)}"/>` : '') + row(r, me, i * rh, rh, act));
  if (alone) {
    const y = list.length ? rh + 44 : 60;
    p.push(`<text class="rd-none" x="${W / 2}" y="${f1(y)}" text-anchor="middle">No other riders right now</text><text class="rd-none2" x="${W / 2}" y="${f1(y + 28)}" text-anchor="middle">Your ride carries on</text>`);
  }
  const label = list.map((r) => `${r.name} ${r.stale ? 'signal lost' : `${r.pct} of FTP${r.zone >= 0 ? `, Z${r.zone + 1}` : ''}${!r.you && apart(r, me) ? `, ${apart(r, me)}` : ''}`}`).join('; ');
  return `<svg class="cl cl-riders" viewBox="0 0 ${W} ${f1(h)}" role="img" aria-label="${esc(label || 'No other riders right now')}">${p.join('')}</svg>`;
}
