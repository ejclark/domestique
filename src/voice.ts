/**
 * Speech output through the phone's text-to-speech, which plays through
 * whatever headphones are paired (bone conduction on the bike).
 * Chrome lets a page speak only after one tap on it, so the Start button
 * unlocks speech for the rest of the ride. Chimes are short sine tones
 * through Web Audio, unlocked by the same tap.
 */

import { speechMs } from './director.ts';
import { record } from './close-reasons.ts';

let audio = null;

/** Make sure Web Audio can play; call from a tap. */
export function unlockAudio() {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  audio ??= new Ctx();
  audio.resume?.();
}

/** Notes per chime: [frequency Hz, start s, length s]. */
export const TONES = {
  good: [[660, 0, 0.09], [880, 0.1, 0.16]], // rising: back where you should be
  tick: [[880, 0, 0.06]], // countdown
  go: [[1175, 0, 0.25]], // the step starts now
  lift: [[784, 0, 0.16], [988, 0.18, 0.16], [1319, 0.36, 0.5]], // rest is over, from across a room: three rising, the last one long
  warn: [[523, 0, 0.12], [392, 0.15, 0.2]], // falling: ease off
  heads: [[740, 0, 0.08], [740, 0.14, 0.08]], // something's coming
};
export type Chime = keyof typeof TONES;

/**
 * How loud a chime peaks, 0 to 1. Loudness decides whether it is heard over a fan and a class (Dec 22 research: at 0.3 it was
 * likely lost), and a soft start over 20 ms keeps it from startling. Notes of one chime follow each other, so this can't clip.
 */
export const LOUD = 0.6;
const ATTACK_S = 0.02;

/** Play a chime. A page loaded again mid-ride has sound asleep until it is asked for once more after a tap. */
export function chime(kind: Chime) {
  if (!audio || !TONES[kind]) return;
  if (audio.state !== 'running') audio.resume?.();
  const t0 = audio.currentTime + 0.01;
  for (const [f, at, dur] of TONES[kind]) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(LOUD, t0 + at + ATTACK_S);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    o.connect(g).connect(audio.destination);
    o.start(t0 + at);
    o.stop(t0 + at + dur + 0.03);
  }
}

/** Priorities, as the director's kinds (director.ts KINDS): step and choice 3, warn, nudge and report 2, info 1. */
export const PRIORITY = { step: 3, choice: 3, warn: 2, nudge: 2, report: 2, info: 1 };

/**
 * How long a line may wait behind a higher or equal one before it is stale,
 * by priority. A step or warning still holds a few seconds late; a nudge is
 * about the last few seconds of riding, so after 6 s it may no longer fit; a
 * routine status line never waits (design choices, not sourced numbers).
 */
export const WAIT_MS = { 3: 30000, 2: 6000, 1: 0 };

/** A line that hasn't started this long after speak() didn't play (Chrome drops some; iOS needs a tap first). */
export const STALL_MS = 5000;
/** A line that takes longer than this to start is not getting out: a working voice starts in a few tenths (a design threshold). */
const LATE_START_MS = 1000;

/** Gap between cancel() and the next speak(): Chrome on Android can drop a speak() issued straight after cancel(). */
export const AFTER_CANCEL_MS = 120;

/**
 * A line the speech engine fails is tried again: once as it was, then with another English voice that lives on the
 * phone, in case the usual one is the trouble. Eric's Pixel (Dec 21) failed 60 of 159 lines, each in about 0.1 s,
 * and nothing tried twice. 'not-allowed' needs a tap, so trying again can't help.
 */
export const RETRY_MS = [400, 800];

/** A line that broke after this much was partly heard, so saying it again would only repeat it. */
const HALF_SAID_MS = 1500;

/** Another English voice on the phone than the one it would pick itself; none, null. */
export function otherVoice(synth: Loose) {
  const all = synth.getVoices?.() ?? [];
  return all.find((v) => /^en\b/i.test(v.lang) && v.localService && !v.default) ?? null;
}

/** A line still "playing" well past its length lost its end event (a known Chrome quirk); free the voice. */
const overdue = (line, t) => line.started && t - line.startedAt > 2 * speechMs(line.text) + 3000;

/** Errors raised by our own cancel(): a line given way, not a broken voice. */
const OWN_CUT = new Set(['interrupted', 'canceled']);

/**
 * The phone's voice with a priority queue (heuristic review H7). One line
 * plays at a time and nothing cuts off a line of equal or higher priority:
 * a step instruction always finishes. A higher line cuts off a lower one
 * (a step change cuts in on a status line); an equal or lower line waits
 * until the line playing ends, then plays if it isn't stale (WAIT_MS), or is
 * dropped. Voice health (H6) goes to onHealth: 'ok' when a line starts,
 * 'failed' on a real speech error or a line that never starts, 'unsupported'
 * where there is no speech at all.
 * @param o onError: each engine error; last: no more tries
 * Every line said leaves exactly once through onGone, with why (close-reasons.ts
 * REASONS: finished, replaced, stale, skipped, timeout, error, cleared) and the
 * time it was asked for; `what` is 'voice.p' + its priority, never its text.
 * Recording only: onGone can't change what is spoken or when.
 */
export function createSpeaker({
  synth = globalThis.speechSynthesis ?? null,
  Utterance = globalThis.SpeechSynthesisUtterance,
  report = () => {},
  onHealth = () => {},
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (h) => clearTimeout(h),
  onGone = record,
  onError = () => {},
}: {synth?: Loose|null, Utterance?: Function, report?: (type: string, detail?: Loose) => void,   onHealth?: (h: 'ok'|'failed'|'unsupported') => void, now?: () => number,   setTimer?: Function, clearTimer?: Function,   onGone?: (what: string, reason: string, askedAt: number, at: number) => void,   onError?: (e: {error: string, tries: number, last: boolean, text: string, started: boolean}) => void} = {}) {
  /** A line left the voice: note why, once, and never let the note break the voice. */
  const gone = (line, reason) => {
    if (!line || line.gone) return;
    line.gone = true;
    try {
      onGone(`voice.p${line.p}`, reason, line.at, now());
    } catch {
      /* a bad note must not stop the coach */
    }
  };
  let current = null; // { text, p, u, started }
  let waiting = []; // { text, p, at }
  let stall = null;
  let health = null;
  let cutAt = -Infinity;
  const setHealth = (h, detail?) => {
    if (h === health) return;
    health = h;
    if (h !== 'ok') report(`voice-${h}`, detail);
    onHealth(h);
  };

  function next() {
    current = null;
    const t = now();
    waiting = waiting.filter((w) => t - w.at <= WAIT_MS[w.p] || gone(w, 'stale')); // gone() is falsy: a stale line leaves, noted
    waiting.sort((a, b) => b.p - a.p || a.at - b.at);
    const w = waiting.shift();
    if (w) start(w.text, w.p, w.at);
  }

  function start(text, p, at = now(), tries = 0) {
    const u = new (Utterance as typeof SpeechSynthesisUtterance)(text);
    u.rate = 1.05;
    const other = tries === RETRY_MS.length ? otherVoice(synth) : null;
    if (other) Object.assign(u, { voice: other, lang: other.lang });
    const line: {text: string, p: number, u: SpeechSynthesisUtterance, started: boolean, at: number, startedAt?: number, gone?: boolean} = { text, p, u, started: false, at };
    current = line;
    const mine = () => current === line;
    u.onstart = () => {
      line.started = true;
      line.startedAt = now();
      if (stall) clearTimer(stall);
      stall = null;
      report('speech-start', { text });
      setHealth('ok');
    };
    u.onend = () => {
      report('speech-end', { text });
      if (mine()) {
        gone(line, 'finished');
        next();
      }
    };
    u.onerror = (e) => {
      const error = e?.error;
      report('speech-error', { error });
      if (OWN_CUT.has(error)) return; // we cut it for a higher line; that line carries on
      if (!mine()) return;
      if (stall) clearTimer(stall);
      stall = null;
      setHealth('failed', { error });
      const again = tries < RETRY_MS.length && error !== 'not-allowed' && !(line.started && now() - line.startedAt > HALF_SAID_MS);
      onError({ error: error ?? 'unknown', tries, last: !again, text, started: line.started });
      if (again) {
        const slot = { text, p, u: null, started: false, at }; // holds the turn, so a higher line can still cut in
        line.gone = true; // the same line, still on its way
        current = slot;
        synth.cancel?.();
        setTimer(() => {
          if (current === slot) start(text, p, at, tries + 1);
        }, RETRY_MS[tries]);
        return;
      }
      gone(line, 'error');
      next();
    };
    if (stall) clearTimer(stall);
    stall = setTimer(() => {
      stall = null;
      if (!mine() || line.started) return;
      setHealth('failed', { error: 'never-started' });
      report('speech-never', { text });
      gone(line, 'timeout');
      for (const w of waiting) {
        gone(w, 'cleared');
        report('speech-never', { text: w.text });
      }
      waiting = []; // the voice isn't playing; don't pile lines up behind it
      current = null;
      synth.cancel();
    }, STALL_MS);
    synth.speak(u);
    report('speech-queued', { text });
  }

  return {
    /**
     * Speak a line at a priority (PRIORITY).
     */
    say(text: string, p: number = PRIORITY.info) {
      if (!text) return;
      if (!synth || !Utterance) {
        report('speech-unsupported');
        setHealth('unsupported');
        return;
      }
      if (current && overdue(current, now())) {
        report('speech-overdue', { text: current.text });
        gone(current, 'timeout');
        current = null;
        synth.cancel();
      }
      if (!current && now() - cutAt < AFTER_CANCEL_MS) {
        current = { text, p, u: null, started: false, at: now() };
        const slot = current;
        setTimer(() => {
          if (current === slot) start(text, p, slot.at);
        }, AFTER_CANCEL_MS);
        return;
      }
      if (!current) return start(text, p);
      if (p > current.p) {
        // a higher line cuts in: the lower one gives way, and so do lines waiting behind it (never above it)
        for (const w of waiting) gone(w, 'replaced');
        waiting = [];
        const cut = current;
        gone(cut, 'replaced');
        current = { text, p, u: null, started: false, at: now() }; // holds the slot through the gap
        const slot = current;
        synth.cancel();
        report('speech-cut', { text: cut.text });
        if (!cut.started && now() - cut.at > LATE_START_MS) report('speech-never', { text: cut.text });
        setTimer(() => {
          if (current === slot) start(text, p, slot.at);
        }, AFTER_CANCEL_MS);
        return;
      }
      if (WAIT_MS[p] > 0) waiting.push({ text, p, at: now() });
      else {
        report('speech-skipped', { text });
        gone({ p, at: now() }, 'skipped');
      }
    },

    /** The rider is talking: stop now, and drop what was waiting. */
    hush() {
      if (!current) return;
      for (const w of [current, ...waiting]) gone(w, 'cleared');
      report('speech-cut', { text: current.text });
      waiting = [];
      current = null;
      if (stall) clearTimer(stall);
      stall = null;
      cutAt = now();
      synth.cancel();
    },

    /**
     * From a tap: clear a stuck voice and speak a short check line at once,
     * inside the tap, so a browser that needs a gesture lets it play.
     * */
    retry(text: string) {
      if (!synth || !Utterance) return setHealth('unsupported');
      for (const w of waiting) gone(w, 'cleared');
      gone(current, 'cleared');
      waiting = [];
      current = null;
      if (synth.speaking || synth.pending) synth.cancel();
      synth.resume?.();
      start(text, PRIORITY.step);
    },
  };
}

