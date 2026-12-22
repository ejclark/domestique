/**
 * Overview on a workout, one system from top to foot (Eric, Dec 22: "a holistic system with multiple pieces that all
 * kind of cohesively work together in harmony"). The number being coached, big, with what to do about it; the time left
 * in the step, just as big, beside it; under both the road (road.js), where that same number moves through this step's
 * target toward the next one; and at the foot the three numbers nobody is asking about. The coached number is said once:
 * the head has it in figures, the road as a place.
 */
import { W, esc, f1, cap, clockText, numberCell } from './cluster-draw.js';
import { POWER_ZONES, HR_ZONES } from './zones.js';
import { roadSvg, roadSaid, repTicks, ticksWide } from './road.js';

const HEAD_H = 120;
/** The shortest slot it is drawn in; a shorter one keeps the step row and the four numbers (cluster-draw.js). */
export const ROAD_MIN = 420;

/**
 * @param {{road: object, lead: object, other: object, cells: object[], h: number, held?: boolean}} o held: paused, so the time left waits; road: roadModel; lead: the coached
 *   number's cluster, other: the other one's (powerCluster, hrCluster); cells: coreStrip
 */
export function overviewRoadSvg({ road, lead, other, cells, h, held = false }) {
  const foot = Math.round(Math.min(230, Math.max(150, (h - HEAD_H) * 0.42)));
  const roadH = h - HEAD_H - foot - 40;
  const zones = { power: POWER_ZONES.length, hr: HR_ZONES.length };
  const cell = (k) => cells.find((c) => c.key === k);
  const mine = cell(lead.kind);
  const extras = ['rpm', 'mph'].map(cell).filter(Boolean); // left out of `cells`, one or both drop out and the rest takes the room
  const t = clockText(road.leftMs);
  const words = held ? '' : lead.zone < 0 ? mine.missing ?? '' : lead.ask ? cap(lead.ask.words) : '';
  const nudge = 20 + (lead.kind === 'hr' ? 100 : 86); // beside the label: a tap here changes the target
  const p = [
    `<g data-effort="true"><rect class="cl-hit" x="0" y="0" width="${W}" height="${f1(HEAD_H + roadH + 30)}"/>`,
    `<text class="cl-k ov-k" x="20" y="16">${mine.label}<tspan class="ov-u" dx="6">${road.unit}</tspan></text>`,
    `<rect class="rw-pm" x="${nudge}" y="0" width="30" height="21" rx="7"/><text class="rw-pmt" x="${nudge + 15}" y="16" text-anchor="middle">\u00b1</text>`,
    `<text class="ov-v" data-missing="${Boolean(mine.missing)}" x="18" y="84" style="font-size:82px">${mine.text}</text>`,
    `<text class="ov-z cl-st" data-ask="${lead.ask?.state ?? 'free'}" data-far="${Boolean(lead.ask?.far)}" data-near="${Boolean(lead.warn)}" x="20" y="110">${words}</text>`,
    `<text class="rw-word" x="${W - 20 - ticksWide(road.reps) - 4}" y="16" text-anchor="end">${esc(cap(road.now.word))}</text>${repTicks(road, W - 20, 4)}`,
    `<text class="st-t" x="${W - 20}" y="84" text-anchor="end" style="font-size:${t.length > 5 ? 48 : t.length > 4 ? 62 : 76}px">${t}</text>`,
    `<text class="rw-word" data-held="${held}" x="${W - 20}" y="109" text-anchor="end">${held ? 'paused' : 'left'}</text>`,
    roadSvg(road, { x: 20, y: HEAD_H + 16, w: W - 40, h: roadH, zone: lead.zone, far: Boolean(lead.ask?.far) }),
    '</g>',
    `<line class="ov-rule" x1="16" y1="${h - foot}" x2="${W - 16}" y2="${h - foot}"/>`,
    numberCell(cell(other.kind), { x: 0, y: h - foot, w: extras.length ? W / 2 : W, h: foot }, other, zones[other.kind]),
    ...extras.map((c, i) => numberCell(c, { x: W / 2, y: h - foot + (i * foot) / extras.length, w: W / 2, h: foot / extras.length })),
    extras.length ? `<line class="ov-rule" x1="${W / 2}" y1="${h - foot + 14}" x2="${W / 2}" y2="${h - 8}"/>` : '',
  ];
  const said = `${mine.label} ${mine.text} ${road.unit}${words ? `, ${words.toLowerCase()}` : ''}; ${held ? 'paused, ' : ''}${roadSaid(road)}; ${cells.filter((c) => c !== mine).map((c) => `${c.label} ${c.text} ${c.unit}`).join('; ')}`;
  return `<svg class="cl ov" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(said)}">${p.join('')}</svg>`;
}
