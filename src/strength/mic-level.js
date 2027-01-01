/**
 * Is the microphone dead, or is the lifter quiet? A live one is never at nothing: a still room is a few steps above it. One that is muted, unplugged or taken
 * away gives nothing at all, and Chrome goes on saying that it listens. So a second of its raw sound tells the two apart. Nothing is kept of it but the peak.
 * Only on a computer, where a page may open a microphone beside the one Chrome listens with: on a phone that would take it from the listener, and may turn
 * their music into call sound (hear-page.js). And only where they have allowed it already: it never asks.
 */
/** Under this it is no sound but the number nothing, give or take a rounding (two steps of sixteen bits). Our own number. */
export const NOTHING = 2 / 32768;
const LOOKS = 10;
const LOOK_MS = 100;

/** @param {{nav?: Navigator, Context?: typeof AudioContext, wait?: (ms: number) => Promise<void>}} [o] @returns {Promise<'dead'|'alive'|'unknown'>} */
export async function micLevel({ nav = globalThis.navigator, Context = globalThis.AudioContext, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)) } = {}) {
  if (/Android|iPhone|iPad/i.test(nav?.userAgent ?? '') || !nav?.mediaDevices?.getUserMedia || !Context) return 'unknown';
  let stream = null, sound = null;
  try {
    if ((await nav.permissions.query({ name: 'microphone' })).state !== 'granted') return 'unknown';
    stream = await nav.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const [track] = stream.getAudioTracks();
    sound = new Context();
    const meter = sound.createAnalyser(), data = new Float32Array(meter.fftSize);
    sound.createMediaStreamSource(stream).connect(meter);
    await sound.resume();
    const from = sound.currentTime;
    for (let i = 0; i < LOOKS; i += 1) {
      await wait(LOOK_MS);
      meter.getFloatTimeDomainData(data);
      if (data.some((x) => Math.abs(x) > NOTHING)) return 'alive';
    }
    return sound.currentTime > from || track.muted || track.readyState === 'ended' ? 'dead' : 'unknown'; // a clock that stood still measured nothing
  } catch (err) {
    return ['NotFoundError', 'NotReadableError'].includes(err?.name) ? 'dead' : 'unknown';
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
    sound?.close?.().catch?.(() => {});
  }
}
