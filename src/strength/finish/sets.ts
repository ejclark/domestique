/**
 * The counts of the workout just ended, put right on its last page. A set that ended too soon and never got its count is asked about first ("Bench press, set 1: 10?").
 * And any set can have been heard or counted wrong: press the lift among the pictures, then its set, then the right number. By voice the coach takes the same
 * (fix-set.ts), and both go through fixSet here, so the screen and the coach never hold two counts. Nothing about it stands on the page until a lift is pressed.
 */
import { likely } from '../short-set.ts';
import { near } from '../fix-set.ts';
import { shortName } from '../buddy-words.ts';
import { plainName } from './view.ts';
import { sayThis } from '../ask-ui.ts';
import { actionNode } from '../../kit/press/button.ts';
import type { Row } from '../shapes.ts';

type Kept = Pick<Row, 'kind'|'ex'|'name'|'set'|'reps'|'unsure'|'byCount'|'cut'>;
/** A set nobody has spoken for. near: the number is what the count had got to, not the plan's */
export type Open = {i: number, lift: string, set: number, reps: number, near: boolean};
/** The lift they pressed, the set of it (its place in the log) once one is, and what was just said of it. */
type Pressed = {ex: string, i: number|null, said: string};
/** sets: those that never got their count; log: the workout as it is kept now; fix: saves one, null: it couldn't, was: the set as it stood, to take a count back; next: that lift's weight next time, where this changed it */
export type Sets = {sets?: Open[], log?: () => Kept[], fix?: (i: number, reps: number, was?: Kept) => {row: unknown, saved: unknown, next: number|null}|null, hears?: boolean};

const el = <T extends keyof HTMLElementTagNameMap>(tag: T, props: Partial<HTMLElementTagNameMap[T]> = {}, ...kids: Node[]) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
/** The sets nobody has spoken for. */
export const unspoken = (log: Kept[]): Open[] => log.flatMap((r, i: number) => (r.unsure ? [{ i, lift: plainName(r.ex), set: r.set ?? 1, reps: r.reps, near: Boolean(r.byCount || r.cut) }] : []));
/** One lift's working sets, each with its place in the log. */
const setsOf = (log: Kept[], ex: string) => log.map((r, i: number) => ({ ...r, i })).filter((r) => r.kind === 'work' && r.ex === ex);
/** What stands under the question about a set that never got its count. */
const askLine = (hears: boolean, top: number, more: number) => `${hears ? sayThis([`I got ${top}`]) : 'It ended early. How many was it?'}${more ? ` · ${more} more to answer` : ''}`;
/** A lift's sets again, one of them put right. null: that was taken back, and it is a question again */
const nowSays = (r: Kept, next: number|null): Pressed|null => (r.unsure ? null : { ex: r.ex, i: null, said: `Set ${r.set} is ${r.reps} now.${next ? ` Next time ${next} lb.` : ''}` });
const FAULT = 'Not saved: this device has no room for it.';
const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
const head = (title: string, say: string) => [el('h2', { textContent: title }), el('p', { className: 'st-open-say', textContent: say })];

/**
 * @param o host: where the question stands; menu: the pictures of the day's lifts (recap.ts); settle: ms after a change in which a tap was meant for what stood there before;
 *   onFixed: a count was changed and saved
 */
export function wireSets({ host, menu, settle, onFixed }: {host: HTMLElement, menu?: HTMLElement, settle: number, onFixed: (done: {row: unknown, saved: unknown}) => void}) {
  let w: Sets|null = null, open: Open[] = [], pressed: Pressed|null = null, list: number[]|null = null, since = 0;

  const turn = (change: () => void) => { change(); since = Date.now(); draw(); };
  const tap = (text: string, does: 'open'|'save', go: () => void, word = true) => actionNode(text, { does, type: 'button', 'data-word': word }, () => { if (Date.now() - since >= settle) go(); });
  /** Another stretch of numbers. */
  const other = (text: string, to: number[]) => tap(text, 'open', () => turn(() => { list = to; }));
  /** The numbers to press for a set, with a way to lower ones, and at the end the way to higher ones, or something else. */
  const numbers = (now: number[], i: number, end = other('More', likely(now[now.length - 1] + 2))) => el('div', { className: 'st-open-row' }, ...[now[0] > 1 && other('Fewer', likely(now[0], true)), ...now.map((n: number) => tap(String(n), 'save', () => fixSet(i, n), false)), end].filter((x) => typeof x !== 'boolean'));

  /** The first set nobody has spoken for. */
  const openSet = (): Open|null => (w ? open[0] ?? null : null);
  const log = (): Kept[] => w?.log?.() ?? [];

  /** How many it was, from a tap or from the coach. @returns null: it couldn't be saved */
  function fixSet(i: number, reps: number, was?: Kept): {next: number|null}|null {
    const done = w?.fix?.(i, reps, was);
    if (!done) return draw(FAULT), null;
    const r = log()[i], asked = open.some((s) => s.i === i);
    turn(() => {
      open = unspoken(log());
      list = null;
      if (!asked || pressed) pressed = nowSays(r, done.next);
    });
    onFixed(done);
    return { next: done.next };
  }

  /** The sets of one of today's lifts, each with its count; null puts them away. From a tap on its picture, or by voice. */
  function look(ex: string|null) {
    turn(() => { list = null; pressed = ex && log().length ? { ex, i: null, said: '' } : null; });
    if (pressed) host.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }
  menu?.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest?.('li'), ex = li?.querySelector<HTMLElement>('[data-ex]')?.dataset?.ex;
    if (w && ex && li?.dataset?.did === 'true') look(li.dataset.open === 'true' ? ex : null); // the picture has just opened or closed itself (recap.ts)
  });

  function drawLift(lift: Pressed, fault: string) {
    const name = upper(shortName({ ex: lift.ex, name: lift.ex })), rows = setsOf(log(), lift.ex), at = rows.find((r) => r.i === lift.i);
    if (at) {
      const now = list ?? near(at.reps);
      return [...head(`${name}, set ${at.set}`, fault || `It says ${at.reps}. How many was it?`), numbers(now, at.i)];
    }
    const last = rows.at(-1);
    if (!last) return head(name, 'Lifted in an earlier visit: its counts are saved.');
    const how = w?.hears ? sayThis([`set ${last.set} was ${Math.max(1, last.reps - 2)}`]) : 'Press the one that is wrong.';
    return [...head(`${name}: wrong count?`, fault || lift.said || how), el('div', { className: 'st-open-row' }, ...rows.map((r) => Object.assign(tap(String(r.reps), 'open', () => turn(() => { pressed = { ...lift, i: r.i, said: '' }; list = null; }), false), { ariaLabel: `Set ${r.set}, ${r.reps} reps: change it` })))];
  }

  function drawOpen({ i, lift: name, set, reps, near: close }: Open, fault: string) {
    const now = list ?? likely(reps, !close), say = fault || askLine(Boolean(w?.hears), now[now.length - 1], open.length - 1);
    const all = !now.includes(reps) && !close && !list;
    return [...head(`${name}, set ${set}: ${reps} rep${reps === 1 ? '' : 's'}?`, say), numbers(now, i, all ? tap(`All ${reps}`, 'save', () => fixSet(i, reps)) : undefined)];
  }

  function draw(fault = '') {
    const set = openSet();
    host.hidden = !pressed && !set;
    host.replaceChildren(...(pressed ? drawLift(pressed, fault) : set ? drawOpen(set, fault) : []));
  }

  return {
    openSet, fixSet, look, log,
    /** Whose sets they have before them, or null. */
    lift: () => pressed?.ex ?? null,
    /** Counts came in from elsewhere (the watch): a set that has its count now isn't asked about with the old one. */
    recheck() { turn(() => { open = open.filter((s) => log()[s.i]?.unsure); }); },
    /** @param now the workout on the page; null: none, or it isn't to count */
    show(now: Sets|null) { turn(() => { [w, open, pressed, list] = [now, now?.sets ?? [], null, null]; }); },
  };
}
