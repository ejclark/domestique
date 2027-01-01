/**
 * The week on Lifting's first screen: seven days that can be pressed, in the words of the page. Monday to Sunday while something in it is still to do, what is done ticked; once nothing in it is
 * left, the seven days from today, so that the next workout is always in sight. The weekday always keeps its name (the owner, Dec 31). Pure: render.ts hands it the days, start-ui.ts draws them.
 */
import { dayAt, dowOf } from '../day.ts';
import { DAYS } from './program.ts';
import { WEEKDAYS } from './week-plan.ts';

/** A day's name as one big word, and the rest of it for whoever hears it: "Bench and rows" is ["Bench", " and rows"]. */
export const bigName = (name: string): [string, string] => { const [, first, rest] = /^(.*?)( and .*)?$/.exec(name) ?? ['', name]; return [first, rest ?? '']; };

export type Cell = { at: number, id: string|null, state: string };
/** id: null on a day with nothing planned; state: done, plan, missed or open; also: the name of another one done that day (render.ts) */
export type Row = Cell & { wd: string, word: string, name: string, today: boolean, also?: string };

/** A workout that a day can take in: its picture is that of one of its lifts. */
export type Extra = { id: string, name: string, word: string, minutes: number, lift: string };

/** What to call the workout of a day. One only a newer version knows, lifted on another device, was still done. */
const rowOf = (c: Cell, today: number): Row => {
  const name = c.id ? DAYS[c.id]?.name ?? 'Done' : 'Rest';
  return { at: c.at, id: c.id, state: c.state, wd: WEEKDAYS[dowOf(c.at)], word: bigName(name)[0].replace(/ day$/, ''), name, today: c.at === today };
};

/**
 * @param behind the days of this week before today @param ahead today and the six days after it
 */
export function startWeek(behind: Cell[], ahead: Cell[]): Row[] {
  const today = ahead[0].at, rest = 7 - behind.length, left = ahead.slice(0, rest);
  const whole = rest > 1 && behind.some((c) => c.id) && left.some((c) => c.state === 'plan');
  return (whole ? [...behind, ...left] : ahead).map((c) => rowOf(c, today));
}

/** The days since Monday of a split that keeps to no calendar: what was done on them, and nothing else. @param doneOn the workout done on a day, or null */
export const daysBehind = (monday: number, today: number, doneOn: (day: number) => string|null): Cell[] => {
  const out: Cell[] = [];
  for (let at = monday; at < today; at = dayAt(at, 1)) { const id = doneOn(at); out.push({ at, id, state: id ? 'done' : 'open' }); }
  return out;
};
