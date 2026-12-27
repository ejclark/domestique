/**
 * Everything said in a workout, kept whole for the report the lifter sends (ADR 0038). On the first voice ride
 * (Dec 21) the feedback was the point and most of it was lost, so here every line heard is kept with what was done
 * about it, and feedback is kept a second time by itself, joined up, with the moment it was about.
 *
 * It lives only in this phone's storage; nothing here sends it. It leaves by the lifter's own tap (buddy-report.js).
 * The Claude key never goes in, and redact() goes over every string on the way out as a last guard.
 */
import { redact } from '../shape.js';
import { K } from '../saved.js';

export const BUDDY_LOG = K.buddyLog;
/** Workouts kept, and lines in each. Feedback and what the lifter said are never the lines that go. */
export const KEEP_WORKOUTS = 3;
export const KEEP_LINES = 1200;
const THEIRS = new Set(['heard', 'feedback', 'safety']);

export class BuddyLog {
  /** @param {{storage: Storage, now?: () => number, figures?: () => object|null}} o figures: the 3D lifter's times on this device (in3d.js) */
  constructor({ storage, now = () => Date.now(), figures = () => null }) {
    Object.assign(this, { storage, now, figures });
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
    this.workouts = [...this.workouts, this.open].slice(-KEEP_WORKOUTS);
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
   * @param {string} text @param {{where: string, id?: number}} o where: the moment it was about @returns {number} its id
   */
  feedback(text, { where, id = null }) {
    const w = this.ensure();
    if (!w) return 0;
    const old = w.feedback.find((f) => f.id === id);
    if (old) old.text = text;
    else w.feedback.push({ id: w.feedback.length + 1, ms: this.now() - w.at, where, text });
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
    this.open.sets = rows.map((r) => ({ lift: r.name, set: r.kind === 'warmup' ? 'warm-up' : `${r.set}/${r.of}`, reps: r.reps, weight: r.weight, load: r.load, left: r.rir, told: Boolean(r.told), cut: r.cut || undefined }));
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
    `## ${i + 1} ${w.name} at ${new Date(w.at).toISOString()} build ${w.build}: feedback ${w.feedback.length}, heard ${heardIn(w)}, calls ${w.calls ?? 0}, usd ${w.usd ?? 0}${w.dropped ? `, ${w.dropped} of the buddy's own lines dropped` : ''}`,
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
