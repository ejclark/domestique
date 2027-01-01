/**
 * Overview on a workout, three groups from top to foot, each about one thing (Eric, Dec 22: "a holistic system with
 * multiple pieces that all kind of cohesively work together in harmony"). On top the watts with the cadence beside them,
 * because he reads the two as a pair to find the gear and "settle into the pocket", over one thin strip of all seven
 * zones with his spot and the stretch asked for on it. Under them the steps, stacked (step-stack.ts): this one with its
 * time left, then the next ones. At the foot the heart, the same shape as the watts. A ride coached by heart rate swaps
 * the two: the heart leads, and the watts with their cadence stand at the foot.
 *
 * `cells` says which numbers there are: leave cadence out and the rest closes up. Speed is not among them; it shows for
 * a moment when it is worth a look (speed-moment.ts).
 */
import { W, esc, f1, cap, wideCell } from './cluster-draw.ts';
import { POWER_ZONES, HR_ZONES } from './zones.ts';
import { stackSvg, stackSaid, STACK_MIN, ROW_H, GAP } from './step-stack.ts';

/** The coached number's group, and the other one's: the same drawing, a little lower. */
const LEAD_H = 146;
const FOOT_H = 122;
const PAD = 10;
/** Air under the last strip, so it never touches the Pause button. */
const BELOW = 8;
/** The shortest slot it is drawn in; a shorter one keeps the step row and the plain numbers (cluster-draw.ts). */
export const STEPS_MIN = LEAD_H + PAD + STACK_MIN + 26 + PAD + FOOT_H + BELOW;
/** The same while paused: the sign takes room at the foot (paused.css), and on a short phone the next step gives way for it, not the layout. */
export const STEPS_MIN_HELD = STEPS_MIN - ROW_H[0] - GAP;

const ZONES_OF = { power: POWER_ZONES.length, hr: HR_ZONES.length };

/**
 * @param o
 *   steps: stackModel; lead: the coached number's cluster, other: the other one's (powerCluster, hrCluster); cells:
 *   coreStrip, without what no sensor gives; riding: the height without the Paused sign; held: paused, so nothing is asked; fast: a speed worth showing
 */
export function overviewStepsSvg({ steps, lead, other, cells, h, riding = h, held = false, fast = null }: {steps: Loose, lead: Loose, other: Loose, cells: Loose[], h: number, riding?: number, held?: boolean, fast?: ReturnType<import('./speed-moment.ts').SpeedMoment['add']>}) {
  const cell = (k) => cells.find((c) => c.key === k);
  const [mine, theirs, rpm] = [cell(lead.kind), cell(other.kind), cell('rpm')];
  const foot = theirs ? FOOT_H + BELOW : 0;
  const pairOf = (m) => (m.kind === 'power' ? rpm : null); // the cadence stands with the watts, wherever they are
  const words = held || !lead.ask ? '' : cap(lead.ask.words);
  const p = [
    `<g data-effort="true"><rect class="cl-hit" x="0" y="0" width="${W}" height="${f1(h - foot)}"/>`,
    wideCell(mine, lead, ZONES_OF[lead.kind], { y: 0, h: LEAD_H, size: 84 }, { pair: pairOf(lead), nudge: true, held }),
    stackSvg(steps, { x: 20, y: LEAD_H + PAD, w: W - 40, h: h - LEAD_H - foot - 2 * PAD, riding: riding - LEAD_H - foot - 2 * PAD }),
    '</g>',
  ];
  if (theirs) p.push(wideCell(theirs, other, ZONES_OF[other.kind], { y: h - foot, h: FOOT_H, size: 60 }, { pair: pairOf(other), fast, held, names: false }));
  const said = `${mine.label} ${mine.text} ${steps.unit}${words ? `, ${words.toLowerCase()}` : ''}; ${held ? 'paused, ' : ''}${stackSaid(steps)}; ${cells.filter((c) => c !== mine).map((c) => `${c.label} ${c.text} ${c.unit}`).join('; ')}${fast ? `; ${fast.mph.toFixed(1)} mph, ${fast.state === 'best' ? 'a new best' : `near your best of ${fast.best.toFixed(1)}`}` : ''}`;
  return `<svg class="cl ov" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(said)}">${p.join('')}</svg>`;
}
