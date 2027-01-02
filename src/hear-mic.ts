/**
 * The microphone and the ear of the phone test (hear-page.ts, ADR 0158): which one to open and how to let go of it, its sound on the way to hear-worker.ts, and the alarm when the phone takes it away.
 */
import { LOOK, RATE } from './hear.ts';
import { AT } from './reader-files.ts';

/** A line from hear-worker.ts: what it is taken for, what was written, how long after the last loud moment, how long the reading took, ms. */
export type Line = { k: string, text: string, order: boolean, wrote: string, after: number, took: number, sec: number, why?: string };
/** Once a second: the loudest look in it, and how late the latest one came. */
type Level = { k: 'level', peak: number, late: number };
/** The ear: each line it makes out goes to whoever listens now. late: how far it fell behind at most, ms; quiet: seconds in a row without any sound at all; heard: when it last gave a sign. */
export const ear: {w: Worker|null, line: (d: Line) => void, fail: (e: Error) => void, late: number, quiet: number, heard: number} = { w: null, line: () => {}, fail: () => {}, late: 0, quiet: 0, heard: 0 };
function level({ peak, late }: Level) {
  Object.assign(ear, { heard: performance.now(), late: Math.max(ear.late, late), quiet: peak < SILENT ? ear.quiet + 1 : 0 });
  if (ear.quiet >= 3) ear.fail(new Error('the microphone gave only silence; another app may have it'));
}
/** Nothing at all, as from a microphone that another app holds: a quiet room is a hundred times louder. */
const SILENT = 1e-5;
/** No sign from the microphone for this long and it has been taken away, ms. */
const GONE_MS = 7000;
/** The worker with the files in it. They are handed over and not copied: twice 62 MB could be what closes the page. */
export const open = (files: Record<string, ArrayBuffer>) => new Promise<void>((ok, no) => {
  ear.w = new Worker(new URL('../hear-worker.js', AT), { type: 'module' });
  ear.fail = no;
  ear.w.onerror = (e) => ear.fail(new Error(e.message || 'the ear never started'));
  ear.w.onmessage = ({ data: d }: MessageEvent) => { if (d.k === 'ready') ok(); else if (d.k === 'fail') ear.fail(new Error(d.why)); else if (d.k === 'level') level(d); else ear.line(d); };
  ear.w.postMessage({ k: 'load', files }, Object.values(files));
});
export const shut = () => { ear.w?.terminate(); Object.assign(ear, { w: null, line: () => {}, fail: () => {} }); };

/** From the microphone's own thread straight to the ear's: the page, busy with the lifter, isn't asked. */
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.x = new Float32Array(${LOOK}); this.n = 0; this.port.onmessage = ({ data }) => { this.to = data; }; }
  process([[x]]) { if (x && this.to) for (const v of x) { this.x[this.n++] = v; if (this.n === ${LOOK}) { this.to.postMessage(this.x, [this.x.buffer]); this.x = new Float32Array(${LOOK}); this.n = 0; } } return true; } });`;
/** The microphone, open, its sound on the way to the ear. If the phone takes it away, the test stops and says so. */
async function mic(audio: MediaTrackConstraints) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, ...audio } }), [track] = stream.getAudioTracks();
  let sound: AudioContext|null = null, watch: ReturnType<typeof setInterval>|undefined;
  const close = async () => { clearInterval(watch); stream.getTracks().forEach((t) => t.stop()); await sound?.close().catch(() => {}); };
  try {
    sound = new AudioContext({ sampleRate: RATE });
    await sound.resume();
    await sound.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })));
    const tap = new AudioWorkletNode(sound, 'tap', { numberOfOutputs: 0 }), way = new MessageChannel();
    tap.port.postMessage(way.port1, [way.port1]);
    ear.w.postMessage({ k: 'sound', port: way.port2 }, [way.port2]);
    sound.createMediaStreamSource(stream).connect(tap);
  } catch (err) { await close(); throw err; }
  const gone = () => ear.fail(new Error('the phone took the microphone away; another app may have it'));
  Object.assign(ear, { late: 0, quiet: 0, heard: performance.now() });
  track?.addEventListener('ended', gone); // not when we stop it ourselves
  watch = setInterval(() => { if (performance.now() - ear.heard > GONE_MS) gone(); }, 1000);
  return { name: track?.label ?? '', close };
}
/** The likeliest way that opens. A no to the microphone is a no to all of them. */
export async function listenBy(found: Way[]) {
  for (const way of found) {
    try { return { ...(await mic(way.audio)), way }; } catch (err) { if (err?.name === 'NotAllowedError' || way === found.at(-1)) throw err; }
  }
  throw new Error('no microphone');
}

/** As it is, or with what the phone itself plays taken out. */
const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, CLEAN = { ...RAW, echoCancellation: true }, CALL = { echoCancellation: true };
const inputs = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default');
/** Opened as a call and closed at once: only then does Chrome tell Android to let go of the microphone it picked, and with it of the headset's call sound (media/audio/android in Chromium). */
export const letGo = async (id?) => (await navigator.mediaDevices.getUserMedia({ audio: { ...CALL, ...(id && { deviceId: { exact: id } }) } })).getTracks().forEach((t) => t.stop());

/**
 * The ways to listen, likeliest first: the phone's own microphone by its two names, with nothing done to the sound, and the headset's last. The default one is never opened if it can be helped:
 * with a headset on, Chrome takes the headset's, and that is call sound.
 */
type Way = { name: string, how: string, id: string|null, audio: MediaTrackConstraints };
export async function ways(): Promise<{found: Way[], headset: boolean}> {
  let list = await inputs();
  if (!list.some((d) => d.label)) { await letGo(); list = await inputs(); } // names show only after a yes
  const of = (d, name, how, audio) => d && { name, how, id: d.deviceId, audio: { ...audio, deviceId: { exact: d.deviceId } } };
  const speaker = list.find((d) => /speakerphone|built-?in|internal/i.test(d.label)), ear = list.find((d) => /earpiece/i.test(d.label)), headset = list.find((d) => /bluetooth|headset|headphone/i.test(d.label) && d !== ear);
  const own = headset ? RAW : CLEAN; // without a headset the coach comes out of the phone, and as it is the ear hears only him: 0 of 4 lines (ADR 0158)
  const found = [of(speaker, 'own', 'speaker', own), of(ear, 'own', 'earpiece', own), of(headset, 'headset', 'headset', CALL)].filter(Boolean);
  if (speaker) await letGo(speaker.deviceId); // another page, or an earlier run, may have left the headset in call sound
  return { headset: Boolean(headset), found: found.length ? found : [{ name: 'own', how: 'default', id: null, audio: own }] };
}
