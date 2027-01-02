/**
 * Which numbers to put the bench on (Eric, Dec 25: "tell me which number to put it on"). Any adjustable bench: the back pad in
 * degrees from flat, the seat in degrees up from flat (under 0: down). The settings are the technique sheets' own table
 * (technique-sheets/benches.ts), which every drawing and the 3D lifter are held to; a lift that is not here needs no bench. Said and shown before a lift, and only when it is not how the bench stands.
 *
 *   benchChange(steps, i) -> { back, seat, say, was } | null   for the set steps[i]: was null when nothing has used the bench yet
 */
import { toSvg } from './card.ts';
import { BENCHES } from './technique-sheets/benches.ts';
import type { Mark } from './figure.ts';

const FLAT = { back: 0, seat: 0 };
const SETTINGS = { ...BENCHES, 'db-hip-thrust': FLAT, 'ez-hip-thrust': FLAT }; // the bench stands behind them: no sheet measures it

export const benchFor = (ex: string): {back: number, seat: number}|null => (SETTINGS[ex] ? { back: SETTINGS[ex].back, seat: SETTINGS[ex].seat } : null);

/** What moves, and the number on the bench it goes to: "Back to 30. Seat to 10.", so nobody counts notches. */
function words(to, was) {
  if (!to.back && !to.seat) return 'Bench flat.';
  const back = was?.back === to.back ? '' : `Back to ${to.back}`;
  const seat = was?.seat === to.seat ? '' : to.seat < 0 ? `Seat down ${-to.seat}` : `Seat to ${to.seat}`;
  return `${[back, seat].filter(Boolean).join('. ')}.`;
}

/** The same for a page that shows the lift alone: '' when it is flat, or no bench is used: that a picture shows. */
export function benchSays(ex: string) { const to = benchFor(ex); return to && (to.back || to.seat) ? words(to, null) : ''; }

/** @param steps the workout's sets */
export function benchChange(steps: {ex: string}[], i: number) {
  const to = steps[i] && benchFor(steps[i].ex);
  if (!to) return null;
  const last = steps.slice(0, i).findLast((s) => benchFor(s.ex));
  const was = last ? benchFor(last.ex) : null;
  return was && was.back === to.back && was.seat === to.seat ? null : { ...to, was, say: words(to, was) };
}

const HINGE = [46, 58];
const FLOOR_Y = 86;
const tip = (deg, r, side) => [HINGE[0] + side * Math.cos((deg * Math.PI) / 180) * r, HINGE[1] - Math.sin((deg * Math.PI) / 180) * r];

/** The bench as it should stand, its number at the back pad; where the pad was, faint. Decoration: the line under it says the same. */
export function benchSvg({ back, seat, was }: {back?: number, seat?: number, was?: {back?: number, seat?: number}|null}) {
  const pad = (deg, r, side, c, w = 9) => ({ k: 'line', pts: [tip(deg, 6, side), tip(deg, r, side)], w, c });
  const at = tip(back, back > 70 ? 34 : 44, 1); // the number over the pad, on the side with room
  const prims: Mark[] = [
    { k: 'line', pts: [[4, FLOOR_Y], [116, FLOOR_Y]], w: 1.5, c: 'rule' },
    { k: 'line', pts: [[26, FLOOR_Y - 3], [92, FLOOR_Y - 3]], w: 4, c: 'kit' }, { k: 'line', pts: [HINGE, [HINGE[0], FLOOR_Y - 3]], w: 4, c: 'kit' },
    ...(back > 5 ? [{ k: 'line', pts: [tip(back, 30, 1), [88, FLOOR_Y - 3]], w: 3, c: 'kit' }] : [{ k: 'line', pts: [[88, HINGE[1]], [88, FLOOR_Y - 3]], w: 4, c: 'kit' }]),
    ...(was && was.back !== back ? [{ ...pad(was.back, 52, 1, 'rule', 2), dash: [4, 4] }] : []),
    pad(seat, 34, -1, was && was.seat === seat ? 'kit' : 'cyan'),
    pad(back, 54, 1, was && was.back === back ? 'kit' : 'cyan'),
    ...(back ? [{ k: 'text', at: [at[0] - 8, at[1] - 5], s: `${back}°`, size: 21, c: 'cyan', anchor: 'end', weight: 700 }] : []), // flat: the line under it is the word
  ];
  const top = Math.min(tip(back, 58, 1)[1] - 4, back ? at[1] - 22 : 46); // the pad's end or the number, whichever is higher
  return `<svg class="st-bench-pic" viewBox="0 ${top.toFixed(0)} 120 ${(90 - top).toFixed(0)}" aria-hidden="true">${prims.map(toSvg).join('')}</svg>`;
}
