/**
 * Everything said in a workout, kept whole for the report the lifter sends (ADR 0038). On the first voice ride
 * (Dec 21) the feedback was the point and most of it was lost, so here every line heard is kept with what was done
 * about it, and feedback is kept a second time by itself, joined up, with the moment it was about.
 *
 * It lives only in this phone's storage; nothing here sends it. It leaves by the lifter's own tap (buddy-report.js), but for remarks about the app (send-remarks.js).
 * The Claude key never goes in, and redact() goes over every string on the way out as a last guard.
 */
import { redact } from '../shape.js';
import { K } from '../saved.js';

export const BUDDY_LOG = K.buddyLog;
/** Workouts kept, and lines in each. Feedback and what the lifter said are never the lines that go. */
export const KEEP_WORKOUTS = 3;
/** A workout they didn't count (not-counted.js) is kept beside them, this many, so a week of training doesn't push the comments out before they are sent. */
export const KEEP_NOT_COUNTED = 5;
/** A page that loads again under a workout begins a new part of it here. Parts are one workout, or a fourth reload would push out what was said before the first (Dec 29). */
const PART_MS = 3 * 3600_000;
const KEEP_PARTS = 12;
/** The parts of the last `n` workouts. */
const lastOf = (list, n) => {
  const from = list.map((w, i) => i === 0 || w.name !== list[i - 1].name || w.at - list[i - 1].at > PART_MS).flatMap((starts, i) => (starts ? [i] : []));
  return from.length ? list.slice(from.at(-n) ?? 0).slice(-Math.max(n, KEEP_PARTS)) : [];
};
const lasting = (list) => { const outs = lastOf(list.filter((w) => w.not), KEEP_NOT_COUNTED), own = lastOf(list.filter((w) => !w.not), KEEP_WORKOUTS); return list.filter((w) => outs.includes(w) || own.includes(w)); };
export const KEEP_LINES = 1200;
const THEIRS = new Set(['heard', 'feedback', 'safety']);

export class BuddyLog {
  /** @param {{storage: Storage, now?: () => number, figures?: () => object|null}} o figures: the 3D lifter's times on this device (in3d.js) */
  constructor({ storage, now = () => Date.now(), figures = () => null }) {
    Object.assign(this, { storage, now, figures });
    this.holds = () => false; // a workout with something in it still to go out (send-remarks.js)
    this.open = null;
    this.next = null;
    this.saved = true;
    try {
      const kept = JSON.parse(storage.getItem(BUDDY_LOG));
      this.workouts = Array.isArray(kept) ? kept.filter((w) => Array.isArray(w?.lines) && Array.isArray(w?.feedback)) : [];
    } catch {
      this.workouts = [];
    }
  }

  /** A workout starts; it is kept from its first heard word or finished set. @param {{name: string, build: string}} about */
  begin(about) {
    this.open = null;
    this.next = { at: this.now(), ...about };
  }

  ensure() {
    if (this.open || !this.next) return this.open;
    this.open = { ...this.next, dropped: 0, lines: [], feedback: [], sets: [] };
    this.next = null;
    const all = [...this.workouts, this.open], keep = lasting(all);
    this.workouts = all.filter((w) => keep.includes(w) || this.holds(w)).slice(-3 * KEEP_PARTS);
    return this.open;
  }

  /** @param {string} type @param {object} [detail] JSON-able; empty values are left out */
  add(type, detail = {}) {
    const w = this.ensure();
    if (!w) return;
    w.lines.push([this.now() - w.at, type, Object.fromEntries(Object.entries(detail).filter(([, v]) => v !== null && v !== undefined && v !== false && v !== ''))]);
    if (w.lines.length > KEEP_LINES) {
      const i = w.lines.findIndex(([, t]) => !THEIRS.has(t));
      if (i >= 0) {
        w.lines.splice(i, 1);
        w.dropped += 1;
      }
    }
    this.save();
  }

  /**
   * One piece of feedback, whole. The same id again replaces it, for a thought that went on after "Got it".
   * @param {string} text @param {{where: string, id?: number, by?: string}} o where: the moment it was about; by: how it came to be
   *   feedback ('note', 'feedback', 'why': an answer to "What went wrong?", 'coach': Claude took it for that, else nobody can say) @returns {number} its id
   */
  feedback(text, { where, id = null, by }) {
    const w = this.ensure();
    if (!w) return 0;
    const old = w.feedback.find((f) => f.id === id);
    const last = this.now() - w.at;
    const it = old ?? { id: w.feedback.length + 1, ms: last, where, by: by ?? 'unsure' };
    if (it.text !== text) delete it.went; // more of it than has gone: it goes again, whole (send-remarks.js)
    Object.assign(it, { text, last, ...(this.unsure?.() && { unsure: true }) }); // unsure: it may be out of a song; once so, always so
    if (!old) w.feedback.push(it);
    this.save();
    return old?.id ?? w.feedback.length;
  }

  /** The 3D lifter's times as they stand; `at` becomes `after`, seconds after the workout began (below nothing: he was there before it). */
  figure() {
    const { at = null, ...f } = this.figures() ?? {};
    if (Object.keys(f).length) this.open.figure = Object.fromEntries(Object.entries({ ...f, after: at && Math.round((at - this.open.at) / 100) / 10 }).filter(([, v]) => v !== null && v !== ''));
  }

  /** The sets as they stand, replaced each time. @param {object[]} rows Session.log */
  sets(rows) {
    if (!this.open) return;
    this.open.sets = rows.map((r) => ({ lift: r.name, set: r.kind === 'warmup' ? 'warm-up' : `${r.set}/${r.of}`, reps: r.reps, weight: r.weight, load: r.load, left: r.rir, told: Boolean(r.told), cut: r.cut || undefined, unsure: r.unsure }));
    this.figure();
    this.save();
  }

  end(detail) {
    if (this.open) {
      Object.assign(this.open, detail);
      this.figure();
      this.save();
    }
    this.open = this.next = null;
  }

  /** The lift from one moment to another isn't counted, or is after all: whatever was said in it, in every part of it if the page had closed. */
  markNotCounted(from, to, on) {
    const its = this.workouts.filter((w) => w.at <= to && w.at + (w.lines.at(-1)?.[0] ?? 0) >= from);
    for (const w of its) if (on) w.not = true; else delete w.not;
    if (its.length) this.save();
  }

  clear() {
    this.workouts = [];
    this.open = this.next = null;
    this.storage.removeItem(BUDDY_LOG);
  }

  save() {
    try {
      this.storage.setItem(BUDDY_LOG, JSON.stringify(this.workouts));
      this.saved = true;
    } catch {
      this.saved = false; // storage full: it stays in memory until the page closes, and the screen says so
    }
  }
}

const heardIn = (w) => w.lines.filter(([, t]) => t === 'heard').length;
/** For the screen: what the report holds. @param {object[]} workouts */
export const tally = (workouts) => ({ workouts: workouts.length, feedback: workouts.reduce((n, w) => n + w.feedback.length, 0), heard: workouts.reduce((n, w) => n + heardIn(w), 0) });

/**
 * The report as text: feedback first, since it becomes work items, then the sets, then every line in order.
 * People can read it and a script can parse it: "# " a head, "## " a workout, "### " a part, one JSON object a line.
 * @param {object[]} workouts @param {{build: string, now: number, userAgent?: string, key?: string|null}} env key: only so it can be taken out if it ever got in
 */
export function reportText(workouts, { build, now, userAgent = '', key = null }) {
  const head = ['domestique-gym-report v1', `build: ${build}`, `made: ${new Date(now).toISOString()}`, `phone: ${userAgent}`, `key saved: ${key ? 'yes' : 'no'}`, 'feedback: whole, in their words, with the moment it was about', 'lines: seconds since the workout began, type, details'];
  const body = workouts.flatMap((w, i) => [
    '',
    `## ${i + 1} ${w.name} at ${new Date(w.at).toISOString()} build ${w.build}${w.not ? ', not counted by the lifter' : ''}: feedback ${w.feedback.length}, heard ${heardIn(w)}, calls ${w.calls ?? 0}, usd ${w.usd ?? 0}${w.dropped ? `, ${w.dropped} of the buddy's own lines dropped` : ''}`,
    '### feedback',
    ...(w.feedback.length ? w.feedback.map((f) => JSON.stringify({ id: `${i + 1}.${f.id}`, s: Math.round(f.ms / 1000), where: f.where, text: f.text })) : ['none']),
    '### sets',
    ...w.sets.map((s) => JSON.stringify(s)),
    ...(w.figure ? ['### the 3D lifter (seconds; tried and gap in ms, late in a hundred)', JSON.stringify(w.figure)] : []),
    '### lines',
    ...w.lines.map(([ms, type, d]) => `${(ms / 1000).toFixed(1)} ${type} ${JSON.stringify(d)}`),
  ]);
  const text = redact(head.concat(body).join('\n'));
  return key ? text.split(key).join('[redacted]') : text;
}
