/**
 * Chrome's recogniser as it was measured on Dec 31 (ADR 0133), on a made-up clock: a workout of talk takes a second. It isn't a guess at speech, it is the
 * timing: words come half a second after they were said; on a slow connection that holds for the first 18 s, and from then on they come one at a time, slower
 * than anybody talks. After 14.3 s of silence Chrome closes the microphone; the session ends when the last word is written, which on a slow one takes
 * as long as it takes, and until then nothing he says is recorded. Once in 510 sessions it says it hears speech and never writes a word (mute); whether such
 * a one ever ends was not seen, so here it doesn't. stop() closes the microphone the same way; abort() ends at once and what was still to come is lost.
 */
import type { Wrote } from './talk.mts';

const LATE = 0.4, SILENCE = 14.3, LINE = 0.9, FINE = 18, EACH = 1.15, OPEN = 0.15;

/**
 * Play what is said to a listener of ours. @param o
 *   noise: from second to second something that sounds like speech to Chrome and has no word in it: breath, grunts, iron, music. stale: a session that wrote, then heard only noise for 8 s, writes no more (real Chrome: 6 of 21)
 * @returns events, in the shape run.mts writes them
 */
export function play({ Listener, said, slow = () => false, mute = () => false, noise = [], stale = () => false, end }: {Listener: new (o: object) => { start(): void }, said: {text: string, from: number, to: number}[], slow?: (session: number) => boolean, mute?: (session: number) => boolean, noise?: [number, number][], stale?: (session: number) => boolean, end: number}): Wrote[] {
  let now = 0, order = 0, sessions = 0;
  const due = [], events = [], at = (t, f) => { const e = { t: Math.max(t, now), n: (order += 1), f }; due.push(e); return e; }, off = (e) => { if (e) e.f = null; };
  const add = (k, d) => events.push({ t: Math.round(now * 1000) / 1000, k, ...d });
  const spoken: { w: string; t: number; fresh?: boolean; ends?: boolean }[] = said.flatMap((l) => l.text.split(' ').map((w, i, all) => ({ w, t: l.from + ((l.to - l.from) * (i + 1)) / all.length })));
  spoken.forEach((x, i) => { x.fresh = i === 0 || x.t - spoken[i - 1].t > LINE + 0.35; x.ends = (spoken[i + 1]?.t ?? Infinity) - x.t > LINE + 0.35; });
  const words = [...spoken, ...noise.flatMap(([a, b]) => Array.from({ length: Math.ceil((b - a) * 2) }, (_, i) => ({ w: '', t: a + i / 2 })))].sort((x, y) => x.t - y.t);
  class Recognition { declare onresult: (e?: object) => void;
    declare id: number; declare jobs: any[]; declare fire: any; declare close: any; declare closed: boolean; declare gone: boolean;
    declare quiet: any;
    start() {
      let dumb = mute(this.id = sessions += 1), wroteAt = Infinity, noisy = false;
      const id = this.id, crawls = slow(id), tired = stale(id), t0 = now + OPEN;
      this.jobs = [];
      const fire = (k, e = {}) => { add(k, { id, ...e }); this[`on${k}`]?.({ type: k, ...e }); };
      this.fire = fire;
      const later = (t, f) => this.jobs.push(at(t, f));
      later(now, () => fire('start'));
      later(t0, () => fire('audiostart'));
      const lines = [];
      const show = () => { const i = Math.max(0, lines.length - 1); const r = lines.map((l) => Object.assign([{ transcript: l.w.join(' '), confidence: l.done ? 0.95 : 0 }], { isFinal: l.done })); add('result', { id, i, got: [[lines[i].done ? 1 : 0, lines[i].done ? 0.95 : 0, lines[i].w.join(' ')]] }); this.onresult?.({ resultIndex: i, results: r }); };
      let last = 0, heard = t0, first = true;
      this.close = (t) => { // the microphone shuts; the end waits for what is still to be written
        this.closed = true;
        off(this.quiet);
        later(t, () => fire('audioend'));
        if (!dumb) later(Math.max(t, last) + 0.1, () => { this.gone = true; fire('end'); });
      };
      const hush = () => { off(this.quiet); this.quiet = at(heard + SILENCE, () => this.close(now)); this.jobs.push(this.quiet); };
      hush();
      const say = (i) => { // one word at a time: a session knows only the next
        const x = words[i];
        if (x) later(x.t, () => { if (!this.closed) { hear(x); say(i + 1); } });
      };
      const hear = (x) => {
        if (first) { fire('soundstart'); fire('speechstart'); first = false; }
        heard = x.t;
        hush();
        if (!x.w) noisy = true;
        else if (tired && noisy && x.t - wroteAt > 8) dumb = true;
        if (dumb || !x.w) return;
        [wroteAt, noisy] = [x.t, false];
        last = Math.max(x.t + LATE, crawls && x.t - t0 > FINE ? last + EACH : 0);
        later(last, () => { if (x.fresh || !lines.length || lines.at(-1).done) lines.push({ w: [], done: false }); lines.at(-1).w.push(x.w); show(); });
        if (x.ends) later((last += crawls ? 0.1 : LINE - LATE), () => { if (lines.length && !lines.at(-1).done) { lines.at(-1).done = true; show(); } });
      };
      say(words.findIndex((x) => x.t >= t0) >>> 0); // none left: nothing to say
    }
    stop() { if (!this.closed && !this.gone) this.close(now); }
    abort() { if (this.gone) return; this.gone = this.closed = true; this.jobs.forEach(off); at(now + 0.02, () => { this.fire('error', { error: 'aborted' }); this.fire('end'); }); }
  }
  const mic = new Listener({
    Recognition, tends: true, now: () => now * 1000, setTimer: (f, ms) => at(now + ms / 1000, f), clearTimer: off,
    onHeard: (text, conf, over, w) => add('heard', { text, conf, early: w.early, late: w.late }), onWords: (text) => add('words', { text }), onState: (state) => add('state', { state }),
  });
  mic.start();
  for (;;) {
    let k = -1;
    for (let i = 0; i < due.length; i += 1) if (due[i].f && (k < 0 || due[i].t < due[k].t || (due[i].t === due[k].t && due[i].n < due[k].n))) k = i;
    if (k < 0 || due[k].t > end) break;
    const [e] = due.splice(k, 1);
    now = e.t;
    e.f();
    if (due.length > 60) for (let i = due.length - 1; i >= 0; i -= 1) if (!due[i].f) due.splice(i, 1);
  }
  return events;
}

/** When each line is said, by a voice of ordinary speed. */
export function timed(lines: {text: string, gap: number, kind: string}[]) {
  const said = [];
  let t = 3;
  for (const l of lines) { const long = l.text ? l.text.split(' ').length / 2.9 : 0; if (l.text) said.push({ text: l.text, kind: l.kind, from: t, to: t + long }); t += long + l.gap; }
  return { said, end: t + 60 };
}
