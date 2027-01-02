/**
 * Which sensors this ride has had, so a view that none of them can fill stays out of the swipe line (views.ts; Eric, Dec
 * 22: without the hardware those views are "effectively meaningless"). It only grows while the ride goes on: a strap that
 * drops out keeps its view, which says so itself, and one that connects late brings its view with it.
 */

import { missingSensors } from './ride-place.ts';

export class Sensed {
  declare kinds: ('hr'|'power')[]|null;
  constructor() {
    /** @type null: every view shows, as in a practice ride, where the readings are made up */
    this.kinds = null;
  }

  /**
   * The kinds connected this second: linked, or read a moment ago. One that went quiet before the ride isn't.
   * */
  static kindsOf({ linked, lastAt, lost }: {linked: (k: string) => boolean, lastAt: Record<string, number>, lost: (k: string) => boolean}): ('hr'|'power')[] {
    return (['hr', 'power'] as const).filter((k) => linked(k) || (lastAt[k] !== undefined && !lost(k)));
  }

  /**
   * A ride begins, or one the page closed on goes on: that one keeps the views of the sensors it had, still to be tapped.
   * @param o now: connected as it begins
   */
  start({ practice = false, now = [], samples = [] }: {practice?: boolean, now?: ('hr'|'power')[], samples?: Loose[]}) {
    this.kinds = practice ? null : [];
    this.add([...missingSensors(samples, {}), ...now]);
  }

  /** @returns one of them is new to this ride */
  add(now: ('hr'|'power')[]): boolean {
    const fresh = this.kinds ? now.filter((k, i) => !this.kinds.includes(k) && now.indexOf(k) === i) : [];
    if (fresh.length) this.kinds = [...this.kinds, ...fresh];
    return fresh.length > 0;
  }
}
