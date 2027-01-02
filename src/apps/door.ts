/**
 * The base address is the list of apps, for everyone (ADR 0057; Eric, Dec 22: "isn't it a bit presumptuous to basically
 * march me to an app when I go to the base page?"). It used to be the ride page, so two things that lived there are
 * looked after: an address that names a part of the ride page (#past, ?mock=icu) still opens that part, and a
 * ride or workout left open is offered at the top, never started or thrown away here.
 */
import { RideLog } from '../ride-log.ts';
import { loadOpen } from '../strength/open-lift.ts';

/** The ride page's own pages (start-pages.ts PAGES, but the experiments', which are newer than the move; a test keeps the two the same) and what else its addresses carry. */
export const RIDE_PAGES = ['menu', 'past', 'curve', 'prefs', 'demo', 'why', 'build', 'ride'];
const RIDE_QUERY = ['mock', 'smoke', 'from', 'play']; // from and play: links on a page still open from before the move

/** Where an old address of the ride page went, or null: this is the list. */
export function movedTo({ search = '', hash = '' }: {search?: string, hash?: string}) {
  const part = hash.replace(/^#/, '');
  const q = new URLSearchParams(search);
  return RIDE_PAGES.includes(part) || RIDE_QUERY.some((k) => q.has(k)) ? `ride.html${search}${hash}` : null;
}

/** What was left open, and the way back to each. */
export function leftOpen(storage: KeepsShelf): {label: string, href: string}[] {
  const out = [];
  try {
    if (RideLog.waiting(storage)) out.push({ label: 'Back to your ride', href: 'ride.html' });
    if (loadOpen(storage)) out.push({ label: 'Back to your workout', href: 'strength.html' });
  } catch { /* no storage to read: nothing can be open */ }
  return out;
}
