/**
 * Which new feature to ask about, and when (ADR 0058): the list is ride-checks.js, this picks from it. One the rider has just used
 * is asked about on the next easy stretch; one never used is offered once, to try. What came back is remembered on this
 * phone from ride to ride, so nothing is asked twice, and the coach's report ends with it.
 *
 * It runs inside the ride's few questions (quiz.js) and after them: asked on the trainer only, the same voice, taps, "skip" and "no more
 * questions", never in a hard part or in a rest being compared. quiz.js knows the ride; this knows the features. Pure.
 */
import { CHECKS, WENT } from './ride-checks.js';
import { K } from './saved-keys.js';

/** After friction said with one tap: what it was, in the rider's words. */
export const WHY = 'What got in the way?';
export const KEEP_KEY = K.checks;
/** So that what was just used has had time to work. */
const SETTLE_MS = 20000;
/** One feature a quarter of an hour, saved up while hard parts and compared rests leave no room, and never two within the gap. */
export const EVERY_MS = 900000;
export const GAP_MS = 240000;
/** The quiet before one is brought up. */
const QUIET_MS = 45000;
/** After a friction tap, its follow-up comes within this or not at all. */
const WHY_MS = 60000;
/** Offered, and asked with no answer, on this many rides at most; from then on it only stands in the report. */
const RIDES = 2;

/** One of the coach's own lines may cut a question off this often a ride before it counts as unanswered. */
const CUTS = 2;
/** Where an answered feature stands: said is his own words, that nobody has read yet. */
const STATES = ['worked', 'friction', 'said'];

const own = (e) => e.answers ?? WENT;
export const askOf = (e) => e.ask ?? `How did ${e.it} go?`;
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export class Checks {
  /** @param {{storage?: Storage|null, list?: object[], trace?: (type: string, detail: object) => void}} [o] */
  constructor({ storage = null, list = CHECKS, trace = () => {} } = {}) {
    Object.assign(this, { storage, list, trace });
    this.mem = this.kept().mem; // by id: { v, uses, tap, voice, slips, offered, tries, state, by, at }
    this.start(0, { off: true });
  }

  /** What the phone holds, as far as this version can read it: one from before, or after, may have put other things there. */
  kept() {
    try {
      const { mem, ride } = JSON.parse(this.storage?.getItem(KEEP_KEY) ?? 'null') ?? {};
      const good = Object.entries(Object(mem)).filter(([, m]) => m && Number.isFinite(m.uses) && (m.state === undefined || STATES.includes(m.state)));
      const whole = ride && ride.seen && ride.screens && [ride.asked, ride.offered, ride.results].every(Array.isArray) && Number.isFinite(ride.turns);
      return { mem: Object.fromEntries(good), ride: whole ? ride : null };
    } catch {
      return { mem: {}, ride: null }; // unreadable: start clean
    }
  }

  /** @param {number} now @param {{off?: boolean}} [o] off: a practice ride, which tries nothing out for real */
  start(now, { off = false } = {}) {
    this.off = off;
    this.was = off ? null : this.kept().ride; // in case this ride goes on from it
    // seen: uses this ride, { n, at }; asked: ids; offer: the one brought up last, still to be tried; screens: seconds on each
    this.ride = { seen: {}, asked: [], offered: [], offer: null, turns: 0, lastAt: -Infinity, cuts: 0, results: [], screens: {} };
    this.why = null;
  }

  /** The ride just stopped, or left by a closed page, goes on (quiz.js pickUp): nothing it did is counted again. */
  resume() {
    if (!this.was) return;
    for (const [id, s] of Object.entries(this.ride.seen)) if (this.mem[id]) this.mem[id].uses -= s.n;
    this.ride = { ...this.ride, ...this.was, lastAt: this.was.lastAt ?? -Infinity };
  }

  /** What the phone remembers of a feature; a changed one starts again. */
  of(e) {
    const m = this.mem[e.id];
    return m?.v === e.v ? m : (this.mem[e.id] = { v: e.v, uses: 0 });
  }

  /** Something happened on the ride. @param {string} type @param {object} d @param {number} now */
  seen(type, d = {}, now = 0) {
    if (this.off) return;
    for (const e of this.list) {
      const m = this.of(e);
      const s = this.ride.seen[e.id];
      const by = e.used(type, d);
      if (by) {
        m.uses += 1;
        if (by !== true) m[by] = (m[by] ?? 0) + 1;
        this.ride.seen[e.id] = { n: (s?.n ?? 0) + 1, at: now };
        this.keep();
      } else if (s && e.slip?.(type, d, now - s.at)) {
        m.slips = (m.slips ?? 0) + 1;
        this.keep();
      }
    }
  }

  /** A second on this screen, which says better than a question which one he likes. @param {string} view */
  on(view) {
    if (!this.off && view) this.ride.screens[view] = (this.ride.screens[view] ?? 0) + 1;
  }

  /**
   * The feature to bring up now, on a stretch where quiz.js has room for one.
   * @param {number} now @param {{elapsedMs?: number, quietMs?: number, hushed?: boolean}} [o] elapsedMs: ridden; quietMs: since anybody said anything in conversation; hushed: the rider wants no voice
   * @returns {{check: string, kind: 'ask'|'why'|'try', text: string, show?: string, answers?: {text: string}[]}|null}
   */
  next(now, { elapsedMs = 0, quietMs = Infinity, hushed = false } = {}) {
    if (this.off || hushed) return null; // he asked for quiet: the question about the hush comes once the voice is back
    const { ride } = this;
    if (this.why) {
      if (now - this.why.at < WHY_MS) return { check: this.why.id, kind: 'why', text: WHY, answers: [{ text: 'Not now' }] };
      this.why = null;
    }
    const open = this.list.filter((e) => !ride.asked.includes(e.id) && !this.of(e).state && (this.of(e).tries ?? 0) < RIDES);
    const ready = (e) => { const s = ride.seen[e.id]; return s && s.n >= (e.least ?? 1) && now - s.at >= SETTLE_MS; };
    const tried = open.find((e) => e.id === ride.offer && ready(e)); // the other half of what was just offered
    if (!tried && (now - ride.lastAt < GAP_MS || ride.turns >= 1 + elapsedMs / EVERY_MS)) return null;
    const used = open.filter(ready).sort((a, b) => ride.seen[b.id].at - ride.seen[a.id].at);
    const fresh = open.find((x) => x.try && !this.of(x).uses && !ride.offered.includes(x.id) && (this.of(x).offered ?? 0) < RIDES);
    // what he did himself, then what he has never tried, then what happens on any ride
    const e = tried ?? used.find((x) => !x.anyway) ?? (fresh ? null : used[0]);
    if (e) return { check: e.id, kind: 'ask', text: askOf(e), answers: own(e).map(([text]) => ({ text })) };
    return fresh && quietMs >= QUIET_MS ? { check: fresh.id, kind: 'try', text: fresh.try.say, show: fresh.try.show } : null;
  }

  /** Offered, to try. @param {string} id @param {number} now @param {object} [moment] the ride's numbers then */
  offered(id, now, moment = {}) {
    const e = this.list.find((x) => x.id === id);
    const m = this.of(e);
    m.offered = (m.offered ?? 0) + 1;
    Object.assign(this.ride, { offer: id, lastAt: now, turns: this.ride.turns + 1 });
    this.ride.offered.push(id);
    this.trace('check', { feature: id, v: e.v, kind: 'try', ...moment });
    this.keep();
  }

  /** What a tapped answer means. @param {string} id @param {string} text @returns {'worked'|'friction'|null} */
  verdict(id, text) { return own(this.list.find((e) => e.id === id)).find(([t]) => t === text)?.[1] ?? null; }

  /**
   * The question is over (quiz.js close). @param {object} q from next() @param {string} result
   * @param {{by?: string, said?: string, verdict?: string|null}} got @param {number} now @param {object} moment
   */
  closed(q, result, got, now, moment) {
    const e = this.list.find((x) => x.id === q.check);
    const m = this.of(e);
    const { ride } = this;
    const s = ride.seen[e.id];
    this.why = null;
    this.trace('check', { feature: e.id, v: e.v, kind: q.kind, result, ...got, usedSecAgo: s && Math.round((now - s.at) / 1000), uses: m.uses, byTap: m.tap, byVoice: m.voice, slips: m.slips, ...moment });
    if (result === 'cut' && (ride.cuts += 1) <= CUTS) return this.keep(); // never heard whole, so it may come again
    ride.lastAt = now;
    if (q.kind === 'why') return this.keep();
    ride.asked.push(e.id);
    if (ride.offer !== e.id) ride.turns += 1; // offered first, it has had its turn
    ride.offer = null;
    if (result === 'answered') {
      Object.assign(m, { state: got.verdict ?? 'said', by: got.by, at: now });
      ride.results.push([e.id, m.state]);
      if (m.state === 'friction' && got.by === 'tap') this.why = { id: e.id, at: now };
    } else m.tries = (m.tries ?? 0) + 1;
    this.keep();
  }

  /** The ride is over: how long on each screen goes in the report. */
  stop() {
    if (!this.off && Object.keys(this.ride.screens).length > 1) this.trace('screens', this.ride.screens);
    this.keep();
    this.off = true;
  }

  keep() {
    if (this.off) return;
    try {
      this.storage?.setItem(KEEP_KEY, JSON.stringify({ mem: this.mem, ride: { ...this.ride, lastAt: Number.isFinite(this.ride.lastAt) ? this.ride.lastAt : null } }));
    } catch {
      // storage full: the ride matters more
    }
  }

  /** Features by where they stand. @returns {{worked: object[], friction: object[], said: object[], used: object[], untried: object[]}} */
  sorted() {
    const out = { worked: [], friction: [], said: [], used: [], untried: [] };
    for (const e of this.list) out[this.of(e).state ?? (this.of(e).uses ? 'used' : 'untried')].push(e);
    return out;
  }

  /** One line for the finish screen, or none when no feature came up. @returns {string[]} */
  said() {
    const { results } = this.ride;
    if (!results.length) return [];
    const n = (state) => results.filter(([, s]) => s === state).length;
    const left = this.sorted().untried.length;
    const parts = [n('worked') && `${n('worked')} worked`, n('friction') && `${n('friction')} to fix`, n('said') && `${n('said')} in your words`].filter(Boolean);
    return [`New features: ${parts.join(', ')}${left ? `, ${left} still to try` : ''}.`];
  }

  /**
   * The end of the coach's report. His own words live only in the report's lines, so they come from there.
   * @param {{lines: [number, string, object][]}[]} sessions talk-log.js @returns {string[]}
   */
  report(sessions) {
    if (!Object.values(this.mem).some((m) => m.uses || m.offered)) return [];
    const words = (id) => sessions.flatMap((s) => s.lines).filter(([, type, d]) => type === 'check' && d.feature === id && d.said && d.by === 'voice').map(([, , d]) => `"${d.said}"`).slice(-2).join(', then ');
    const app = (m) => [m.uses && `used ${plural(m.uses, 'time')}`, m.tap && `${m.tap} by tap`, m.voice && `${m.voice} by voice`, m.slips && `${m.slips} taken back at once`, m.offered && !m.uses && `offered on ${plural(m.offered, 'ride')}`, m.tries && !m.state && `asked ${plural(m.tries, 'time')} with no answer`].filter(Boolean).join(', ');
    const row = (e) => { const [w, a] = [words(e.id), app(this.of(e))]; return `- ${e.name}${w ? `: ${w}` : ''}${a ? ` (${a})` : ''}`; };
    const s = this.sorted();
    const part = (title, list) => (list.length ? [`${title}:`, ...list.map(row)] : []);
    return ['## New features on real rides, so far', ...part('Worked', s.worked), ...part('Caused friction', s.friction), ...part('Answered in his own words, to be read', s.said), ...part('Used, no answer yet', s.used), ...part('Still untried', s.untried)];
  }
}
