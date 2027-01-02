/**
 * A recogniser that runs inside the page, dressed as the browser's own (start, stop, result, end), so src/talk-listen.ts uses it not knowing. It works on this
 * device: no line to anybody that can be slow or go stale. Two trials load it, two-mics.html (ADR 0140) and how-said.html (0144), and tools/mic.
 * The engine runs in a worker (two-mics-worker.ts), and only on a page that is cross-origin isolated.
 */

/** So many pieces of sound wait for a page that is busy with something else (about five seconds); what comes on top is thrown away without a word. */
const WAITING = 500;
/** A tenth of a second at 16 kHz. */
const PIECE = 1600;
/**
 * The track's own sound, piece by piece, straight from the microphone. Not through an AudioContext: that one runs on the clock of the loudspeaker, and on a
 * machine whose loudspeaker takes its time each word came a second and a half late (Dec 31). */
async function flow(track: MediaStreamTrack, give: (x: Float32Array) => void) {
  const from = new MediaStreamTrackProcessor({ track, maxBufferSize: WAITING }).readable.getReader();
  let out = new Float32Array(PIECE), n = 0, left = 0, sum = 0, k = 0;
  for (let r; !(r = await from.read()).done;) {
    const a = r.value, x = new Float32Array(a.numberOfFrames), step = a.sampleRate / 16000;
    a.copyTo(x, { planeIndex: 0, format: 'f32-planar' });
    a.close();
    for (const v of x) {
      sum += v; k += 1; left += 1;
      if (left < step) continue;
      out[n] = sum / k; n += 1; left -= step; sum = 0; k = 0;
      if (n === PIECE) { give(out); out = new Float32Array(PIECE); n = 0; }
    }
  }
}

/** Tuned on made-up workouts (research/in-page-listening): lines cut sooner than its makers do, 0.3 s of quiet ends one. */
export const TUNED = { size: 'small', tune: { vad_window_duration: '0.2', transcription_interval: '0.1', vad_threshold: '0.3' }, every: 0.1, cut: 3 };

/**
 * @param o
 *   heard: a copy of the sound, piece by piece, for a page that measures it (how-said.html); engine: the address of the engine's own index.ts; terms: words to expect; sound: a microphone that is open already; tell: what it is doing (loading, ready, pass, cut, fail: also later, when the engine or the microphone dies)
 * @returns load may be called ahead; the first start does it otherwise
 */
export function pageEar({ worker, engine, size = 'small', terms, tune = {}, every = 0.3, cut = 0, sound = async () => (await navigator.mediaDevices.getUserMedia({ audio: true })).getAudioTracks()[0], tell = () => {}, heard = null }: {worker: () => Worker, engine: string, size?: string, terms?: string[], tune?: Record<string, string>, every?: number, cut?: number, sound?: () => Promise<MediaStreamTrack>, heard?: (x: Float32Array) => void, tell?: (kind: string, data?: Loose) => void}): {Recognition: new () => EventTarget & { start(given?: MediaStreamTrack): Promise<void> }, load: () => Promise<void>, end: () => Promise<void>, close: () => void} {
  let w = null, loaded = null, opened = null, track = null, on = null, shut = false, ended = null;
  const load = () => (loaded ??= new Promise<void>((ok, no) => {
    const at = performance.now(), fail = (why) => { tell('fail', { why }); no(new Error(why)); };
    w = worker();
    w.onerror = (x) => fail(x.message ?? 'its worker never started');
    w.onmessage = ({ data: d }) => {
      if (d.k === 'ready') { tell('ready', { took: Math.round(performance.now() - at) / 1000, bytes: d.bytes }); ok(); }
      else if (d.k === 'fail') fail(d.why);
      else if (d.k === 'line') { tell('line', d); on?.(d); }
      else if (d.k === 'ended') ended?.();
      else tell(d.k, d);
    };
    w.postMessage({ k: 'load', engine, size, terms, tune, every, cut });
  }));
  /** The microphone, once: each session after the first goes on with the same sound. */
  const open = (given) => (opened ??= (async () => {
    track = given ?? await sound();
    if (shut) return void track.stop(); // closed while the browser was still asking
    const gone = () => { if (!shut) tell('fail', { why: 'the microphone went away' }); };
    flow(track, (x) => { if (ended) return; heard?.(x.slice()); w?.postMessage({ k: 'sound', x }, [x.buffer]); }).then(gone, gone);
  })());

  class Recognition extends EventTarget {
    declare lines: any[]; declare live: boolean; declare open: boolean; declare dropped: boolean;
    constructor() { super(); this.lines = []; this.live = false; }

    /** As the browser's own: listeners and on-handlers both hear it. */
    say(type, more = {}) {
      const e = Object.assign(new Event(type), more);
      this.dispatchEvent(e);
      this[`on${type}`]?.(e);
    }

    async start(given) {
      try { await load(); await open(given); } catch { this.say('error', { error: 'audio-capture' }); this.say('end'); return; }
      if (this.dropped) return;
      this.live = true;
      on = (d) => this.take(d);
      this.say('start');
      this.say('audiostart');
    }

    /** Words of one line, growing or whole. */
    take({ text, done }) {
      const words = text.trim();
      if (!this.live || (!words && !this.open)) return;
      if (!this.open) { this.say('speechstart'); this.lines.push(null); this.open = true; }
      const last = this.lines.length - 1;
      if (words) this.lines[last] = Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: done });
      if (done) this.open = false;
      if (this.lines[last]) this.say('result', { resultIndex: last, results: this.lines });
      else if (done) this.lines.pop();
    }

    stop() { this.shut(); }
    abort() { this.dropped = true; this.shut(); }
    shut() {
      if (!this.live) return;
      this.live = false;
      setTimeout(() => { this.say('audioend'); this.say('end'); }, 0);
    }
  }
  /** No more sound; answers once the last words are written. */
  const end = () => new Promise<void>((ok) => { ended = ok; w?.postMessage({ k: 'end' }); });
  return { Recognition, load, end, close: () => { shut = true; track?.stop(); w?.terminate(); w = on = null; } };
}
