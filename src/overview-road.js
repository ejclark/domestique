/**
 * Overview on a workout, one system from top to foot (Eric, Dec 22: "a holistic system with multiple pieces that all
 * kind of cohesively work together in harmony"). On top the watts, big, with the cadence beside them, because he reads
 * the two as a pair to find the gear and "settle into the pocket", and the time left in the step. Under them the road
 * (road.js), where those same watts move through this step's target toward the next one. At the foot the heart.
 * The coached number is said once: the head has it in figures, the road as a place. A ride coached by heart rate swaps
 * the two: the heart leads and rides the road, and the watts with their cadence stand at the foot.
 *
 * `cells` says which numbers there are: leave cadence out and the rest closes up. Speed is not among them; it shows for
 * a moment when it is worth a look (speed-moment.js).
 */
import { W, esc, f1, cap, clockText, numberCell, wideCell } from './cluster-draw.js';
import { POWER_ZONES, HR_ZONES } from './zones.js';
import { roadSvg, roadSaid, repTicks, ticksWide } from './road.js';

const HEAD_H = 116;
/** The shortest slot it is drawn in; a shorter one keeps the step row and the plain numbers (cluster-draw.js). */
export const ROAD_MIN = 420;

/**
 * @param {{road: object, lead: object, other: object, cells: object[], h: number, held?: boolean, fast?: object|null}} o
 *   road: roadModel; lead: the coached number's cluster, other: the other one's (powerCluster, hrCluster); cells:
 *   coreStrip, without what no sensor gives; held: paused, so the time left waits; fast: a speed worth showing
 */
export function overviewRoadSvg({ road, lead, other, cells, h, held = false, fast = null }) {
  const cell = (k) => cells.find((c) => c.key === k);
  const [mine, theirs, rpm] = [cell(lead.kind), cell(other.kind), cell('rpm')];
  const foot = theirs ? Math.round(Math.min(148, Math.max(132, (h - HEAD_H) * 0.3))) : 0;
  const roadH = h - HEAD_H - foot - (foot ? 44 : 24);
  const t = clockText(road.leftMs);
  const words = held ? '' : lead.zone < 0 ? mine.missing ?? '' : lead.ask ? cap(lead.ask.words) : '';
  const power = lead.kind === 'power';
  const nudge = power ? 106 : 120; // beside the label: a tap here changes the target
  const pair = power && rpm; // the cadence stands with the watts, wherever they are
  const p = [
    `<g data-effort="true"><rect class="cl-hit" x="0" y="0" width="${W}" height="${f1(HEAD_H + roadH + 30)}"/>`,
    `<text class="cl-k ov-k" x="20" y="16">${mine.label}<tspan class="ov-u" dx="6">${road.unit}</tspan></text>`,
    `<rect class="rw-pm" x="${nudge}" y="0" width="30" height="21" rx="7"/><text class="rw-pmt" x="${nudge + 15}" y="16" text-anchor="middle">\u00b1</text>`,
    `<text class="ov-v" data-missing="${Boolean(mine.missing)}" x="18" y="82" style="font-size:78px">${mine.text}</text>`,
    pair ? `<text class="ov-v ov-pair" x="180" y="82" style="font-size:38px">${rpm.text}</text><text class="cl-k ov-u2" x="181" y="106">rpm</text><line class="ov-rule" x1="262" y1="46" x2="262" y2="106"/>` : '',
    `<text class="ov-z cl-st" data-ask="${lead.ask?.state ?? 'free'}" data-far="${Boolean(lead.ask?.far)}" data-near="${Boolean(lead.warn)}" x="20" y="108">${words}</text>`,
    `<text class="rw-word" x="${W - 20 - ticksWide(road.reps) - 4}" y="16" text-anchor="end">${esc(cap(road.now.word))}</text>${repTicks(road, W - 20, 4)}`,
    `<text class="st-t" x="${W - 20}" y="82" text-anchor="end" style="font-size:${t.length > 5 ? 34 : t.length > 4 ? 46 : 56}px">${t}</text>`,
    `<text class="rw-word" data-held="${held}" x="${W - 20}" y="106" text-anchor="end">${held ? 'paused' : 'left'}</text>`,
    roadSvg(road, { x: 20, y: HEAD_H + 20, w: W - 40, h: roadH, zone: lead.zone, far: Boolean(lead.ask?.far) }),
    '</g>',
  ];
  const y = h - foot;
  if (foot) p.push(`<line class="ov-rule" x1="16" y1="${y}" x2="${W - 16}" y2="${y}"/>`);
  if (foot && power) p.push(wideCell(theirs, other, HR_ZONES.length, { y, h: foot }, fast));
  else if (foot) p.push(numberCell(theirs, { x: 0, y, w: rpm ? 246 : W, h: foot }, other, POWER_ZONES.length), rpm ? numberCell(rpm, { x: 246, y, w: W - 246, h: foot }) : '');
  const said = `${mine.label} ${mine.text} ${road.unit}${words ? `, ${words.toLowerCase()}` : ''}; ${held ? 'paused, ' : ''}${roadSaid(road)}; ${cells.filter((c) => c !== mine).map((c) => `${c.label} ${c.text} ${c.unit}`).join('; ')}${fast ? `; ${fast.mph.toFixed(1)} mph, ${fast.state === 'best' ? 'a new best' : `near your best of ${fast.best.toFixed(1)}`}` : ''}`;
  return `<svg class="cl ov" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(said)}">${p.join('')}</svg>`;
}
