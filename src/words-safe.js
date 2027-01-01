/**
 * What somebody just said, kept through a dead battery (ADR 0120). The coach's record is written to the page's storage at once, but the browser puts that on the disk in its own time: killed within
 * 15 s of a line, it had lost it every time. So each line is also put straight on the disk, and one the record turns out to lack is put back when the page opens.
 */
import { saidRows } from './saved.js';

/** A line that nothing has become of in this long is let go: the record has it, or whoever said it took it out. */
const DAY_MS = 86400_000;

export class Safe {
                                                         
  /** @param o rows: memoryRows() in tests */
  constructor({ kind, rows = saidRows(), now = () => Date.now() }                                                              ) {
    Object.assign(this, { kind, rows, now });
  }

  id(at, ms) { return `${this.kind}-${at}-${ms}`; }

  /** Nothing here may stop a workout: a browser that can't is as it was before. */
  async quietly(what) { try { return await what(this.rows); } catch { return null; } }

  /** @param w the ride or workout it was said in */
  keep({ lines, sets, dropped, ...about }       , line                         ) {
    return this.rows && this.quietly((rows) => rows.put({ id: this.id(about.at, line[0]), by: this.kind, about, line }));
  }

  /** They have gone, or stay for good. */
  drop(at        , lines       ) { return this.rows && this.quietly((rows) => Promise.all(lines.map((l) => rows.remove(this.id(at, l[0]))))); }

  /** The record of one ride or workout was taken out by hand, or all of them. */
  async wipe(at         ) {
    for (const r of await this.all()) if (at === undefined || r.about.at === at) await this.quietly((rows) => rows.remove(r.id));
  }

  /** Not a day old, and the older ones let go. */
  async all() {
    const own = ((this.rows && await this.quietly((rows) => rows.all())) ?? []).filter((r) => r.by === this.kind);
    const old = own.filter((r) => this.now() - (r.about.at + r.line[0]) > DAY_MS);
    for (const r of old) await this.quietly((rows) => rows.remove(r.id));
    return own.filter((r) => !old.includes(r));
  }
}
