/**
 * The workout open on the phone, big on a laptop or a TV (ADR 0128). Eric, Dec 29: he lifts with the phone and wants the laptop's full screen of that very
 * workout. The phone says how it stands whenever that changes, and stays the one in charge; the other screen only asks and draws, and stops asking by itself.
 * Nothing about what hurts, how they feel or what the coach said is in it. Pure but for the asking.
 */
import { pack, SignedOut, unpack } from '../home/sync.ts';
import { Session } from './session.ts';
import { RepCount } from './count.ts';

/** A screen that finds another number leaves it alone: whoever changes what a field means raises it. */
const FORM = 1;
const pickOf = (o, names) => Object.fromEntries(names.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const STEP = ['kind', 'ex', 'name', 'load', 'side', 'set', 'of', 'reps', 'low', 'high', 'weight', 'restSec', 'rir', 'guess', 'tempo', 'pair', 'own', 'open', 'assume', 'fixed', 'told', 'by', 'quiet', 'light'];
const ITEM = ['ex', 'sets', 'low', 'high', 'slotHigh', 'reps', 'weight', 'guess', 'tempo', 'addSets', 'slot', 'pair', 'own', 'light', 'known', 'told', 'by'];
const DONE = ['kind', 'ex', 'name', 'load', 'side', 'set', 'of', 'reps', 'low', 'high', 'weight', 'rir', 'aim', 'by', 'byCount', 'toldReps', 'told', 't', 'go', 'open', 'guess'];
const STANDS = ['phase', 'i', 'pending', 'startedAt', 'awayMs', 'stillFrom', 'asked', 'quick', 'got', 'setSec', 'setReps', 'restSec', 'restEnd', 'restAt', 'setAt', 'calledBack'];
/** A lift held light because something hurts looks like any other (as in home/sync.ts HUSH). */
const plainly = (o, names) => { const { asIs, light, ...rest } = o; return pickOf(!light || (asIs && asIs !== 'light') ? rest : { ...rest, light }, names); };

/** How the workout stands, as another screen of theirs may have it. @param gate the clock waits for "ready" @param waits the word in the clock's place while it stands (buddy-ui.ts heldWord) */
export function snapshotOf({ session: s, workout, count = null, dayId = null, pace = null, hurt = null }: {session: Session, workout: Loose, count?: RepCount|null, dayId?: string|null; pace?: any; hurt?: any }, gate: boolean = false, waits: string = '') {
  return {
    form: FORM, dayId, gate, ...(waits && { waits }), getIn: s.next || s.step ? s.getIn(s.next ?? s.step) : 0, workout: { ...pickOf(workout, ['id', 'name', 'straight']), items: workout.items.map((it) => plainly(it, ITEM)) },
    session: { ...pickOf(s, STANDS), ...(s.moves?.length && { moves: s.moves.map((m) => ({ ...m })) }), steps: s.steps.map((x) => plainly(x, STEP)), log: s.log.map((l) => pickOf(l.cut ? { ...l, toldReps: true, told: true } : l, DONE)) },
    count: count && { ...count },
    ...(hurt?.shows && { warm: hurt.sent() }), // the warm-up; the question about what hurts never goes
    ...(pace && { pace: pickOf(pace, ['shown', 'promise']) }), // when it will be over, and when it was going to be: moments, so they are no news by themselves (timeless)
  };
}

/** The same with every moment in it moved by so many ms: from the phone's clock to this one's. A weight or a count is never that big. */
export function shifted(o, by) {
  if (typeof o === 'number') return o > 1.5e12 && o < 4e12 ? o + by : o;
  if (Array.isArray(o)) return o.map((x) => shifted(x, by));
  return o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shifted(v, by)])) : o;
}

/** What stands there with every moment left out. A set nobody is lifting in, the page open behind it, moves its times along with the clock and is no news (measured: two questions a second, all day). */
const timeless = (said) => said.replace(/\b\d{13}(\.\d+)?\b/g, 't');

/** A session and a count that stand where the phone's do. The session given is changed in place: whoever holds it sees the new one. */
export function standsAs(snap, session = new Session(snap.session.steps)): {session: Session, count: RepCount|null} {
  Object.assign(session, { stillFrom: null, asked: false, quick: false, restEnd: 0, restSec: 0, moves: [], getIn: () => snap.getIn ?? 0 }, snap.session);
  return { session, count: snap.count ? Object.assign(Object.create(RepCount.prototype), snap.count) : null };
}

/** The phone's side. Nothing in the workout ever waits for it; of two changes on the way only the newest goes. */
export class LiveOut {
  declare ask: any; declare squeeze: any; declare onBegun: any; declare begun: any; declare last: any; declare sentAt: number;
  declare after: any; declare drift: any; declare refused: any; declare busy: boolean; declare off: boolean;
  /** @param o onBegun: by this number the home knows the workout of this device */
  constructor({ ask, squeeze = pack, onBegun = () => {} }: {ask: (path: string, o?: Loose) => Promise<Response>, squeeze?: typeof pack, onBegun?: (begun: number) => void}) {
    Object.assign(this, { ask, squeeze, onBegun, begun: null, last: '', sentAt: -Infinity, after: 0, drift: 0, refused: null, busy: false, off: false });
  }

  /** Looked at a few times a second. @param run the workout on this screen, null: none */
  tick(run: Parameters<typeof snapshotOf>[0]|null, now: number, gate: boolean = false, waits: string = ''): Promise<void>|null {
    if (this.off || this.busy || now < this.after) return null;
    if (!run) return this.begun === null ? null : this.over(now);
    if (this.begun === null) this.onBegun(this.begun = run.session.startedAt ?? now);
    const said = JSON.stringify(snapshotOf(run, gate, waits));
    if (this.refused === timeless(said)) return null; // a workout begun after this one has the screen: this one asks for it once something is done in it
    const news = said !== this.last;
    const only = news && this.last && timeless(said) === timeless(this.last); // nothing but the times moved: at once, and if they go on moving less and less often
    if (only && now - this.sentAt > 2 * BEAT_MS) this.drift = 0;
    if (now - this.sentAt < (!news ? BEAT_MS : only ? Math.min(BEAT_MS, GAP_MS * 3 ** this.drift) : GAP_MS)) return null;
    this.drift = only ? this.drift + 1 : news ? 0 : this.drift;
    this.sentAt = now;
    return this.send(now, async () => this.ask(`/live/${this.begun}`, { method: 'PUT', headers: { 'x-changed': String(now) }, ...(news && { body: await this.squeeze(JSON.parse(said)) }) }), async (res) => {
      const { kept } = await res.json();
      this.last = kept ? said : ''; // the row was gone, or another workout has it: whole again next time
      this.refused = !kept && news ? timeless(said) : null;
    });
  }

  /** One this page didn't carry on, ended or deleted here (its own page was closed in the middle). */
  ended(begun: number) { if (this.begun === null && begun) this.begun = begun; }

  /** It is over: the other screen goes back to the plan. Asked again until it is heard. */
  over(now) {
    return this.send(now, () => this.ask(`/live/${this.begun}`, { method: 'DELETE' }), () => { Object.assign(this, { begun: null, last: '', sentAt: -Infinity, drift: 0, refused: null }); });
  }

  async send(now, go, then) {
    this.busy = true;
    try {
      await then(await go());
    } catch (err) {
      if (err instanceof SignedOut || [404, 405, 413].includes(err?.status)) this.off = true; // signed out, or a home from before this
      this.last = '';
      this.after = now + AGAIN_MS;
    } finally {
      this.busy = false;
    }
  }
}
const GAP_MS = 500;
const BEAT_MS = 20_000;
const AGAIN_MS = 5000;

const MIN = 60_000;
/**
 * How long until the next question, ms: quick while the workout moves, slower when it doesn't, and with no workout on it ends by itself, so a page left open overnight
 * asks a few hundred times and no more. Our own numbers, well inside the 100,000 requests a day the home has for free.
 * @param o quiet: ms since the workout last changed; idle: ms since anybody opened, touched or came back to this page
 */
export const nextAsk = ({ on, quiet, idle }: {on: boolean, quiet: number, idle: number}) => (on ? (quiet < 3 * MIN ? 1000 : quiet < 10 * MIN ? 2000 : 10_000) : idle < 10 * MIN ? 5000 : idle < 120 * MIN ? 30_000 : Infinity);
/** The page looks once a second, and that second can come early: 997 ms after the last one is its turn too. Counted as too soon, every other question was left out. */
const EARLY_MS = 250;
/** A phone not heard for this long has left: the screen goes back to the plan. */
const GONE_MS = 30 * MIN;
/** Not heard for this long, the screen says since when. */
export const SILENT_MS = MIN;

/** The other screen's side: it asks, and never writes. */
export class LiveIn {
  declare ask: any; declare onNews: any; declare clock: any; declare open: any; declare own: any; declare on: any;
  declare v: any; declare raw: any; declare by: number; declare rtt: number; declare ahead: any; declare heardAt: any;
  declare newsAt: number; declare touchedAt: any; declare askedAt: any; declare busy: boolean; declare off: boolean;
  /** @param o onNews: how it stands, in this device's time; null: over. own: the workout begun here, which is carried on and never followed: a laptop whose page was loaded again followed itself, with nothing to press (Dec 31) */
  constructor({ ask, onNews, clock = Date.now, open = unpack, own = () => 0 }: {ask: (path: string) => Promise<Response>, onNews: (snap: Loose|null) => void, clock?: () => number, open?: typeof unpack, own?: () => number}) {
    const now = clock();
    Object.assign(this, { ask, onNews, clock, open, own, on: null, v: 0, raw: null, by: 0, rtt: Infinity, ahead: 0, heardAt: null, newsAt: now, touchedAt: now, askedAt: -Infinity, busy: false, off: false });
  }

  touched() { this.touchedAt = this.clock(); }

  /** @param may is this page showing, with no workout of its own? */
  tick(may: boolean): Promise<void>|null {
    const now = this.clock();
    if (this.off || this.busy || !may || now - this.askedAt < nextAsk({ on: this.on !== null, quiet: now - this.newsAt, idle: now - this.touchedAt }) - EARLY_MS) return null;
    this.askedAt = now;
    return this.look(now);
  }

  async look(from) {
    this.busy = true;
    try {
      const r = await (await this.ask(`/live/${this.v}`)).json();
      const now = this.clock(), rtt = now - from;
      if (rtt <= this.rtt + 20) Object.assign(this, { rtt, ahead: from + rtt / 2 - r.now }); // the quickest answer says best how far apart the two clocks are
      if (!r.v || r.now - r.at > GONE_MS || r.begun === this.own()) return this.gone();
      this.heardAt = r.at + this.ahead;
      const by = Math.round(r.skew + this.ahead);
      const moved = Math.abs(by - this.by) > 100;
      if (r.body) {
        const raw = await this.open(Uint8Array.from(atob(r.body), (c) => c.charCodeAt(0)));
        this.v = r.v;
        if (raw.form !== FORM) return this.gone(); // from a newer page than this one
        Object.assign(this, { raw, on: r.begun, newsAt: now });
      }
      if (this.raw && (r.body || moved)) {
        this.by = by;
        this.onNews(shifted(this.raw, by));
      }
    } catch (err) {
      if (err instanceof SignedOut || [404, 405].includes(err?.status)) { this.off = true; this.gone(); }
    } finally {
      this.busy = false;
    }
  }

  gone() {
    if (this.on !== null) { Object.assign(this, { on: null, raw: null }); this.touched(); this.onNews(null); }
  }
}
