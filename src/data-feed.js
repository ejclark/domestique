/**
 * The Data view (charter: "What are all my numbers, raw?"): a flat feed of
 * label and value rows, grouped (Eric, Dec 19 10:51 PM: "The data is
 * intended to be flat data feed, organized/clustered by groupings"). No
 * charts, no verdicts: a number the ride has no reading for shows "--",
 * never 0. Each group's rows are built from the one ride state (ride-state.js)
 * by a pure function, so the feed has a structured twin for agents (ADR 0018).
 */
import { HR_ZONES, POWER_ZONES } from './zones.js';
import { gone, left } from './kit/time/clock.js';
import { NONE, beats, shown, whole } from './kit/read/reading.js';

const num = (v, unit = '', d = 0) => (Number.isFinite(v) && unit ? `${shown(v, d)} ${unit}` : shown(v, d));
const pct = (v, of) => (Number.isFinite(v) && of ? `${Math.round((whole(v) / of) * 100)}%` : NONE);
const time = (ms) => (Number.isFinite(ms) ? gone(ms) : NONE);

/**
 * The feed's groups, top to bottom.
 * @param {{live: object, snap: object, ftp: number, maxHr: number, mode: 'hr'|'power', totals?: object|null,
 *   zones?: {power: number[], hr: number[]}|null, lost?: string[], step?: ReturnType<typeof import('./cluster-views.js').stepFacts>}} s step: the
 *   workout's step and the next, first, since what comes next is on every view (critics, ADR 0094)
 * @returns {{title: string, rows: [string, string][]}[]}
 */
export function feedGroups({ live = {}, snap = {}, ftp, maxHr, mode, totals = null, zones = null, lost = [], step = null }) {
  const lr = Number.isFinite(live.leftPct) ? `${Math.round(live.leftPct)} / ${Math.round(100 - live.leftPct)}` : NONE;
  const avgLr = Number.isFinite(snap.avgLeftPct) ? `${Math.round(snap.avgLeftPct)} / ${Math.round(100 - snap.avgLeftPct)}` : NONE;
  // heart rate is listed first, unless power is the number the ride is coached by (Eric, Dec 22)
  const inOrder = (hr, power) => (mode === 'power' ? [power, hr] : [hr, power]);
  const groups = [
    ...(step ? [{ title: 'Workout', rows: [
      [step.name, `${left(step.leftMs)} left${step.target ? ` \u00b7 ${step.target}` : ''}`],
      ['Next', step.next ? `${step.next.name[0].toUpperCase()}${step.next.name.slice(1)} \u00b7 ${time(step.next.ms)}${step.next.target ? ` \u00b7 ${step.next.target}` : ''}` : 'Finish'],
    ] }] : []),
    ...inOrder({ title: 'Heart rate', rows: [
      ['Now', num(beats(live.hr), 'bpm')], ['Now, share of max', pct(beats(live.hr), maxHr)],
      ['Average', num(snap.avgHr, 'bpm')], ['Highest', num(snap.maxHr, 'bpm')],
      ['Creep at the same power (decoupling)', Number.isFinite(snap.driftPct) ? `${snap.driftPct > 0 ? '+' : ''}${snap.driftPct.toFixed(1)}%` : NONE],
    ] }, { title: 'Power', rows: [
      ['Now (3 s average)', num(live.watts, 'W')], ['Now, share of FTP', pct(live.watts, ftp)],
      ['Average', num(snap.avgWatts, 'W')], ['Weighted average (normalized)', num(snap.np, 'W')],
      ['Energy', num(snap.kj, 'kJ')], ['Left / right now, %', lr], ['Left / right average, %', avgLr],
    ] }),
    { title: 'Cadence and speed', rows: [
      ['Cadence now', num(live.rpm, 'rpm')], ['Cadence average', num(snap.avgRpm, 'rpm')],
      [live.speedSource === 'power' ? 'Speed now (estimated from power)' : 'Speed now', num(live.mph, 'mph', 1)],
    ] },
    { title: 'Ride so far', rows: [
      ['Elapsed', time(snap.elapsedMs)], ['Moving', time(snap.movingMs)],
      ['In the target band', totals?.activeMs ? `${Math.round((totals.inBandMs / totals.activeMs) * 100)}%` : NONE],
      ['Stopped', time(totals?.stoppedMs)],
    ] },
  ];
  const zoneRows = (list, ms) => list.map((z, i) => [`Z${i + 1} ${z.name}`, time(ms?.[i] ?? 0)]);
  if (zones) {
    groups.push(...inOrder({ title: 'Time in heart-rate zones', rows: zoneRows(HR_ZONES, zones.hr) }, { title: 'Time in power zones', rows: zoneRows(POWER_ZONES, zones.power) }));
  }
  groups.push({ title: 'Settings in use', rows: [
    ['Coached by', mode === 'hr' ? 'heart rate' : 'power'], ...inOrder(['Max heart rate', num(maxHr, 'bpm')], ['FTP', num(ftp, 'W')]),
  ] });
  groups.push({ title: 'Sensors', rows: inOrder(
    ['Heart rate', lost.includes('hr') ? 'signal lost' : live.hr > 0 ? 'reading' : 'no reading'],
    ['Power', lost.includes('power') ? 'signal lost' : Number.isFinite(live.watts) ? 'reading' : 'no reading'],
  ) });
  return groups;
}

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The feed as markup: a heading and a label/value list per group. */
export function feedHtml(groups) {
  return groups.map((g) => `<section class="df-group"><h3 class="df-h">${esc(g.title)}</h3><dl class="df-rows">`
    + g.rows.map(([k, v]) => `<div class="df-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
    + '</dl></section>').join('');
}

let sig = '';
/** Draw the feed, only while the Data view is up. */
export function renderFeed(groups) {
  const doc = globalThis.document;
  const el = doc?.getElementById('data-feed');
  if (!el || doc.body.dataset.lens !== 'data') return;
  const html = feedHtml(groups);
  if (html === sig) return;
  sig = html;
  el.innerHTML = html;
}
