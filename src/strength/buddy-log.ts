/**
 * Everything said in a workout, kept whole: every line heard, with the moment it was about and what was done about it (ADR 0038, 0120). On the first voice ride
 * (Dec 21) what he said was the point and most of it was lost.
 *
 * Each line is in this device's storage the moment it is heard. From there it goes to the lifter's private account by itself (words-out.ts), and so does the report once the workout
 * is over (report-out.ts); anywhere else it goes by their own tap (buddy-report.ts). The Claude key never goes in, and redact() goes over every string on the way out as a last guard.
 */
import { restSums } from './rest-flow.ts';
import { redact } from '../shape.ts';
import { K } from '../saved-keys.ts';
import { join, unsent } from '../words-out.ts';

export const BUDDY_LOG = K.buddyLog;
/** In place of whatever is said and answered about what hurts before a workout. */
export const HIDDEN = '(what hurts: kept out of the report)';
/** Workouts kept, and lines in each. What the lifter said is never among the lines that go. */
export const KEEP_WORKOUTS = 3;
/** A workout they didn't count (not-counted.ts) is kept beside them, this many, so a week of training doesn't push the comments out before they are sent. */
export const KEEP_NOT_COUNTED = 5;
/** A page that loads again under a workout begins a new part of it here. Parts are one workout, or a fourth reload would push out what was said before the first (Dec 29). */
const PART_MS = 3 * 3600_000;
const KEEP_PARTS = 12;
const startsNew = (w, i, list) => i === 0 || w.name !== list[i - 1].name || w.at - list[i - 1].at > PART_MS;
/** Each workout as its parts, oldest first. */
export const visits = (list: Loose[]): Loose[][] => list.reduce<Loose[][]>((all, w, i) => { if (startsNew(w, i, list)) all.push([]); all.at(-1).push(w); return all; }, []);
/** The parts of the last `n` workouts. */
const lastOf = (list, n) => {
  const from = list.map(startsNew).flatMap((starts, i) => (starts ? [i] : []));
  return from.length ? list.slice(from.at(-n) ?? 0).slice(-Math.max(n, KEEP_PARTS)) : [];
};
const lasting = (list) => { const outs = lastOf(list.filter((w) => w.not), KEEP_NOT_COUNTED), own = lastOf(list.filter((w) => !w.not), KEEP_WORKOUTS); return list.filter((w) => outs.includes(w) || own.includes(w)); };
export const KEEP_LINES = 1200;
const THEIRS = new Set(['heard', 'safety']);

export class BuddyLog {
  declare storage: Shelf; declare now: any; declare figures: any; declare holds: any; declare waits: any; declare gentle: any;
  declare quiet: any; declare wrote: any; declare wiped: any; declare open: any; declare next: any; declare saved: boolean;
  declare begun: Set<any>; declare workouts: any[]; declare raw: any;
  /** @param o figures: the 3D lifter's times on this device (in3d.ts) */
  constructor({ storage, now = () => Date.now(), figures = () => null }: {storage: Shelf, now?: () => number, figures?: () => Loose|null}) {
    Object.assign(this, { storage, now, figures });
    this.holds = () => false; // a workout with something in it still to go out (words-out.ts)
    this.waits = () => false; // one whose whole report still has to go to the account (report-out.ts): kept as it is
    this.gentle = () => null; // the warm-up and the gentle moves of the workout under way (between.ts gentleOut)
    this.quiet = () => false; // is the switch off now: a line from then stays, whoever says it
    this.wrote = () => {}; // each line heard, as it is; and the record taken out by hand (words-safe.ts)
    this.wiped = () => {};
    this.open = null;
    this.next = null;
    this.saved = true;
    this.begun = new Set(); // the workouts begun on this page, by their time: of those this page knows best
    this.workouts = [];
    this.refresh();
  }

  /** Another tab writes in the same place. What it has added since comes in, and what it took out goes, or this page's older copy would wipe a line that has not gone yet (Dec 29). */
  refresh() {
    const raw = this.storage.getItem(BUDDY_LOG);
    if (raw === this.raw) return;
    this.raw = raw;
    let kept = [];
    try { kept = JSON.parse(raw); } catch { /* unreadable: start again */ }
    const had = new Map(this.workouts.map((w) => [w.at, w]));
    const all = (Array.isArray(kept) ? kept : []).filter((w) => Array.isArray(w?.lines)).map((w) => {
      const own = had.get(w.at);
      return !own ? w : this.begun.has(w.at) ? join(own, w) : Object.assign(own, w);
    });
    this.workouts = [...all, ...this.workouts.filter((w) => this.begun.has(w.at) && !all.includes(w))].sort((a, b) => a.at - b.at);
  }

  /** Change something in a workout, whichever page began it. */
  change(what: () => void) {
    this.refresh();
    what();
    this.write();
  }

  /** A workout starts; it is kept from its first heard word or finished set. */
  begin(about: {name: string, build: string}) {
    this.open = null;
    this.next = { at: this.now(), goes: true, whole: true, ...about }; // goes: said when its words go to the account (words-out.ts); whole: and its report (report-out.ts)
  }

  ensure() {
    if (this.open || !this.next) return this.open;
    this.open = { ...this.next, dropped: 0, lines: [], sets: [] };
    this.next = null;
    this.begun.add(this.open.at);
    this.change(() => {
      const all = [...this.workouts, this.open], last = lasting(all), keep = all.filter((w) => last.includes(w) || this.waits(w));
      this.workouts = all.filter((w) => keep.includes(w) || this.holds(w));
      for (const w of this.workouts) if (!keep.includes(w)) { const left = unsent(w); w.dropped += w.lines.length - left.length; w.lines = left; } // old, and only here for what still has to go: that alone, or it fills the storage
    });
    return this.open;
  }

  /** @param detail JSON-able; empty values are left out */
  add(type: string, detail: Record<string, unknown> = {}) {
    const w = this.ensure();
    if (!w) return;
    w.lines.push([this.now() - w.at, type, Object.fromEntries(Object.entries<unknown>({ ...detail, ...(this.quiet() && { sent: 'off' }) }).filter(([, v]) => v !== null && v !== undefined && v !== false && v !== ''))]);
    if (type === 'heard') this.wrote(w, w.lines.at(-1));
    if (w.lines.length > KEEP_LINES) {
      const i = w.lines.findIndex(([, t]) => !THEIRS.has(t));
      if (i >= 0) {
        w.lines.splice(i, 1);
        w.dropped += 1;
      }
    }
    this.save();
  }

  /** Lines just heard that turn out to be private once taken together: they stay on this device (words-out.ts, report-out.ts). */
  keepBack(said: string[]) {
    this.change(() => { for (const [, type, d] of this.open?.lines.slice(-20) ?? []) if (type === 'heard' && !d.sent && said.includes(d.mine ?? d.text)) d.sent = 'stays'; });
  }

  all() { return this.workouts; }

  /** One that this storage lost. */
  put(w: Loose) { this.workouts = [...this.workouts, w].sort((a, b) => a.at - b.at); }

  /** The warm-up and the moves, and the 3D lifter's times, as they stand; `at` becomes `after`, seconds after the workout began (below nothing: he was there before it). */
  figure() {
    const gentle = this.gentle();
    if (gentle) this.open.gentle = gentle;
    const { at = null, ...f } = this.figures() ?? {};
    if (Object.keys(f).length) this.open.figure = Object.fromEntries(Object.entries({ ...f, after: at && Math.round((at - this.open.at) / 100) / 10 }).filter(([, v]) => v !== null && v !== ''));
  }

  /** The sets as they stand, replaced each time. @param rows Session.log */
  sets(rows: Loose[]) {
    if (!this.open) return;
    this.open.sets = rows.map((r) => ({ lift: r.name, set: r.kind === 'warmup' ? 'warm-up' : `${r.set}/${r.of}`, reps: r.reps, weight: r.weight, load: r.load, left: r.rir, told: Boolean(r.told), cut: r.cut || undefined, unsure: r.unsure }));
    this.figure();
    this.save();
  }

  end(detail) {
    if (this.open) {
      Object.assign(this.open, detail, { over: true });
      this.figure();
      this.save();
    }
    this.open = this.next = null;
  }

  /** The lift from one moment to another isn't counted, or is after all: whatever was said in it, in every part of it if the page had closed. */
  markNotCounted(from, to, on) {
    this.change(() => {
      for (const w of this.workouts.filter((w) => w.at <= to && w.at + (w.lines.at(-1)?.[0] ?? 0) >= from)) if (on) w.not = true; else delete w.not;
    });
  }

  clear() {
    this.wiped();
    this.workouts = [];
    this.open = this.next = null;
    this.begun.clear();
    this.storage.removeItem(BUDDY_LOG);
    this.raw = null;
  }

  /** What this page's own workout has now. */
  save() { this.change(() => {}); }

  write() {
    try {
      const raw = JSON.stringify(this.workouts);
      this.storage.setItem(BUDDY_LOG, raw);
      this.raw = raw;
      this.saved = true;
    } catch {
      this.saved = false; // storage full: it stays in memory until the page closes, and the screen says so
    }
  }
}

const heardIn = (w) => w.lines.filter(([, t]) => t === 'heard').length;
/** For the screen: what the report holds. */
export const tally = (workouts: Loose[]) => ({ workouts: workouts.length, heard: workouts.reduce((n, w) => n + heardIn(w), 0) });

/**
 * The report as text: the sets, then every line in order.
 * People can read it and a script can parse it: "# " a head, "## " a workout, "### " a part, one JSON object a line.
 * @param env key: only so it can be taken out if it ever got in
 */
export function reportText(workouts: Loose[], { build, now, userAgent = '', key = null }: {build: string, now: number, userAgent?: string, key?: string|null}) {
  const head = ['domestique-gym-report v1', `build: ${build}`, `made: ${new Date(now).toISOString()}`, `phone: ${userAgent}`, `key saved: ${key ? 'yes' : 'no'}`, 'lines: seconds since the workout began, type, details'];
  const body = workouts.flatMap((w, i) => [
    '',
    `## ${i + 1} ${w.name} at ${new Date(w.at).toISOString()} build ${w.build}${w.not ? ', not counted by the lifter' : ''}: heard ${heardIn(w)}, calls ${w.calls ?? 0}, usd ${w.usd ?? 0}${w.dropped ? `, ${w.dropped} of the buddy's own lines dropped` : ''}`,
    '### sets',
    ...w.sets.map((s) => JSON.stringify(s)),
    ...(w.lines.some(([, t]) => t === 'rest') ? ['### rests (seconds from the end of the planned rest to the first rep: where it stood for them, and where they were counted in)', JSON.stringify(restSums(w.lines.filter(([, t]) => t === 'rest').map(([, , d]) => d)))] : []),
    ...(w.gentle ? ['### warm-up and moves', JSON.stringify(w.gentle)] : []),
    ...(w.figure ? ['### the 3D lifter (seconds; tried and gap in ms, late in a hundred)', JSON.stringify(w.figure)] : []),
    '### lines',
    ...w.lines.map(([ms, type, { sent, stays, ...d }]) => `${(ms / 1000).toFixed(1)} ${type} ${JSON.stringify(d)}`),
  ]);
  const text = redact(head.concat(body).join('\n'));
  return key ? text.split(key).join('[redacted]') : text;
}
