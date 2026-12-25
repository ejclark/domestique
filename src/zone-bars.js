/**
 * Focus as zones in one dimension (Eric, Dec 19: "if we're managing heart
 * rate, we care about zones which is one dimensional... is there other
 * information that is objectively more valuable?"). A Lab layout to test
 * against the trace: each metric is a big number over a bar of its zones,
 * equal width each because a zone is a range you're in, not a distance.
 * The bar carries the live marker, the target bracket and, for heart rate,
 * an arrow to where it's heading in 20 s (it trails power by 30 to 90 s,
 * the one thing the trace's time axis gave). The space saved tells the
 * ride's story: time in the harder zones so far.
 *
 * Text uses the trace's classes, so the page audit measures it the same way.
 */
import { ZONES, zoneOf, meaningOf, plainWord, driftLine, driftWhy } from './zone-style.js';
import { direction } from './trace.js';
import { clock } from './zones.js';

export const W = 400;
export const H = 306;
const X0 = 12;
const X1 = 388;
const COLOR = { power: 'var(--power)', hr: 'var(--hr)', rpm: 'var(--cadence)' }; // theme.css tokens (H1)
const NAME = { power: 'POWER', hr: 'HEART RATE' };
// Off its guide, the uncoached row points back to the coached metric: bare "below guide" on heart rate read
// as "raise it", the way round 11's testers read the heading arrow (W2 round 3).
const FOLLOW = { power: 'power', hr: 'HR' };
/** What a lost sensor's fallback rides by, in the row's few words (spotlight.js fallbackTarget). */
const BY = { power: 'power', hr: 'heart rate', feel: 'feel' };
/** Where each zone bar starts and ends, as a share of its anchor. */
const ENDS = { power: [0, 2], hr: [0.5, 1.05] };
const f1 = (n) => n.toFixed(1);

/**
 * Position 0 to 1 along a bar of equal-width zones.
 * @param {'power'|'hr'} m @param {number} v @param {number} anchor
 */
export function barPos(m, v, anchor) {
  const zones = ZONES[m];
  const f = v / anchor;
  const n = zones.length;
  for (let i = 0; i < n; i++) {
    const lo = i === 0 ? ENDS[m][0] : zones[i].lo;
    const hi = i === n - 1 ? ENDS[m][1] : zones[i].hi;
    if (f < hi || i === n - 1) return Math.max(0, Math.min(1, (i + Math.max(0, Math.min(1, (f - lo) / (hi - lo)))) / n));
  }
  return 1;
}

/**
 * Where heart rate is heading in 30 s, from the slope of the last 30 s.
 * @param {{t: number, hr: number|null}[]} history
 * @returns {number|null}
 */
export function heading(history, sec = 20) {
  const pts = history.filter((h) => Number.isFinite(h.hr)).slice(-sec);
  if (pts.length < 10) return null;
  const t0 = pts[0].t;
  const xs = pts.map((p) => (p.t - t0) / 1000);
  const ys = pts.map((p) => p.hr);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const num = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  if (!den) return null;
  return ys[ys.length - 1] + (num / den) * sec; // a short horizon: heart rate bends as it nears its level
}

// under a minute in seconds, so a first short interval counts at once (a 35 s effort is not 'no time')
/**
 * The zone a target band asks for, in words: "Z5", or "Z2–Z3" for a band across two.
 * Edges read half a unit inside, so a band ending on a zone's top edge (110 W on a
 * 200 W FTP) names that zone, not the next.
 * @returns {{i: number, key: string}|null}
 */
export function targetZone(m, band, anchor) {
  if (!band) return null;
  const a = zoneOf(m, band[0] + 0.5, anchor);
  const b = zoneOf(m, band[1] - 0.5, anchor);
  if (!a || !b) return null;
  return a.i === b.i ? a : { i: -1, key: `${a.key}\u2013${b.key}` };
}

const mins = (ms) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60000)} min`);

/**
 * Estimated width of a string in panel units: the page audit's measure
 * (tools/audit/page.mjs width, off deploy screenshots), so a line chosen to
 * fit here is the line the audit passes.
 */
export const textW = (str, size) => [...str].reduce((t, ch) => t + size * (ch === ' ' ? 0.3 : /[0-9]/.test(ch) ? 0.6 : /[A-Z▲▼✓]/.test(ch) ? 0.75 : 0.46), 0);

/** Seconds before a step change that the coached row turns into the countdown (F-22). */
export const COUNT_S = 10;
/** A hold this long or longer counts as a steady block: its time left leads the row (F-60). */
export const STEADY_MS = 5 * 60000;
/** The next step's kind in the countdown's few words. */
const KIND_WORD = { work: 'Interval', rest: 'Rest', cooldown: 'Cool-down', warmup: 'Warm-up' };

export { coachedWords } from './state-words.js'; // moved: one vocabulary for every screen (migration plan step 2)
import { coachedWords } from './state-words.js';

/**
 * The zone line under the status: the zone you're in and the one the step
 * asks for (or, near max, the easy one), and the time left, as much as fits
 * the row (216 units at 14.5): "now Z3 Tempo · target Z5 · 2:48 left", or
 * shorter forms.
 * @param {{now: {key: string, name: string}|null, target: string|null, tail: string, clockTail?: boolean}} s
 *   clockTail: the tail is the step's time left (kept before the zone you're in)
 */
export function zoneLine({ now, target, tail, clockTail = true }) {
  const t = tail ? ` \u00B7 ${tail}` : '';
  // a step's clock outranks the zone you're in (live-03); a zone's meaning ("3–8 min efforts") doesn't
  const forms = [
    now && target && `now ${now.key} ${now.name} \u00B7 ${target}${t}`,
    !clockTail && now && target && `now ${now.key} ${now.name} \u00B7 ${target}`,
    now && target && `now ${now.key} \u00B7 ${target}${t}`,
    !clockTail && now && target && `now ${now.key} \u00B7 ${target}`,
    target && `${target}${t}`,
    now && `now ${now.key} ${now.name}${t}`,
    now && `now ${now.key}${t}`,
  ].filter(Boolean);
  return forms.find((f) => textW(f, 14.5) <= 216) ?? forms[forms.length - 1] ?? '';
}

/**
 * @param {{live: {watts: number|null, hr: number|null, rpm: number|null}, ftp: number, maxHr: number,
 *   band: {power?: number[], hr?: number[]}, lead: 'power'|'hr', hrHeading?: number|null,
 *   zoneMs?: {power: number[], hr: number[]}, drift?: number|null, leftMs?: number|null, inBandMs?: number|null}} d
 *   inBandMs: time in the coached band so far (coach.totals), led with on a heart-rate ride (F-47)
 *   leftMs: time left in the workout step, for the coached row's countdown words
 * @param {string[]} [d.lost] sensors gone quiet (sensors.js SensorWatch)
 * @param {{by: 'power'|'hr'|'feel', detail: string}|null} [d.fallback] what to ride by while the coached sensor is lost
 * @param {{kind: 'ease'|'spike'|'easing', to?: object}|null} [d.hot] heart rate near max (heart-guard.js hotHeart)
 * @param {boolean} [d.capped] heart rate came down from near max at this band (coach.pushHeld): no push asked (state-words.js REBUILD, P-210)
 * @param {string|null} [d.nextKind] the next step's kind (work, rest...), for the countdown's words
 * @param {string|null} [d.stepKind] this step's kind: in a rest or cool-down easier is fine, never "go harder"
 */
export function zoneBarsSvg({ live, ftp, maxHr, band = {}, lead = 'power', hrHeading = null, zoneMs = null, drift = null, next = null, nextIn = null, held = false, leftMs = null, whyOpen = false, lost = [], fallback = null, hot = null, nextKind = null, stepKind = null, inBandMs = null, capped = false }) {
  const parts = [];
  const said = [];
  // the coached metric's row goes on top, so the first thing the eye lands on is the instruction
  const order = lead === 'hr' ? ['hr', 'power'] : ['power', 'hr'];
  // one zone on screen (round 5 B): the other row is a number and a plain word, no bar, so it sits
  // closer, under a full-width slot kept for the drift line (kept empty, so rows never jump)
  const rows = { [order[0]]: 8, [order[1]]: 150 };
  // drift is heart rate against power: stale the moment either sensor is lost (ho-08)
  const drifting = live.hr != null && !lost.includes('hr') && !lost.includes('power') && driftLine(drift) != null;
  const leadLost = lost.includes(lead) && (lead === 'power' ? live.watts : live.hr) == null;
  // the last COUNT_S seconds before a step change: the countdown and the next step are the biggest thing on
  // the coached row, the number smaller but still primary size (F-22: an older rider without glasses reads
  // only the biggest thing, and it was watts while "rest in 10 s" sat small)
  const leadV = lead === 'power' ? live.watts : live.hr;
  const counting = Boolean(next?.[lead]) && Number.isFinite(nextIn) && nextIn <= COUNT_S && leadV != null && !held && !leadLost;
  // on target in a hold, time left leads the coached row (F-60); the other row's number steps down so it stays the biggest
  const leadWords = leadV != null && !held && !leadLost && zoneOf(lead, leadV, lead === 'power' ? ftp : maxHr) ? coachedWords({ dir: direction(leadV, band[lead]), gap: gapOf(leadV, band[lead]), unit: lead === 'power' ? 'W' : 'bpm', hot: hot?.kind === 'ease' ? hot : null, ceiling: stepKind === 'rest' || stepKind === 'cooldown', capped }) : null;
  const holding = !counting && leadWords && !leadWords.act && Number.isFinite(leftMs) && leftMs >= 1000 && !next?.[lead]
    && (['cooldown', 'warmup', 'rest'].includes(stepKind) || leftMs >= STEADY_MS);
  // on target with a band and nothing due (an interval's middle, a short hold): the zone you're in, named as on target,
  // leads the coached row (F-43: older riders without glasses asked "which zone, is it the right one?" and saw watts)
  const zoneLed = !counting && !holding && Boolean(leadWords) && !leadWords.act && !leadWords.pill && leadWords.sayDir === 'ok'
    && direction(leadV, band[lead]) === 'ok' && !next?.[lead];
  /** The coached row's zone strip, its caption and markers; by is the strip's top (F-43 rows sit it lower). */
  const drawBar = ({ m, v, z, anchor, easing, by, bh = 22 }) => {
  const pk = bh < 22 ? 0.7 : 1; // keys stay 14.5 (the 7 arcmin label floor) // a slimmer strip under an action row: smaller keys and pointers
  const n = ZONES[m].length;
  const zw = (X1 - X0) / n;
  if (v == null) parts.push(`<rect class="zb-bar-empty" data-m="${m}" x="${X0}" y="${by}" width="${X1 - X0}" height="${bh}" rx="3"/>`);
  for (let i = 0; i < n; i++) parts.push(`<rect class="zb-seg" data-m="${m}" data-z="${i + 1}"${z && z.i === i ? ' data-lit="true"' : ''}${v == null ? ' data-empty="true"' : ''} x="${f1(X0 + i * zw + 1)}" y="${by}" width="${f1(zw - 2)}" height="${bh}" rx="3"/>`);
  for (let i = 0; i < n; i++) parts.push(`<text class="zb-key"${z && z.i === i ? ' data-lit="true"' : ''} x="${f1(X0 + (i + 0.5) * zw)}" y="${f1(by + bh * (pk < 1 ? 0.8 : 0.73))}" font-size="14.5" text-anchor="middle">${i + 1}</text>`);
  // what the strip counts and which zone is lit, in words under it (round 9: a bare "1 2 3 4 5 6 7" had no
  // label or scale); in the drift slot, so it steps aside while the drift line needs it (never stacked)
  const cap = zoneCaption(m, z);
  said.push(z ? `${NAME[m].toLowerCase()} zone ${z.i + 1} of ${n}` : cap.toLowerCase());
  if (!drifting) parts.push(`<text class="tr-mean zb-cap" x="${X0}" y="${CAP_Y}" font-size="14.5">${cap}</text>`);
  // near max on a power row, the bracket marks the easy band to ride to, not the interval's (F-35)
  const bracket = easing && m === 'power' && hot.to?.band ? hot.to.band : band[m];
  if (bracket && !(v == null && lost.includes(m))) {
    const a = X0 + barPos(m, bracket[0], anchor) * (X1 - X0);
    const c = X0 + barPos(m, bracket[1], anchor) * (X1 - X0);
    // corner stubs above and below the strip, not full sides: a side through the strip ran over the zone digit it
    // sat on, so where to aim read two ways (P-310, UI audit)
    const t0 = by - 5, t1 = by + 3, b0 = by + bh - 2, b1 = by + bh + 5;
    parts.push(`<path class="zb-target" data-m="${m}" d="M${f1(a)},${t0} L${f1(a)},${t1} M${f1(c)},${t0} L${f1(c)},${t1} M${f1(a)},${b0} L${f1(a)},${b1} M${f1(c)},${b0} L${f1(c)},${b1} M${f1(a)},${t0} L${f1(c)},${t0} M${f1(a)},${b1} L${f1(c)},${b1}"/>`);
  }
  // the next step's target, dashed, in its last 15 s: where to be next (Eric, Dec 19), as
  // TrainerRoad and Zwift show the coming block; on the coached bar only
  if (m === lead && next?.[m]) {
    const a = X0 + barPos(m, next[m][0], anchor) * (X1 - X0);
    const c = X0 + barPos(m, next[m][1], anchor) * (X1 - X0);
    parts.push(`<rect class="zb-next" data-m="${m}" x="${f1(a)}" y="${by - 8}" width="${f1(Math.max(6, c - a))}" height="${bh + 16}" rx="4"/>`);
  }
  if (v != null) {
    const x = X0 + barPos(m, v, anchor) * (X1 - X0);
    if (m === 'hr' && Number.isFinite(hrHeading) && Math.abs(hrHeading - v) >= 2) {
      const hx = X0 + barPos(m, hrHeading, anchor) * (X1 - X0);
      // only where the arrowhead clears the pointer's lower tip (7 wide each side) and its own 7-long head (P-310)
      if (Math.abs(hx - x) >= 16) parts.push(`<g class="zb-heading"><line x1="${f1(x + (hx > x ? 9 : -9))}" x2="${f1(hx)}" y1="${by + bh + 8}" y2="${by + bh + 8}"/><path d="M${f1(hx)},${by + bh + 8} l${hx > x ? -7 : 7},-5 l0,10 z"/></g>`);
    }
    // pointers above and below the bar, so the zone number inside stays readable
    parts.push(`<path class="zb-mark" data-m="${m}" d="M${f1(x)},${by - 1} l${f1(-7 * pk)},${f1(-11 * pk)} l${f1(14 * pk)},0 z M${f1(x)},${by + bh + 1} l${f1(-7 * pk)},${f1(11 * pk)} l${f1(14 * pk)},0 z"/>`);
  }
  };
  for (const m of order) {
    const top = rows[m];
    const v = m === 'power' ? live.watts : live.hr;
    const anchor = m === 'power' ? ftp : maxHr;
    const z = zoneOf(m, v, anchor);
    const shown = v == null ? '--' : String(Math.round(v));
    said.push(`${NAME[m].toLowerCase()} ${shown}`);
    const tx = 172;
    const u = m === 'power' ? 'W' : 'bpm';
    if (counting && m === lead) {
      countdownRow({ parts, m, top, shown, u, upcoming: next[m], now: band[m], nextIn, nextKind, words: coachedWords({ dir: direction(v, band[m]), gap: gapOf(v, band[m]), unit: u, hot, ceiling: stepKind === 'rest' || stepKind === 'cooldown', capped }) });
      continue;
    }
    // an action due: the push cue is the biggest thing on the row (F-43, blind round Dec 19: glance ease 7.0 vs 3.75)
    if (m === lead && v != null && !held && !leadLost && z) {
      const easing = hot?.kind === 'ease';
      const w = coachedWords({ dir: direction(v, band[m]), gap: gapOf(v, band[m]), unit: u, hot: easing ? hot : null, ceiling: stepKind === 'rest' || stepKind === 'cooldown', capped });
      if (w?.act && w.pill) {
        const up = next?.[m];
        const nz = up ? zoneOf(m, (up[0] + up[1]) / 2, anchor) : null;
        const mean = up ? `next ${nz ? `${nz.key} ` : ''}${Math.round(up[0])}\u2013${Math.round(up[1])} ${u}${Number.isFinite(nextIn) ? ` in ${Math.max(1, Math.round(nextIn))} s` : ''}` : zoneMean({ m, z, band, anchor, leftMs, easing, hot, ftp, words: w });
        actRow({ parts, m, top, shown, u, words: w, mean, hot: easing ? hot : null });
        drawBar({ m, v, z, anchor, easing, by: top + 88, bh: 18 });
        continue;
      }
      // on target in a cool-down, warm-up, rest or long steady hold: time left is the biggest reading (F-60, round 10:
      // older riders without glasses asked "how long is left" and saw "110 W" biggest; 3 of 3 asked for this)
      if (holding) {
        timeRow({ parts, m, top, shown, u, words: w, leftMs, mean: zoneMean({ m, z, band, anchor, leftMs: null, easing, hot, ftp, words: w }) });
        drawBar({ m, v, z, anchor, easing, by: top + 88, bh: 18 });
        continue;
      }
      if (zoneLed) {
        zoneRow({ parts, m, top, shown, u, z, words: w, mean: zoneMean({ m, z, band, anchor, leftMs, easing, hot, ftp, words: w }) });
        drawBar({ m, v, z, anchor, easing, by: top + 88, bh: 18 });
        continue;
      }
    }
    parts.push(`<text class="tr-name" data-m="${m}" x="${X0}" y="${top + 16}" font-size="14.5" fill="${COLOR[m]}">${NAME[m]}</text>`);
    // while the coached row counts down, the other row's number steps down too (still primary size), so the
    // countdown is the biggest thing on the panel (F-22)
    const numSize = counting || holding || zoneLed ? 40 : 50;
    parts.push(`<text class="tr-num" data-m="${m}"${v == null ? ' data-empty="true"' : ''} x="${X0}" y="${top + 62}" font-size="${numSize}" fill="${COLOR[m]}">${shown}</text>`);
    const numW = shown.length * numSize * 0.6;
    parts.push(`<text class="tr-unit" data-m="${m}" x="${f1(X0 + numW + 6)}" y="${top + 62}" font-size="15">${u}</text>`);
    // a sensor that never reported says so in words: "--" over an empty bar read as broken (W2 round 1)
    // a sensor that was reading and went quiet says "signal", the word a partner's lost link uses (riders-draw.js)
    const gone = v == null && lost.includes(m);
    if (v == null) parts.push(`<text class="tr-mean" data-m="${m}" data-empty="true" x="${tx}" y="${top + 16}" font-size="17">no ${NAME[m].toLowerCase()} ${gone ? 'signal' : 'reading'}</text>`);
    // the coached sensor gone: what to ride by now in its place, never its old target (held-out ho-08, ho-09)
    if (gone && m === lead) {
      // heart rate near max wins: its easy spin is the one by-feel instruction (F-36)
      const easy = hot?.kind === 'ease' ? hot.to : null;
      const f = easy ? { by: easy.by, detail: 'HR near max: ease off' } : fallback ?? { by: 'feel', detail: 'same effort as before' };
      const verb = lead === 'power' ? 'keep it by' : 'ride by';
      const word = easy ? easy.pill : `${verb} ${BY[f.by]}`;
      parts.push(`<text class="tr-mean" data-m="${m}" data-fallback="true" x="${tx}" y="${top + 36}" font-size="14.5">${f.detail}</text>`);
      parts.push(`<rect class="tr-act" x="${tx - 6}" y="${top + 44}" width="${f1(word.length * 17 * 0.58 + 12)}" height="22" rx="6"/>`);
      parts.push(`<text class="tr-state" data-m="${m}" data-dir="lost" data-coached="true" x="${tx}" y="${top + 60}" font-size="17">${word}</text>`);
    }
    // in a step's last seconds the coached row's meaning line gives way to what's next, in the plan's
    // cyan: the dashed box alone didn't say what it was or when (W2 round 2)
    const upcoming = m === lead && next?.[m] ? next[m] : null;
    // the row that isn't coached: its number and a plain word on the zone tag's line, never a zone name
    // (heart rate's 1-5 beside power's 1-7 read as two answers to "which zone?", live-10)
    if (z && m !== lead) parts.push(`<text class="tr-mean" data-m="${m}" data-plain="true" x="${tx}" y="${top + 16}" font-size="17">${plainWord(m, z.i)}</text>`);
    // what the coached row says: one plain direction on the top line, the zones under it (F-40)
    const easing = hot?.kind === 'ease' && !held && !leadLost && v != null;
    const words = m === lead && z && !held && !leadLost ? coachedWords({ dir: direction(v, band[m]), gap: gapOf(v, band[m]), unit: u, hot: easing ? hot : null, ceiling: stepKind === 'rest' || stepKind === 'cooldown', capped }) : null;
    if (z && m === lead) {
      if (words) parts.push(`<text class="tr-dir" data-m="${m}" data-dir="${words.sayDir}" x="${tx}" y="${top + 16}" font-size="17">${words.say}</text>`);
      else parts.push(`<text class="tr-zone" data-m="${m}" data-z="${z.i + 1}" x="${tx}" y="${top + 16}" font-size="17">${z.key} ${z.name}</text>`);
      const mean = zoneMean({ m, z, band, anchor, leftMs, easing, hot, ftp, words });
      if (!upcoming) parts.push(`<text class="tr-mean" data-m="${m}" x="${tx}" y="${top + 36}" font-size="14.5">${mean}</text>`);
    }
    if (upcoming) {
      const nz = zoneOf(m, (upcoming[0] + upcoming[1]) / 2, anchor);
      const when = Number.isFinite(nextIn) ? ` in ${Math.max(1, Math.round(nextIn))} s` : '';
      parts.push(`<text class="tr-next" data-m="${m}" x="${tx}" y="${top + 36}" font-size="17">next ${nz ? `${nz.key} ` : ''}${Math.round(upcoming[0])}\u2013${Math.round(upcoming[1])} ${m === 'power' ? 'W' : 'bpm'}${when}</text>`);
    }
    // stopped: the workout waits, so the coached row says so in the plan's cyan in place of the
    // instruction (the voice says "on hold" too; an arrow here contradicted it, live-11), and the
    // guide row has nothing to follow
    if (held && m === lead) parts.push(`<text class="tr-next" data-m="${m}" data-hold="true" x="${tx}" y="${top + 60}" font-size="17">On hold \u00B7 roll to resume</text>`);
    const dir = held || leadLost ? null : direction(v, band[m]);
    // the coached sensor gone and this row is what to ride by now: say so, never "follow" a number that's gone
    if (leadLost && m !== lead && v != null && fallback?.by === m) {
      parts.push(`<text class="tr-state" data-m="${m}" data-dir="fallback" data-coached="false" x="${tx}" y="${top + 60}" font-size="17">ride by ${BY[m]} now</text>`);
    }
    // heart rate near max speaks on its row even with no guide to judge it by (a free ride, a short step)
    const hotRow = Boolean(hot && m === 'hr' && v != null && !held && !leadLost);
    if (m === lead && words) {
      // the coached push cue: how far, or where to ease to, in a filled amber pill (a shape of its own, so
      // amber isn't read as zone 4, round 11); on target the status line says it all
      if (words.act && words.pill) parts.push(`<rect class="tr-act" x="${tx - 6}" y="${top + 44}" width="${f1(words.pill.length * 17 * 0.58 + 12)}" height="22" rx="6"/>`);
      if (words.pill) parts.push(`<text class="tr-state" data-m="${m}" data-dir="${words.pillDir}" data-coached="true"${easing ? ` data-hot="${hot.kind}"` : ''} x="${tx}" y="${top + 60}" font-size="17">${words.pill}</text>`);
    } else if (m !== lead && (dir || hotRow)) {
      let word = { up: `below guide \u00B7 follow ${FOLLOW[lead]}`, down: `above guide \u00B7 follow ${FOLLOW[lead]}`, ok: 'in guide' }[dir];
      // heart rate near max (heart-guard.js): on a steady effort an ease-off line, never "follow power" over
      // a power row asking for more (F-21); in a hard interval it's expected and power keeps coaching
      const act = false;
      if (hotRow) {
        // easing off near max: the coached row above carries the instruction and its number, so this row
        // names the cause quietly instead of a second amber pill (F-36: one instruction)
        word = { ease: 'near your max', spike: 'normal in hard efforts', easing: 'let it come down' }[hot.kind] ?? word;
      }
      // the power guide under a heart-rate row easing off near max: never "below guide · follow HR" (F-35)
      if (m === 'power' && hot?.kind === 'ease' && dir === 'up') word = null;
      if (act && word) parts.push(`<rect class="tr-act" x="${tx - 6}" y="${top + 44}" width="${f1(word.length * 17 * 0.58 + 12)}" height="22" rx="6"/>`);
      if (word) parts.push(`<text class="tr-state" data-m="${m}" data-dir="${dir ?? 'none'}" data-coached="false"${hotRow ? ` data-hot="${hot.kind}"` : ''} x="${tx}" y="${top + 60}" font-size="17">${word}</text>`);
    }
    // the zone bar, on the coached row only: equal-width zones, the one you're in lit
    if (m !== lead) continue;
    drawBar({ m, v, z, anchor, easing, by: top + 80 }); // clear of the push cue above, so the pointer never touches its words
  }
  // drift, action first, full width between the rows (live-09); the why is one tap away (below the
  // panel) and spoken once (spotlight.js). An outline, not the filled pill: the band's pill acts first
  if (drifting && !counting) {
    const dl = driftLine(drift);
    parts.push(`<rect class="zb-drift-box" x="${X0 - 4}" y="125" width="${f1(dl.length * 15.5 * 0.58 + 12)}" height="23" rx="6"/>`);
    parts.push(`<text class="tr-mean" data-m="hr" data-drift="true" x="${X0 + 2}" y="142" font-size="15.5">${dl}</text>`);
  }
  // cadence as a tip: one line
  const rpm = live.rpm == null ? '--' : Math.round(live.rpm);
  parts.push(`<text class="tr-name" data-m="rpm" x="${X0}" y="250" font-size="14.5" fill="${COLOR.rpm}">CADENCE</text>`);
  if (live.rpm == null) parts.push(`<text class="tr-mean" data-m="rpm" data-empty="true" x="${X0 + 92}" y="254" font-size="17">no cadence reading</text>`);
  else parts.push(`<text class="tr-num" data-m="rpm" x="${X0 + 92}" y="254" font-size="34" fill="${COLOR.rpm}">${rpm}</text><text class="tr-unit" data-m="rpm" x="${X0 + 92 + String(rpm).length * 34 * 0.6 + 5}" y="254" font-size="15">rpm</text>`);
  said.push(`cadence ${rpm}`);
  // current speed on the same row; from power indoors, so marked as an estimate
  if (Number.isFinite(live.mph)) {
    const est = live.speedSource === 'power' ? ' est.' : '';
    parts.push(`<text class="tr-num" data-m="speed" x="${X1}" y="254" font-size="34" text-anchor="end" fill="${COLOR.rpm}">${live.mph.toFixed(1)}</text><text class="tr-unit" data-m="speed" x="${X1}" y="274" font-size="14.5" text-anchor="end">mph${est}</text>`);
  }
  // the ride's story so far: time in the hard zones
  // on a heart rate ride (Eric's free rides) the story counts the zones being coached
  if (zoneMs) {
    const p = zoneMs.power;
    const h = zoneMs.hr ?? [];
    const byHr = lead === 'hr';
    const hard = (byHr ? [['Z4', h[3] ?? 0], ['Z5', h[4] ?? 0]] : [['Z4', p[3]], ['Z5', p[4]], ['Z6+', (p[5] ?? 0) + (p[6] ?? 0)]]).filter(([, ms]) => ms >= 5000);
    const head = byHr ? 'Heart rate this ride' : 'This ride';
    // stopped: the story gives way to what a stop holds; the ride bar's clock is elapsed time and runs on,
    // the workout and moving time wait (metrics.js), so it says both (live-11)
    const zones = hard.length ? `${head}: ${hard.map(([k, ms]) => `${k} ${mins(ms)}`).join(' · ')}` : (byHr ? `${head}: no Z4 or Z5 yet` : `${head}: no time in Z4 or harder yet`);
    // by heart rate the band is the goal, so its time leads, in the words the voice uses ("12 minutes in
    // band so far", coach.js statusLine) and named as the band's: zone minutes alone read as the answer
    // to "how long in my band" (F-47). The zones follow only when both fit the row.
    // (not while the strap is lost: the band can't be read, so nothing on screen may read "in your band", F-1)
    const inBand = byHr && Number.isFinite(inBandMs) && !lost.includes('hr') ? `Time in your band: ${mins(inBandMs)}` : '';
    const zonesShort = hard.length ? `HR ${hard.map(([k, ms]) => `${k} ${mins(ms)}`).join(' · ')}` : '';
    const both = inBand && zonesShort ? `${inBand} · ${zonesShort}` : inBand;
    const line = held ? 'Stopped: workout waits, ride clock runs' : inBand ? (textW(both, 17) <= X1 - X0 ? both : inBand) : zones;
    parts.push(`<text class="tr-mean zb-story" x="${X0}" y="296" font-size="17">${line}</text>`);
  }
  if (drifting) said.push(driftLine(drift));
  const svg = `<svg class="trace-svg zb" viewBox="0 0 ${W} ${H}" role="img" aria-label="${said.join(', ')}" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
  // the reason behind the drift line, a tap away: why, whether it's bad, what to do (live-09)
  const why = drifting ? `<details class="zb-why"${whyOpen ? ' open' : ''}><summary>Why drink?</summary><p>${driftWhy(drift)}</p></details>` : '';
  return { svg, html: svg + why };
}

/** The baseline of the strip's caption: under the bar's lower pointer (to 122), inside the drift slot (125 to 148). */
const CAP_Y = 138;

/**
 * The words under the coached zone strip: whose zones, how many, and the one
 * lit. "Power zones 1 to 7: you're in zone 4"; with no reading, the scale alone.
 * Zone numbers as words, not "Z4" tags: the zone line above already names the
 * zone, and a second tag would read as a second answer (live-10).
 * @param {'power'|'hr'} m @param {{i: number}|null} z
 */
export function zoneCaption(m, z) {
  const k = ZONES[m].length;
  return `${m === 'power' ? 'Power' : 'Heart rate'} zones 1 to ${k}${z ? `: you're in zone ${z.i + 1}` : ''}`;
}

/** How far a value sits outside a band, in whole units (0 inside or with no band). */
function gapOf(v, b) {
  if (v == null || !b) return 0;
  return v < b[0] ? Math.round(b[0] - v) : v > b[1] ? Math.round(v - b[1]) : 0;
}

/**
 * The coached row in a step's last COUNT_S seconds (F-22): the countdown and
 * the next step biggest, in the plan's cyan, "Rest in 10 s" over "then ease
 * to 80–110 W" (the next step's band, as the voice says it), and the live number under them at
 * 34 units, still primary size from the saddle, with its push cue beside it.
 * No zone bar for these seconds: the words say where to be next. The count
 * takes the largest size that fits the row (56, else 50 or 46 units), always
 * over the other row's number (40 while counting).
 */
/**
 * The coached row's zone line: where you are, the zone the step asks for and the time left (live-03,
 * live-10, H2, F-35). Shared by the normal row and the action row.
 */
function zoneMean({ m, z, band, anchor, leftMs, easing, hot, ftp, words }) {
  // the zone line names the zone the step asks for, so "is this the right zone?" reads off the
  // screen (live-10); near max it names the easy zone instead, never the interval's (F-35)
  const tz = targetZone(m, band[m], anchor);
  // in a workout step it ends with the time left, worded as a countdown: a bare "1:20" beside
  // "Interval 1 of 5" read as time done, and a hold length ("3–8 min efforts") as time to go (live-03)
  const tail = Number.isFinite(leftMs) ? `${clock(Math.max(0, leftMs))} left` : !easing && tz && tz.i >= 0 ? meaningOf(m, tz.i, null) : '';
  // a heart-rate band across two zones reads in bpm: "target Z2–Z3" beside "5 bpm less" told a rider
  // already in Z3 to ease while naming his zone as the target (H2)
  const tzLabel = tz && tz.i < 0 && m === 'hr' ? `${Math.round(band[m][0])}\u2013${Math.round(band[m][1])} bpm` : tz && tz.key;
  const easeBand = easing && hot.to?.band ? targetZone('power', hot.to.band, ftp) : null;
  // near max the zone line names the easy power zone on the power row; on a heart-rate row an easy power
  // zone isn't a heart-rate zone, so it names none (the pill says where to ease to)
  const target = easing ? (easeBand && m === 'power' ? `easy ${easeBand.key}` : null) : tz ? `target ${tzLabel}` : null;
  const mean = words ? zoneLine({ now: z, target, tail, clockTail: Number.isFinite(leftMs) }) : tz ? `target ${tzLabel}${tail ? ` \u00B7 ${tail}` : ''}` : meaningOf(m, z.i);
  return mean;
}

/**
 * An action due on the coached row: the push cue is the biggest thing (like the countdown, F-22), its
 * status, target zone and time left under it, the number at secondary size. Blind round Dec 19 (4
 * riders, two without reading glasses, pictures blurred to arm's length): glance ease 7.0 against 3.75
 * for the old small pill; 3 of 4 asked for the target zone back, so the line names it (F-43).
 */
/**
 * On target in a hold (cool-down, warm-up, rest, a long steady block): the time left is the biggest
 * reading, in the plan's words ("3:40 left"), the number at primary size beside it, then the status and
 * the zone line, then the slim zone strip (F-60). No amber box: amber means act now, and nothing is due.
 */
function timeRow({ parts, m, top, shown, u, words, leftMs, mean }) {
  const t = `${clock(Math.max(0, leftMs))} left`;
  const numW = textW(shown, 34) + 6 + textW(u, 15);
  const size = [50, 46, 42].find((fs) => textW(t, fs) * 1.12 + 14 + numW <= X1 - X0) ?? 38;
  parts.push(`<text class="tr-count" data-m="${m}" data-left="true" x="${X0}" y="${top + 34}" font-size="${size}">${t}</text>`);
  const nx = X0 + textW(t, size) * 1.12 + 14;
  parts.push(`<text class="tr-num" data-m="${m}" x="${f1(nx)}" y="${top + 34}" font-size="34" fill="${COLOR[m]}">${shown}</text>`);
  parts.push(`<text class="tr-unit" data-m="${m}" x="${f1(nx + textW(shown, 34) + 4)}" y="${top + 34}" font-size="15">${u}</text>`);
  parts.push(`<text class="tr-name" data-m="${m}" x="${X0}" y="${top + 56}" font-size="14.5" fill="${COLOR[m]}">${NAME[m]}</text>`);
  parts.push(`<text class="tr-dir" data-m="${m}" data-dir="${words.sayDir}" x="${f1(X0 + textW(NAME[m], 14.5) + 10)}" y="${top + 56}" font-size="16">${words.say}</text>`);
  const ms = [15, 14.5, 14].find((fs) => textW(mean, fs) <= X1 - X0) ?? 13.5;
  parts.push(`<text class="tr-mean" data-m="${m}" x="${X0}" y="${top + 74}" font-size="${ms}">${mean}</text>`);
}

/**
 * On target mid-step (F-43): the zone you're in, as "Z5 on target" in the on-target lime, is the biggest
 * reading (the status words under it, as the action and time rows keep theirs), so "which zone am I in, and is it the right one?" reads off the screen at arm's length. The number
 * keeps primary size (34) beside it, or under it beside the row's name when both don't fit; then the zone
 * line (target zone, time left) and the slim strip, as the action and time rows lay out. Always over the other
 * row's number (40 here).
 */
function zoneRow({ parts, m, top, shown, u, z, words, mean }) {
  const t = `${z.key} on target`;
  const numW = textW(shown, 34) + 6 + textW(u, 15);
  const wide = (fs) => textW(t, fs) * 1.12;
  const beside = [48, 46, 44, 42].find((fs) => wide(fs) + 14 + numW <= X1 - X0);
  const size = beside ?? 46;
  parts.push(`<text class="tr-lead" data-m="${m}" data-dir="ok" data-zone-led="true" x="${X0}" y="${top + 31}" font-size="${size}">${t}</text>`);
  let x = X0;
  let ly = top + 58;
  if (beside) {
    const nx = X0 + wide(size) + 14;
    parts.push(`<text class="tr-num" data-m="${m}" x="${f1(nx)}" y="${top + 31}" font-size="34" fill="${COLOR[m]}">${shown}</text>`);
    parts.push(`<text class="tr-unit" data-m="${m}" x="${f1(nx + textW(shown, 34) + 4)}" y="${top + 31}" font-size="15">${u}</text>`);
    parts.push(`<text class="tr-name" data-m="${m}" x="${X0}" y="${top + 58}" font-size="14.5" fill="${COLOR[m]}">${NAME[m]}</text>`);
    x = X0 + textW(NAME[m], 14.5) + 10;
  } else {
    parts.push(`<text class="tr-name" data-m="${m}" x="${X0}" y="${top + 58}" font-size="14.5" fill="${COLOR[m]}">${NAME[m]}</text>`);
    const nx = X0 + textW(NAME[m], 14.5) + 8;
    parts.push(`<text class="tr-num" data-m="${m}" x="${f1(nx)}" y="${top + 62}" font-size="34" fill="${COLOR[m]}">${shown}</text>`);
    parts.push(`<text class="tr-unit" data-m="${m}" x="${f1(nx + textW(shown, 34) + 4)}" y="${top + 62}" font-size="15">${u}</text>`);
    x = nx + textW(shown, 34) + 4 + textW(u, 15) + 12;
    ly = top + 62;
  }
  parts.push(`<text class="tr-dir" data-m="${m}" data-dir="${words.sayDir}" x="${f1(x)}" y="${ly}" font-size="16">${words.say}</text>`);
  const ms = [15, 14.5, 14].find((fs) => textW(mean, fs) <= X1 - X0) ?? 13.5;
  parts.push(`<text class="tr-mean" data-m="${m}" x="${X0}" y="${top + 76}" font-size="${ms}">${mean}</text>`);
}

function actRow({ parts, m, top, shown, u, words, mean, hot }) {
  // the number keeps primary size (34, the audit's 16 arcmin) on the cue's line, to its right
  const numW = textW(shown, 34) + 6 + textW(u, 15);
  const wOf = (fs) => textW(words.pill, fs) * 1.18 + 16; // the arrow and bold digits run wider than textW's estimate
  const size = [36, 34, 30].find((fs) => wOf(fs) + 14 + numW <= X1 - X0) ?? 28;
  const boxW = wOf(size);
  parts.push(`<rect class="tr-act" x="${X0 - 4}" y="${f1(top + 32 - size * 0.95)}" width="${f1(boxW)}" height="${f1(size * 1.2)}" rx="10"/>`);
  parts.push(`<text class="tr-state" data-m="${m}" data-dir="${words.pillDir}" data-coached="true"${hot ? ` data-hot="${hot.kind}"` : ''} x="${X0 + 2}" y="${top + 32}" font-size="${size}">${words.pill}</text>`);
  const nx = X0 + boxW + 10;
  parts.push(`<text class="tr-num" data-m="${m}" x="${f1(nx)}" y="${top + 32}" font-size="34" fill="${COLOR[m]}">${shown}</text>`);
  parts.push(`<text class="tr-unit" data-m="${m}" x="${f1(nx + textW(shown, 34) + 4)}" y="${top + 32}" font-size="15">${u}</text>`);
  parts.push(`<text class="tr-name" data-m="${m}" x="${X0}" y="${top + 56}" font-size="14.5" fill="${COLOR[m]}">${NAME[m]}</text>`);
  parts.push(`<text class="tr-dir" data-m="${m}" data-dir="${words.sayDir}" x="${f1(X0 + textW(NAME[m], 14.5) + 10)}" y="${top + 56}" font-size="16">${words.say}</text>`);
  const ms = [15, 14.5, 14].find((fs) => textW(mean, fs) <= X1 - X0) ?? 13.5;
  parts.push(`<text class="tr-mean" data-m="${m}" x="${X0}" y="${top + 74}" font-size="${ms}">${mean}</text>`);
}

function countdownRow({ parts, m, top, shown, u, upcoming, now, nextIn, nextKind, words }) {
  const n = Math.max(1, Math.round(nextIn));
  const head = `${KIND_WORD[nextKind] ?? 'Next step'} in ${n} s`;
  const size = [56, 50, 46].find((fs) => textW(head, fs) <= X1 - X0) ?? 42;
  const lo = Math.round(upcoming[0]);
  const hi = Math.round(upcoming[1]);
  // which way the change goes, from the bands themselves (the kind may be unknown): down eases, up builds
  const easier = nextKind === 'rest' || nextKind === 'cooldown' || (now && hi < now[1]);
  const then = `then ${easier ? 'ease' : 'build'} to ${lo}\u2013${hi} ${u}`;
  parts.push(`<text class="tr-count" data-m="${m}" x="${X0}" y="${top + 50}" font-size="${size}">${head}</text>`);
  parts.push(`<text class="tr-next" data-m="${m}" data-count="true" x="${X0}" y="${top + 80}" font-size="20">${then}</text>`);
  const y = top + 128;
  parts.push(`<text class="tr-name" data-m="${m}" x="${X0}" y="${y}" font-size="14.5" fill="${COLOR[m]}">${NAME[m]}</text>`);
  const nx = X0 + textW(NAME[m], 14.5) + 8;
  parts.push(`<text class="tr-num" data-m="${m}" x="${f1(nx)}" y="${y}" font-size="34" fill="${COLOR[m]}">${shown}</text>`);
  const ux = nx + shown.length * 34 * 0.6 + 4;
  parts.push(`<text class="tr-unit" data-m="${m}" x="${f1(ux)}" y="${y}" font-size="15">${u}</text>`);
  const word = words?.pill ?? words?.short ?? (words?.sayDir === 'ok' ? '\u2713 on target' : null);
  if (!word) return;
  const px = ux + textW(u, 15) + 14;
  if (words.act) parts.push(`<rect class="tr-act" x="${f1(px - 6)}" y="${y - 16}" width="${f1(word.length * 17 * 0.58 + 12)}" height="22" rx="6"/>`);
  parts.push(`<text class="tr-state" data-m="${m}" data-dir="${words.act ? words.pillDir : 'ok'}" data-coached="true" x="${f1(px)}" y="${y}" font-size="17">${word}</text>`);
}
