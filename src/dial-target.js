/**
 * The workout on the big dial itself, so one glance answers "what now?":
 * the step and its countdown above the number, how far off target you are
 * under it, a time ring around the dial that runs down with the step, and
 * the next step's band ghosted on the ring in its last seconds.
 *
 * Whichever dial leads (focus.js picks it by phase, or the rider's tap)
 * carries the step, so the workout panel below drops its own "now" row
 * (body data-dialed) and keeps the map: watch line, strip and next. The
 * coached dial shows its gap; the other shows the coached target in words.
 * In a rest, the heart rate dial says how fast it is coming down.
 *
 * The same target is drawn on the output map (output-map.js), so
 * renderDialTarget refreshes that too.
 *
 * Everything on the dial is a template: the same slots hold the same kind
 * of thing, so a glance finds it without reading (gapParts).
 *
 * The pure parts (gap, gapText, gapParts, dialTag) are tested in node;
 * renderDialTarget fills the page.
 */

import { bandOf, stepName } from './plan.js';
import { soonMs, unitOf } from './instructions.js';
import { updateRingTime } from './ring.js';
import { flowLevel } from './flow.js';
import { renderOutputMap } from './output-map.js';
import { focusHero, noteHr, recoveryText } from './focus.js';
import { heroOn } from './hero.js';
import { renderPillars } from './pillars.js';
import { renderLab } from './lab.js';
import { renderIcons } from './icons.js';

/**
 * Where a live value sits against the target band.
 * @param {number|null} value
 * @param {number} low
 * @param {number} high
 * @returns {{dir: 'up'|'in'|'down', by: number}|null} null with no value
 */
export function gap(value, low, high) {
  if (!value) return null;
  if (value < low) return { dir: 'up', by: Math.round(low - value) };
  if (value > high) return { dir: 'down', by: Math.round(value - high) };
  return { dir: 'in', by: 0 };
}

/**
 * The gap as an arrow, the same one the pillars use: "▲ 12 W", "On
 * target", "▼ 8 bpm", or, while heart rate is still following a new
 * target, "▼ Coming down". The voice says it in words.
 * @param {{dir: string, by: number}|null} g
 * @param {'hr'|'power'} mode
 * @param {boolean} [settling] heart rate already heading toward the band
 */
export function gapText(g, mode, settling = false) {
  if (!g) return '';
  if (g.dir === 'in') return 'On target';
  if (settling) return g.dir === 'up' ? '▲ Coming up' : '▼ Coming down';
  return `${g.dir === 'up' ? '▲' : '▼'} ${g.by} ${unitOf(mode)}`;
}

/**
 * The gap as a template, not a sentence: three slots that never move, an
 * arrow, a number and a unit, so a reading that changes every second only
 * changes digits. On target is a check alone; heart rate already heading
 * to its band is the arrow alone. shape '' leaves the slot empty but
 * keeps its space, so nothing under it jumps.
 * @param {{dir: string, by: number}|null} g
 * @param {'hr'|'power'} mode
 * @param {boolean} [settling]
 * @returns {{shape: ''|'mark'|'full', glyph: string, n: string, unit: string}}
 */
export function gapParts(g, mode, settling = false) {
  if (!g) return { shape: '', glyph: '', n: '', unit: '' };
  if (g.dir === 'in') return { shape: 'mark', glyph: '✓', n: '', unit: '' };
  const glyph = g.dir === 'up' ? '▲' : '▼';
  if (settling) return { shape: 'mark', glyph, n: '', unit: '' };
  return { shape: 'full', glyph, n: String(g.by), unit: unitOf(mode) };
}

/** Heart rate coming down in a rest, in the same slots: ▼ 12 /30s. */
export const recoveryParts = (drop) => (drop ? { shape: 'full', glyph: '▼', n: String(drop), unit: '/30s' } : gapParts(null));

/**
 * The line above the number: the step and its countdown. In the last
 * seconds the words stay put (soon is true, and next holds the next
 * band for the ring) so the line never rewrites itself mid-glance.
 * @param {import('./plan.js').Plan|null} plan
 * @param {'hr'|'power'} mode
 * @param {number} anchor
 * @returns {{text: string, soon: boolean, kind: string, frac: number|null}}
 */
export function dialTag(plan, mode, anchor) {
  const step = plan?.current();
  if (!plan || !step) return { text: 'Steady ride', soon: false, kind: 'steady', frac: null };
  if (plan.done) return { text: 'Workout done', soon: false, kind: 'done', frac: null };
  const left = plan.left();
  const reps = plan.reps();
  const frac = Math.max(0, Math.min(1, left / (step.ms || 1)));
  const next = plan.next();
  // The clock lives once, on the workout strip ("Rest in 0:19"), not here too.
  const text = shortName(step, reps);
  if (left > 0 && left <= soonMs(plan.pace)) {
    // The ring ghosts the next band and the voice says it.
    return { text, soon: true, kind: step.kind, frac, next: next ? bandOf(next, mode, anchor) : undefined };
  }
  return { text, soon: false, kind: step.kind, frac };
}

/** Short step name for the dial: "Interval 2/5", "Rest". */
const shortName = (step, reps) => (step.kind === 'work' ? `Interval ${step.rep}/${reps}` : stepName(step, reps));

const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
};
const TILE = { hr: 'tile-hr', power: 'tile-watts' };

/**
 * Fill a dial's gap pill in its fixed slots; the words go to screen
 * readers only.
 * @param {string} id
 * @param {{shape: string, glyph: string, n: string, unit: string}} p
 * @param {string} label
 */
function setGap(id, p, label) {
  const el = $(id);
  if (!el) return;
  if (!el.firstElementChild) el.innerHTML = '<i class="ga"></i><b class="gn"></b><small class="gu"></small>';
  if (el.dataset.shape !== p.shape) el.dataset.shape = p.shape;
  const [a, n, u] = el.children ?? [];
  if (!u) return void (el.textContent = label); // no slots (bare DOM): plain words
  for (const [node, text] of [[a, p.glyph], [n, p.n], [u, p.unit]]) if (node.textContent !== text) node.textContent = text;
  if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
}

/**
 * The target line under a dial that isn't the coached one: the coached
 * band, as a ceiling during a rest ("power ≤ 110"). Short enough to sit on
 * one line between the side readings (persona audit: fit); the big dial
 * already shows its own unit, and this band's unit is the label's.
 * @param {{mode: 'hr'|'power', low: number, high: number, ceilingOnly?: boolean}} coach
 */
export function otherBand(coach) {
  const [k, v] = otherBandParts(coach);
  return `${k} ${v}`;
}

/** otherBand split into its small label and its value ("power", "≤ 110"). */
const otherBandParts = (coach) => {
  const name = coach.mode === 'hr' ? 'HR' : 'power';
  return coach.ceilingOnly ? [name, `≤ ${coach.high}`] : [name, `${coach.low}–${coach.high}`];
};

/**
 * Fill a target line as a small label and a big value, so the line fits
 * between the side readings (persona audit: fit at 412 px).
 * @param {string} id
 * @param {[string, string]|null} parts
 */
function setBand(id, parts) {
  const el = $(id);
  if (!el) return;
  const [k, v] = parts ?? ['', ''];
  if (!el.firstElementChild) el.innerHTML = '<small class="bk"></small> <span class="bv"></span>';
  const [kn, vn] = el.children ?? [];
  if (!vn) return void (el.textContent = parts ? `${k} ${v}` : '');
  if (kn.textContent !== k) kn.textContent = k;
  if (vn.textContent !== v) vn.textContent = v;
}

/**
 * Once a second: bring the phase's lead metric up as the big dial, and put
 * the workout on it.
 * @param {{mode: 'hr'|'power', low: number, high: number, anchors: {hr: number, power: number}, settling?: boolean, ceilingOnly?: boolean}} coach
 * @param {import('./plan.js').Plan|null} plan
 * @param {{hr: number|null, watts: number|null, rpm?: number|null}} live
 * @param {number} [now] ms
 */
export function renderDialTarget(coach, plan, live, now = Date.now()) {
  const mode = coach.mode;
  const other = mode === 'hr' ? 'power' : 'hr';
  const anchor = coach.anchors[mode];
  const step = plan && !plan.done ? plan.current() : null;
  const hero = focusHero(step, mode);
  if (document.body.dataset.riding === 'true') heroOn(hero, true);
  const fall = noteHr(now, live.hr);
  const drop = step?.kind === 'rest' ? fall : null;
  const tag = dialTag(plan, mode, anchor);
  const g = gap(mode === 'hr' ? live.hr : live.watts, coach.low, coach.high);

  const tile = $(TILE[mode]);
  const recovering = mode === 'hr' && drop && g && g.dir !== 'up';
  if (tile) {
    tile.dataset.kind = tag.kind;
    tile.dataset.soon = String(tag.soon);
    tile.dataset.gap = !g ? '' : recovering || (coach.settling && g.dir !== 'in') ? 'settling' : g.dir;
  }
  const heroTile = $(TILE[hero]);
  const heroV = hero === 'hr' ? live.hr : live.watts;
  if (heroTile) heroTile.dataset.flow = hero === mode ? flowLevel(heroV, coach.high) : heroV ? '2' : '0';
  set(`dt-${mode}`, hero === mode ? tag.text : '');
  if (recovering) setGap(`dg-${mode}`, recoveryParts(drop), recoveryText(drop));
  else setGap(`dg-${mode}`, gapParts(g, mode, coach.settling), gapText(g, mode, coach.settling));
  setBand(`db-${mode}`, ['target', `${coach.low}–${coach.high}`]);

  const off = $(TILE[other]);
  const lead = hero === other;
  if (off) {
    off.dataset.kind = tag.kind;
    off.dataset.soon = String(lead && tag.soon);
    off.dataset.gap = lead && other === 'hr' && drop ? 'settling' : '';
  }
  set(`dt-${other}`, lead ? tag.text : '');
  const rec = lead && other === 'hr' ? drop : null;
  setGap(`dg-${other}`, recoveryParts(rec), recoveryText(rec));
  setBand(`db-${other}`, lead ? otherBandParts(coach) : null);

  const scale = (lo, hi) => [lo / anchor, hi / anchor];
  updateRingTime($(`zr-${hero}`), tag.frac, hero === mode && tag.next ? scale(...tag.next) : null);
  updateRingTime($(`zr-${hero === mode ? other : mode}`), null, null);
  document.body.dataset.dialed = 'true';
  renderOutputMap(coach, plan, live, bandOf);
  renderPillars(coach, live, step?.kind ?? null, hero);
  renderLab(live, coach);
  renderIcons(live);
}
