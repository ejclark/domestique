/**
 * One ride at a time, and none lost (ADR 0046). The ride under way is written to localStorage every few seconds
 * (ride-log.ts) and stays there, open, until the rider says what becomes of it: Save files it into Past rides
 * (history.ts), Discard throws it away. A page that closes in between changes nothing: the ride waits.
 *
 * A ride used to vanish when the phone closed the page and the rider came back more than half an hour later, or tapped
 * Start instead of Resume: the next one wrote over the only copy. If filing a kept ride fails, its log stays and is
 * filed the next time the app opens.
 */
import { RideLog } from './ride-log.ts';
import { summarize } from './metrics.ts';
import { rideSummary, saveBests, saveSteady, loadBests, setBests, dropSteady } from './summary.ts';
import { shouldKeep } from './history.ts';
import { workoutOf } from './ride-place.ts';
import { Laps } from './laps.ts';
import { localDay } from './day.ts';

/** How far the log says, in miles; null in a log from before it said whether its speed was measured. */
const milesOf = ({ samples, speedEst }: Loose) => (speedEst === undefined ? null : samples.reduce((mi, s) => mi + (s.held ? 0 : (s.mph ?? 0) / 3600), 0));
const lapsOf = ({ laps }: Loose): Loose[] => { const l = new Laps(); l.back(laps); return l.all(); };

/**
 * A ride built from its log alone, as Past rides stores one, when the page that rode it is gone. What compares it with
 * earlier rides isn't in the log: the caller may add it.
 * @param data a RideLog's data @param more what rideSummary compares with: saved bests, past rides
 */
export function rideFromLog(data: Loose, { ftp, maxHr, lthr = null, kg = null }: {ftp: number, maxHr: number, lthr?: number|null, kg?: number|null}, more: Loose = {}) {
  const snap = summarize(data.samples);
  const ran = workoutOf(data, ftp);
  const t = data.totals ?? null;
  const sum = rideSummary({ samples: data.samples, np: snap.np, movingMs: snap.movingMs, elapsedMs: snap.elapsedMs, driftPct: snap.driftPct, ftp, maxHr, lthr, kg, free: !ran, ...ran, laps: lapsOf(data), miles: milesOf(data), speedEst: Boolean(data.speedEst), pacedBy: data.aim?.mode ?? 'hr', aim: data.aim ? { ...data.aim, ...t } : null, ...more }); // a log that doesn't say: no bars against watts he may not have been asked for
  return { startedAt: Date.parse(data.startedAt), sum, samples: data.samples, extra: { snap, inBand: t?.activeMs ? (t.inBandMs / t.activeMs) * 100 : null, totals: t, events: data.events } };
}

/** The rider keeps a ride: only now do its bests and its steady effort count for later ones. @param sum rideSummary @param date YYYY-MM-DD */
export function countRide(storage: KeepsShelf, sum: Loose, date: string) {
  saveBests(storage, sum.bests ?? []);
  if (sum.steady) saveSteady(storage, { zone: sum.steady.zone, drift: sum.steady.drift, minutes: sum.steady.minutes }, date);
}

/**
 * A kept ride is discarded: what countRide wrote for it is taken back. Saved bests don't say which ride set them, so a
 * best goes back only when this ride's own number is the one saved: to the best of the rides still kept, or to what the
 * ride itself beat (`was`: that one may be older than the kept rides), whichever is higher.
 * @param sum the discarded ride's @param kept the other rides' sums
 * @param gone sums of rides discarded before it, so what it beat isn't one of those
 */
export function uncountRide(storage: KeepsShelf, sum: Loose, kept: Loose[], gone: Loose[] = []) {
  const saved = loadBests(storage);
  const at = (s, sec) => s.bests?.find((b) => b.sec === sec);
  for (const { sec, w, was } of sum.bests ?? []) {
    if (saved[sec] !== w) continue;
    let before = was;
    for (let g; before && (g = gone.map((s) => at(s, sec)).find((b) => b?.w === before && (b.was ?? 0) < before)); ) before = g.was;
    const next = Math.max(before ?? 0, ...kept.map((s) => at(s, sec)?.w ?? 0));
    if (next) saved[sec] = next;
    else delete saved[sec];
  }
  setBests(storage, saved);
  const { steady } = sum;
  if (steady) dropSteady(storage, steady);
}

/** A ride on its way into the history. */
type Kept = Parameters<import('./history.ts').History['save']>[0];

/** When a ride's part of the coach's report began: between its first second and its last. @param from its start */
export const spanOf = (ride: {samples?: Loose[]}, from: number): [number, number] => [from, ride?.samples?.at(-1)?.t ?? from];

/**
 * The ride with its part of the coach's report, as Past rides keeps it: the report itself holds only the last few rides,
 * and a rider who says "that didn't work" may be asked for an older one. Up to 75 KB beside some 700 KB of readings.
 */
export const withTalk = <R extends {startedAt: number, samples: Loose[], extra?: Loose}>(ride: R, report?: {of: (from: number, to: number) => Loose[]}) => ({ ...ride, extra: { ...ride.extra, talk: report?.of(...spanOf(ride, ride.startedAt)) ?? [] } });

/**
 * Discard a ride in Past rides, with what it set and its part of the coach's report (Eric, Dec 22: one delete, not two).
 * */
export async function discardPast({ history, storage, id, now, report }: {history: import('./history.ts').History, storage: KeepsShelf, id: number, now: number, report?: {take: (from: number, to: number) => Loose[]}}) {
  const { kept, gone } = await history.both();
  const ride = kept.find((r) => r.id === id);
  if (!ride) return;
  await history.discard(id, now, report?.take(...spanOf(await history.get(id), id)));
  uncountRide(storage, ride.sum, kept.filter((r) => r !== ride).map((r) => r.sum), gone.map((r) => r.sum));
}

/** Put a discarded ride back: it counts again, on the day it was ridden. */
export async function putBack({ history, storage, id, report }: {history: import('./history.ts').History, storage: KeepsShelf, id: number, report?: {give: (sessions: Loose[]) => void}}) {
  const ride = (await history.both()).gone.find((r) => r.id === id);
  if (!ride) return;
  await history.discard(id, null);
  const { talk = [] } = await history.get(id);
  report?.give(talk);
  countRide(storage, ride.sum, localDay(id));
}

/**
 * Save, tapped: the ride goes into Past rides whole. A phone with no room for a small value (its log's standing, its bests)
 * still keeps the ride: those have a store of their own, some 5 MB, and Past rides has the disk.
 * @param o ride: with its samples as the page holds them
 * @returns failed: its log has all of it and is filed the next time the app opens; unkept: part of it is only in this page
 */
export async function keepRide({ storage, history, ride, note = () => {}, report }: {storage: Shelf, history: import('./history.ts').History, ride: Kept, note?: Function, report?: Parameters<typeof withTalk>[1]}): Promise<'saved'|'failed'|'unkept'> {
  RideLog.mark(storage, { open: false }, ride.startedAt); // first, so a page closed right here still files it
  try {
    countRide(storage, ride.sum, localDay(ride.startedAt));
  } catch (err) {
    note('history-error', { error: String(err), at: 'bests' });
  }
  try {
    if (!history) throw new Error('this browser keeps no rides');
    await history.save(withTalk(ride, report));
    RideLog.filed(storage, RideLog.KEY, new Date(ride.startedAt).toISOString());
    return 'saved';
  } catch (err) {
    note('history-error', { error: String(err) });
    return RideLog.of(storage, ride.startedAt)?.samples.length >= ride.samples.length ? 'failed' : 'unkept';
  }
}

/** May this page write its log over the last one kept? Not over another ride, nor over more of this one: a page left open can be behind. */
export function ahead(storage: ReadsShelf, data: Loose) {
  const there = RideLog.loadSaved(storage);
  return !there || (there.startedAt === data.startedAt && there.samples.length <= data.samples.length);
}

/**
 * Discard, tapped: out of the way, but kept a week in Past rides' own drawer, so a stray tap survives a closed page.
 * */
export async function throwAway({ storage, history, ride, talk, note = () => {} }: {storage: Shelf, history: import('./history.ts').History|null, ride: Kept, talk: Loose[], note?: Function}) {
  const marked = RideLog.mark(storage, { dropped: true }, ride.startedAt);
  if (!history || !shouldKeep({ demo: false, movingMs: ride.extra.snap.movingMs })) return;
  try {
    await history.save({ ...ride, extra: { ...ride.extra, discarded: Date.now(), talk } });
    if (!marked && RideLog.of(storage, ride.startedAt)) storage.removeItem(RideLog.KEY); // no room to say it was thrown away: left there, it would be offered again
  } catch (err) {
    note('history-error', { error: String(err) }); // Undo still works, from the log
  }
}

/** Undo that: open again. Its row goes only when the log has the ride, and never a ride kept in another page. */
export async function takeBack({ storage, history, ride, note = () => {} }: {storage: KeepsShelf, history: import('./history.ts').History|null, ride: Loose, note?: Function}) {
  if (!RideLog.mark(storage, { dropped: false }, ride.startedAt) || !(RideLog.of(storage, ride.startedAt)?.samples.length >= ride.samples.length)) return;
  try {
    if ((await history?.get(ride.startedAt))?.discarded) await history.remove(ride.startedAt);
  } catch (err) {
    note('history-error', { error: String(err) });
  }
}

/**
 * File every kept log that isn't in Past rides yet. One whose save fails stays where it is, for the next time.
 * @param o report: talk-log.ts, for withTalk
 * @returns the ones filed now
 */
export async function fileLeftovers({ storage, history, rider, note = () => {}, report }: {storage: ListsShelf, history: import('./history.ts').History, rider: Parameters<typeof rideFromLog>[1], note?: Function, report?: Parameters<typeof withTalk>[1]}): Promise<{id: number, sum: Loose}[]> {
  const out = [];
  for (const { key, data } of RideLog.leftovers(storage)) {
    try {
      const ride = rideFromLog(data, rider);
      const { movingMs } = ride.extra.snap;
      const oldTest = data.open === undefined && movingMs < 60000; // before ADR 0046 a stop under a minute was meant to leave nothing
      if (shouldKeep({ demo: false, movingMs }) && !oldTest) {
        const had = await history.get(ride.startedAt);
        if ((had?.samples?.length ?? 0) < data.samples.length) {
          await history.save(withTalk(ride, report));
          const back = await history.get(ride.startedAt);
          if (back?.samples?.length !== data.samples.length) throw new Error('it did not read back whole');
          out.push({ id: ride.startedAt, sum: ride.sum });
        }
      }
      RideLog.filed(storage, key, data.startedAt);
    } catch (err) {
      note('history-error', { error: String(err), at: 'leftover' });
    }
  }
  return out;
}
