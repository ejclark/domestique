/**
 * Why things go away: every sheet, dialog or voice cue that leaves records
 * one reason from a fixed vocabulary, so the learning loop can count how
 * riders really dismiss things (backdrop taps vs the Done button, lines cut
 * off vs heard to the end) and evals can assert it ("When the rider presses
 * Escape, Then it closes with reason escape"). The mechanic is absorbed from
 * Base UI and Radix, whose open-change events carry a reason; nothing else.
 *
 * Recording only: no caller may change what the rider sees or hears because
 * of this module. A record is { what, reason, at, ms }: which surface (an id
 * like 'adjust' or 'voice.p3'), the reason, when it went (epoch ms) and how
 * long it was open. Never text, numbers the rider produced or anything
 * personal (ADR 0003).
 *
 * The core (makeLog) is pure: it takes a storage and a clock. The page's own
 * log (closes()) keeps the last MAX in memory and in localStorage under KEY,
 * and Settings → Copy diagnostics carries its summary (diag.js).
 */

import { phone } from './saved.js';
import { K } from './saved-keys.js';

/** The vocabulary. Each reason means one thing; record() refuses any other word. */
export const REASONS = Object.freeze({
  'close-button': "the surface's own Done, Close or Back button",
  backdrop: 'a tap outside the sheet, on its backdrop',
  escape: 'Escape, or the phone\'s back gesture on a modal dialog (the browser reports both as cancel, so they cannot be told apart)',
  back: 'browser history back (popstate); not wired yet',
  swipe: 'a swipe that dismisses the sheet; not wired yet',
  voice: 'a spoken command; not wired yet',
  completed: "the surface finished its job and closed itself (the group ride linked)",
  programmatic: 'closed by code with no rider action we know of (the fallback)',
  finished: 'a voice line spoken to its end',
  replaced: 'cut off, or swept from the queue, by a higher-priority voice line',
  stale: 'a queued voice line waited past its limit (voice.js WAIT_MS) and was dropped unspoken',
  skipped: 'a routine voice line that never waits arrived while another line played',
  timeout: 'a voice line never started (STALL_MS) or lost its end event (overdue) and was freed',
  error: 'the speech engine raised a real error on the line',
  cleared: 'dropped from the queue when the voice was reset (a stall, or the Voice check tap)',
});

/** Records kept, newest last. */
export const MAX = 200;
/** Where the page's log lives on the phone. */
export const KEY = K.closes;

/** True for a word in the vocabulary. @param {string} reason */
export const isReason = (reason) => Object.hasOwn(REASONS, reason);

/**
 * A close log over a storage (or none) and a clock. Pure apart from what it is handed.
 * @param {{storage?: Storage|null, key?: string, max?: number, now?: () => number}} [o]
 */
export function makeLog({ storage = null, key = KEY, max = MAX, now = () => Date.now() } = {}) {
  let list = [];
  try {
    const saved = JSON.parse(storage?.getItem(key) ?? '[]');
    if (Array.isArray(saved)) list = saved.filter((r) => r && typeof r.what === 'string' && isReason(r.reason)).slice(-max);
  } catch {
    /* bad JSON or no storage: start empty */
  }
  const save = () => {
    try {
      storage?.setItem(key, JSON.stringify(list));
    } catch {
      /* full or blocked storage: memory still has it */
    }
  };
  return {
    /**
     * Note that something went away, and why.
     * @param {string} what surface id, e.g. 'adjust', 'link-sheet', 'voice.p3'
     * @param {string} reason a key of REASONS; any other word throws a RangeError
     * @param {number} [openedAt] when it opened (epoch ms); ms open is 0 without it
     * @param {number} [at] when it went (epoch ms); the log's clock by default
     * @returns {{what: string, reason: string, at: number, ms: number}}
     */
    record(what, reason, openedAt, at = now()) {
      if (!isReason(reason)) throw new RangeError(`unknown close reason "${reason}" (close-reasons.js REASONS)`);
      if (typeof what !== 'string' || !what) throw new TypeError('close record needs a surface id');
      const ms = Number.isFinite(openedAt) ? Math.max(0, Math.round(at - openedAt)) : 0;
      const rec = { what, reason, at: Math.round(at), ms };
      list.push(rec);
      if (list.length > max) list = list.slice(-max);
      save();
      return rec;
    },
    /** The kept records, oldest first (a copy). */
    recent: () => list.map((r) => ({ ...r })),
    /** Counts by surface and reason: { adjust: { backdrop: 3, 'close-button': 1 } }. */
    summary: () => summarize(list),
    /** Forget every record (memory and storage). */
    clear() {
      list = [];
      save();
    },
  };
}

/** Counts by what x reason. @param {{what: string, reason: string}[]} list */
export function summarize(list) {
  const out = {};
  for (const { what, reason } of list) {
    out[what] ??= {};
    out[what][reason] = (out[what][reason] ?? 0) + 1;
  }
  return out;
}

let pageLog = null;
/** The page's own log, made on first use (localStorage in a browser, memory elsewhere). */
export function closes() {
  if (!pageLog) {
    let storage = null;
    try {
      storage = typeof window !== 'undefined' ? phone : null;
    } catch {
      /* storage blocked */
    }
    pageLog = makeLog({ storage });
  }
  return pageLog;
}

/** Record on the page's log. @see makeLog */
export const record = (what, reason, openedAt, at) => closes().record(what, reason, openedAt, at);
/** The page's kept records, oldest first. */
export const recent = () => closes().recent();
/** The page's counts by what x reason. */
export const summary = () => closes().summary();

/**
 * Open and close bookkeeping for one surface: open() marks the time, close()
 * records once and only while open, so a double close or a close of a
 * surface that never opened records nothing. Never throws into the caller's
 * close path (the rider's screen must close whatever happens here); an
 * unknown reason is caught by the tests, which read the log.
 * @param {string} what
 * @param {{log?: ReturnType<typeof makeLog>, now?: () => number}} [o]
 */
export function tracker(what, { log, now = () => Date.now() } = {}) {
  let openedAt = null;
  return {
    get isOpen() {
      return openedAt !== null;
    },
    open() {
      openedAt = now();
    },
    close(reason) {
      if (openedAt === null) return null;
      const from = openedAt;
      openedAt = null;
      try {
        return (log ?? closes()).record(what, reason, from, now());
      } catch {
        return null;
      }
    },
  };
}

/**
 * Track a native <dialog>: a 'cancel' event (Escape, or the back gesture)
 * marks the reason escape; code that closes it says why first with
 * because(reason); the 'close' event records the reason, or programmatic
 * when nobody said. Call opened() right after showModal().
 * @param {{addEventListener: Function}|null|undefined} dialog
 * @param {string} what
 * @param {{log?: ReturnType<typeof makeLog>, now?: () => number}} [o]
 */
export function watchDialog(dialog, what, o = {}) {
  const t = tracker(what, o);
  let why = null;
  dialog?.addEventListener?.('cancel', () => {
    why = 'escape';
  });
  dialog?.addEventListener?.('close', () => {
    t.close(why ?? 'programmatic');
    why = null;
  });
  return {
    opened() {
      why = null;
      t.open();
    },
    /** Say why before closing it from code. @param {string} reason */
    because(reason) {
      why = reason;
    },
    get isOpen() {
      return t.isOpen;
    },
  };
}
