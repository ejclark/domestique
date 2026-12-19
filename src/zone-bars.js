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
 * @param {{live: {watts: number|null, hr: number|null, rpm: number|null}, ftp: number, maxHr: number,
 *   band: {power?: number[], hr?: number[]}, lead: 'power'|'hr', hrHeading?: number|null,
 *   zoneMs?: {power: number[], hr: number[]}, drift?: number|null, leftMs?: number|null}} d
 *   leftMs: time left in the workout step, for the coached row's countdown words
 * @param {string[]} [d.lost] sensors gone quiet (sensors.js SensorWatch)
 * @param {{by: 'power'|'hr'|'feel', detail: string}|null} [d.fallback] what to ride by while the coached sensor is lost
 * @param {{kind: 'ease'|'spike'|'easing'}|null} [d.hot] heart rate near max (heart-guard.js hotHeart)
 */
export function zoneBarsSvg({ live, ftp, maxHr, band = {}, lead = 'power', hrHeading = null, zoneMs = null, drift = null, next = null, nextIn = null, held = false, leftMs = null, whyOpen = false, lost = [], fallback = null, hot = null }) {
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
  for (const m of order) {
    const top = rows[m];
    const v = m === 'power' ? live.watts : live.hr;
    const anchor = m === 'power' ? ftp : maxHr;
    const z = zoneOf(m, v, anchor);
    const shown = v == null ? '--' : String(Math.round(v));
    said.push(`${NAME[m].toLowerCase()} ${shown}`);
    parts.push(`<text class="tr-name" data-m="${m}" x="${X0}" y="${top + 16}" font-size="14.5" fill="${COLOR[m]}">${NAME[m]}</text>`);
    parts.push(`<text class="tr-num" data-m="${m}"${v == null ? ' data-empty="true"' : ''} x="${X0}" y="${top + 62}" font-size="50" fill="${COLOR[m]}">${shown}</text>`);
    const numW = shown.length * 50 * 0.6;
    parts.push(`<text class="tr-unit" data-m="${m}" x="${f1(X0 + numW + 6)}" y="${top + 62}" font-size="15">${m === 'power' ? 'W' : 'bpm'}</text>`);
    const tx = 172;
    // a sensor that never reported says so in words: "--" over an empty bar read as broken (W2 round 1)
    // a sensor that was reading and went quiet says "signal", the word a partner's lost link uses (duo-ui.js)
    const gone = v == null && lost.includes(m);
    if (v == null) parts.push(`<text class="tr-mean" data-m="${m}" data-empty="true" x="${tx}" y="${top + 16}" font-size="17">no ${NAME[m].toLowerCase()} ${gone ? 'signal' : 'reading'}</text>`);
    // the coached sensor gone: what to ride by now in its place, never its old target (held-out ho-08, ho-09)
    if (gone && m === lead) {
      const f = fallback ?? { by: 'feel', detail: 'same effort as before' };
      const verb = lead === 'power' ? 'keep it by' : 'ride by';
      const word = `${verb} ${BY[f.by]}`;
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
    if (z && m === lead) {
      parts.push(`<text class="tr-zone" data-m="${m}" data-z="${z.i + 1}" x="${tx}" y="${top + 16}" font-size="17">${z.key} ${z.name}</text>`);
      // the meaning line names the zone the step asks for, so "is this the right zone?" reads off the
      // screen (live-10); drift has its own line now, so the target stays in view
      const tz = targetZone(m, band[m], anchor);
      // in a workout step the target line ends with the time left, worded as a countdown: a bare "1:20"
      // beside "Interval 1 of 5" read as time done, and a hold length ("3–8 min efforts") as time to go (live-03)
      const tail = Number.isFinite(leftMs) ? `${clock(Math.max(0, leftMs))} left` : tz && tz.i >= 0 ? meaningOf(m, tz.i, null) : '';
      // a heart-rate band across two zones reads in bpm: "target Z2–Z3" beside "5 bpm less" told a rider
      // already in Z3 to ease while naming his zone as the target (H2)
      const tzLabel = tz && tz.i < 0 && m === 'hr' ? `${Math.round(band[m][0])}\u2013${Math.round(band[m][1])} bpm` : tz && tz.key;
      const mean = tz ? `target ${tzLabel}${tail ? ` \u00B7 ${tail}` : ''}` : meaningOf(m, z.i);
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
    if (dir || hotRow) {
      const coached = m === lead;
      const b = band[m];
      const gap = dir === 'up' ? Math.round(b[0] - v) : dir === 'down' ? Math.round(v - b[1]) : 0;
      const u = m === 'power' ? 'W' : 'bpm';
      let word = coached ? { up: `\u25B2 ${gap} ${u} more`, down: `\u25BC ${gap} ${u} less`, ok: '\u2713 on target' }[dir] : { up: `below guide \u00B7 follow ${FOLLOW[lead]}`, down: `above guide \u00B7 follow ${FOLLOW[lead]}`, ok: 'in guide' }[dir];
      // heart rate near max (heart-guard.js): on a steady effort an ease-off line, never "follow power" over
      // a power row asking for more (F-21); in a hard interval it's expected and power keeps coaching
      let act = coached && dir !== 'ok';
      if (hotRow && (hot.kind === 'ease' || !coached)) {
        word = { ease: coached ? '\u25BC near max \u00B7 ease off' : 'near max \u00B7 ease off', spike: 'normal in hard efforts', easing: 'let it come down' }[hot.kind] ?? word;
        act = hot.kind === 'ease';
      }
      if (hot?.kind === 'ease' && m === 'power' && coached && dir !== 'down') {
        word = 'ease off \u00B7 HR near max';
        act = true;
      }
      // the coached action in a filled amber pill: a shape of its own, so amber isn't read as zone 4 (round 11)
      if (act && word) parts.push(`<rect class="tr-act" x="${tx - 6}" y="${top + 44}" width="${f1(word.length * 17 * 0.58 + 12)}" height="22" rx="6"/>`);
      if (word) parts.push(`<text class="tr-state" data-m="${m}" data-dir="${dir ?? 'none'}" data-coached="${coached}"${hot && (hotRow || word.startsWith('ease off')) ? ` data-hot="${hot.kind}"` : ''} x="${tx}" y="${top + 60}" font-size="17">${word}</text>`);
    }
    // the zone bar, on the coached row only: equal-width zones, the one you're in lit
    if (m !== lead) continue;
    const by = top + 80; // clear of the push cue above, so the pointer never touches its words
    const bh = 22;
    const n = ZONES[m].length;
    const zw = (X1 - X0) / n;
    if (v == null) parts.push(`<rect class="zb-bar-empty" data-m="${m}" x="${X0}" y="${by}" width="${X1 - X0}" height="${bh}" rx="3"/>`);
    for (let i = 0; i < n; i++) parts.push(`<rect class="zb-seg" data-m="${m}" data-z="${i + 1}"${z && z.i === i ? ' data-lit="true"' : ''}${v == null ? ' data-empty="true"' : ''} x="${f1(X0 + i * zw + 1)}" y="${by}" width="${f1(zw - 2)}" height="${bh}" rx="3"/>`);
    for (let i = 0; i < n; i++) parts.push(`<text class="zb-key"${z && z.i === i ? ' data-lit="true"' : ''} x="${f1(X0 + (i + 0.5) * zw)}" y="${by + 16}" font-size="14.5" text-anchor="middle">${i + 1}</text>`);
    if (band[m] && !(v == null && lost.includes(m))) {
      const a = X0 + barPos(m, band[m][0], anchor) * (X1 - X0);
      const c = X0 + barPos(m, band[m][1], anchor) * (X1 - X0);
      parts.push(`<path class="zb-target" data-m="${m}" d="M${f1(a)},${by - 5} L${f1(a)},${by + bh + 5} M${f1(c)},${by - 5} L${f1(c)},${by + bh + 5} M${f1(a)},${by - 5} L${f1(c)},${by - 5} M${f1(a)},${by + bh + 5} L${f1(c)},${by + bh + 5}"/>`);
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
        if (Math.abs(hx - x) >= 6) parts.push(`<g class="zb-heading"><line x1="${f1(x + (hx > x ? 9 : -9))}" x2="${f1(hx)}" y1="${by + bh + 8}" y2="${by + bh + 8}"/><path d="M${f1(hx)},${by + bh + 8} l${hx > x ? -7 : 7},-5 l0,10 z"/></g>`);
      }
      // pointers above and below the bar, so the zone number inside stays readable
      parts.push(`<path class="zb-mark" data-m="${m}" d="M${f1(x)},${by - 1} l-7,-11 l14,0 z M${f1(x)},${by + bh + 1} l-7,11 l14,0 z"/>`);
    }
  }
  // drift, action first, full width between the rows (live-09); the why is one tap away (below the
  // panel) and spoken once (spotlight.js). An outline, not the filled pill: the band's pill acts first
  if (drifting) {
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
    const line = held ? 'Stopped: workout waits, ride clock runs' : hard.length ? `${head}: ${hard.map(([k, ms]) => `${k} ${mins(ms)}`).join(' · ')}` : (byHr ? `${head}: no Z4 or Z5 yet` : `${head}: no time in Z4 or harder yet`);
    parts.push(`<text class="tr-mean zb-story" x="${X0}" y="296" font-size="17">${line}</text>`);
  }
  if (drifting) said.push(driftLine(drift));
  const svg = `<svg class="trace-svg zb" viewBox="0 0 ${W} ${H}" role="img" aria-label="${said.join(', ')}" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
  // the reason behind the drift line, a tap away: why, whether it's bad, what to do (live-09)
  const why = drifting ? `<details class="zb-why"${whyOpen ? ' open' : ''}><summary>Why drink?</summary><p>${driftWhy(drift)}</p></details>` : '';
  return { svg, html: svg + why };
}
