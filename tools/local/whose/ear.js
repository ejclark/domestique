/**
 * The laptop's ear for one voice (ADR 0119): one microphone, whose sound goes to Chrome's speech recognition for the words and to
 * NVIDIA's voice model here for whose they are. Chrome on a phone gives a page the words alone, so this is the laptop's.
 * Kept: the 192 numbers of the sample, in this browser. Never kept, and never sent by this: any sound. (Chrome turns speech into words at Google, as before.)
 */
import { Lately, RATE, alike, features, voiced } from './hear.js';

const KEY = 'domestique:my-voice';
/** Voice a line needs before it can be told, in seconds. Less than this and it is taken as before the trial. */
export const ENOUGH = 0.4;
/**
 * From this likeness on a line is theirs, by how many seconds of voice it has. Chosen on 20 people so that at most 2 in 100 lines of a stranger get in;
 * on 50 others it then lost 3 in 100 one-word commands in a quiet room, and none of the longer remarks (research/whose-voice/README.md).
 */
export const CUTS = [[0.9, 0.26], [2, 0.28], [Infinity, 0.31]];
/** Words come this long after the first sound of them. */
const LATE_MS = 1500;
const TAIL_MS = 400;

/** @param {number} score @param {number} sec seconds of voice @returns {'theirs'|'other'|'short'} */
export const verdict = (score, sec) => (sec < ENOUGH ? 'short' : score >= CUTS.find(([to]) => sec < to)[1] ? 'theirs' : 'other');

/** The saved sample, or null. @param {Storage} storage */
export function saved(storage) {
  try { const v = JSON.parse(storage.getItem(KEY)); return Array.isArray(v?.voice) && v.voice.length === 192 ? v : null; } catch { return null; }
}
export const forget = (storage) => storage.removeItem(KEY);

/** Sound from a microphone at 16 kHz, a tenth of a second at a time. */
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.got = []; this.n = 0; }
  process([[x]]) { if (x) { this.got.push(x.slice()); this.n += x.length; if (this.n >= 1600) { const all = new Float32Array(this.n); let i = 0; for (const g of this.got) { all.set(g, i); i += g.length; } this.port.postMessage(all, [all.buffer]); this.got = []; this.n = 0; } } return true; }
});`;

export class Ear {
  /** @param {{storage: Storage, model: (data: Float32Array, frames: number) => Promise<ArrayLike<number>>, now?: () => number}} o */
  constructor({ storage, model, now = () => Date.now() }) {
    Object.assign(this, { storage, model, now });
    this.lately = new Lately(30);
    this.mine = saved(storage)?.voice ?? null;
    this.upTo = -Infinity; // the last line ended here: its sound is no part of the next
    this.told = { theirs: 0, other: 0, short: 0 };
  }

  /** Open the microphone once, for the words and the sound. */
  async open() {
    if (this.track?.readyState === 'live') return;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    [this.track] = this.stream.getAudioTracks();
    this.sound = new AudioContext({ sampleRate: RATE });
    const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
    await this.sound.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const tap = new AudioWorkletNode(this.sound, 'tap', { numberOfOutputs: 0 });
    tap.port.onmessage = ({ data }) => { this.lately.add(data, this.now()); this.onSound?.(data); };
    this.sound.createMediaStreamSource(this.stream).connect(tap);
  }

  close() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.sound?.close();
    this.stream = this.sound = this.track = null;
  }

  /** Chrome's recogniser, listening to that same microphone. @param {Function} Recognition */
  words(Recognition) {
    const ear = this;
    return class extends Recognition {
      start() { return ear.track?.readyState === 'live' ? super.start(ear.track) : super.start(); }
    };
  }

  /** @param {Float32Array} sound @returns {Promise<ArrayLike<number>>} */
  print(sound) {
    const { data, frames } = features(sound);
    return this.model(data, frames);
  }

  /** Was that line theirs? @param {{from: number, to: number}} line when its words came, ms @param {boolean} [ends] nothing more of it comes */
  async whose({ from, to }, ends = true) {
    const sound = voiced(this.lately.between(Math.max(from - LATE_MS, this.upTo), to + TAIL_MS)), sec = sound.length / RATE;
    if (ends) this.upTo = to;
    if (!this.mine) return { is: 'short', sec, score: null };
    const score = sec < ENOUGH ? null : alike(this.mine, await this.print(sound)), is = verdict(score, sec);
    if (ends) this.told[is] += 1;
    return { is, sec, score };
  }

  /** Their sample: a few lines read out loud. @param {number} need seconds of voice @param {(share: number) => void} onShare @param {AbortSignal} [signal] @returns {Promise<boolean>} */
  async learn(need, onShare, signal) {
    await this.open();
    const got = [];
    let n = 0;
    await new Promise((ok) => {
      signal?.addEventListener('abort', ok, { once: true });
      this.onSound = (x) => {
        const loud = 10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length + 1e-10);
        if (loud < -50) return; // a breath between two lines
        got.push(x);
        n += x.length;
        onShare(Math.min(1, n / RATE / need));
        if (n >= need * RATE) ok();
      };
    });
    this.onSound = null;
    if (signal?.aborted) return false;
    const all = new Float32Array(n);
    got.reduce((i, x) => { all.set(x, i); return i + x.length; }, 0);
    this.mine = Array.from(await this.print(all), (x) => Math.round(x * 1e5) / 1e5);
    this.storage.setItem(KEY, JSON.stringify({ voice: this.mine, at: new Date(this.now()).toISOString().slice(0, 10) }));
    return true;
  }
}
