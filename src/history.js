/**
 * Ride history (research backlog T3): every real ride kept on the phone, so
 * any past summary can be reopened, and the raw seconds are there for a FIT
 * export later. Rows of their own (records('ride') in saved.js, ADR 0065), since
 * an hour of 1 Hz samples is too big for a value; memory rows stand in for tests.
 */

import { memoryRows, records } from './saved.js';
import { listTitle } from './titles.js';
import { dayLabel } from './format.js';

/** What a phone keeps rides in, for tests: gone with the page. */
export const memoryBackend = () => records('ride', { rows: memoryRows() });

/** How long a discarded ride can be put back: our own pick, long enough to miss it. */
export const GONE_MS = 7 * 24 * 3600000;

/** Every ride the rider keeps, however short, if a sensor read anything. A demo never is. @param {{demo: boolean, movingMs: number}} r */
export const shouldKeep = ({ demo, movingMs }) => !demo && movingMs > 0;

export class History {
  /** @param {ReturnType<typeof import('./saved.js').records>} backend records('ride') */
  constructor(backend) {
    this.db = backend;
  }

  /** Keep a ride, unless it is here already with more of it: an old page can still hold it as it was. @param {{startedAt: number, sum: object, samples: object[], extra?: object}} r @returns {Promise<boolean>} kept, or a longer one was here */
  async save({ startedAt, sum, samples, extra = {} }) {
    const had = await this.db.get(startedAt);
    if (had && !had.discarded && (had.samples?.length ?? 0) > samples.length) return false;
    await this.db.put({ id: startedAt, sum, samples, ...extra });
    return true;
  }

  /** The rides, newest first, without their samples. Discarded ones are left out: nothing counts or compares with them. */
  async list() {
    return (await this.both()).kept;
  }

  /**
   * The rides kept and the ones discarded this week, each newest first, without their samples. unread: how many more there are that this
   * device can't read; one of those never hides the others.
   */
  async both() {
    const { rows: all, unread } = await this.db.readable();
    const rows = all.map(({ id, sum, discarded }) => ({ id, sum, ...(discarded && { discarded }) })).sort((a, b) => b.id - a.id);
    return { kept: rows.filter((r) => !r.discarded), gone: rows.filter((r) => r.discarded), unread };
  }

  /**
   * Discard a ride: out of everything now, off the phone a week later (purge).
   * @param {number} id @param {number|null} at null puts it back
   * @param {object[]} [talk] its part of the coach's report (talk-log.js), for a ride kept before rides had their own
   */
  async discard(id, at, talk = []) {
    const { discarded, ...row } = (await this.db.get(id)) ?? {};
    if (row.id) await this.db.put({ ...row, talk: row.talk?.length ? row.talk : talk, ...(at && { discarded: at }) });
  }

  /** Take a ride off the phone at once. @param {number} id */
  async remove(id) {
    await this.db.remove(id);
  }

  /** Delete what was discarded more than a week ago. @param {number} now */
  async purge(now) {
    for (const r of (await this.db.readable()).rows) if (r.discarded && now - r.discarded > GONE_MS) await this.db.remove(r.id);
  }

  /** One ride, whole, or null. @param {number} id */
  async get(id) {
    return this.db.get(id);
  }
}

/** Said above the list when some of it can't be shown. @param {number} n */
export const unreadLine = (n) => (n ? `${n === 1 ? '1 ride' : `${n} rides`} can’t be read on this device just now. ${n === 1 ? 'It isn’t' : 'They aren’t'} deleted.` : '');

/** One line for the list: "Fri, Dec 18 · Moderate ride (feels 3–4 of 10) · Load 53 · 60:00 · 60 steady minutes · brisk group-ride pace · 33 min in Z3, tempo". @param {{id: number, sum: object}} r @param {string} [timeZone] */
export function listLine({ id, sum }, timeZone) {
  const day = dayLabel(id, timeZone, { weekday: true });
  const load = Number.isFinite(sum.tss) ? `Load ${sum.tss}` : sum.hrLoad ? `Load ${sum.hrLoad.value}` : null;
  const v = sum.verdict;
  // F-39: the plain effort word on its basis leads, so easy and hard rides tell apart at a glance; then load and
  // time, the title, what it trained in plain words, zone detail last, the summary headline's own parts
  if (v?.label) return [day, `${v.word} (${v.basis})`, load, sum.moving, listTitle(sum.title), v.what, v.zone].filter(Boolean).join(' · ');
  // a ride saved before plain verdicts: its word with what it rests on (F-20), or the plain effort word before verdicts
  const verdict = v ? `${v.word} (${v.basis})` : sum.effort;
  return [day, listTitle(sum.title), sum.moving, load, verdict].filter(Boolean).join(' · ');
}
