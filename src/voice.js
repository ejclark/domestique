/**
 * Speech output through the phone's text-to-speech, which plays through
 * whatever headphones are paired (bone conduction on the bike).
 * Chrome lets a page speak only after one tap on it, so the Start button
 * unlocks speech for the rest of the ride. Chimes are short sine tones
 * through Web Audio, unlocked by the same tap.
 */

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
  warn: [[523, 0, 0.12], [392, 0.15, 0.2]], // falling: ease off
  heads: [[740, 0, 0.08], [740, 0.14, 0.08]], // something's coming
};

/** Play a chime. @param {keyof TONES} kind */
export function chime(kind) {
  if (!audio || !TONES[kind]) return;
  const t0 = audio.currentTime + 0.01;
  for (const [f, at, dur] of TONES[kind]) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(0.3, t0 + at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    o.connect(g).connect(audio.destination);
    o.start(t0 + at);
    o.stop(t0 + at + dur + 0.03);
  }
}

/**
 * Speak text, reporting when speech really starts and ends so the log can
 * show whether cues still play with the screen off.
 * @param {string} text
 * @param {(type: string, detail?: object) => void} report
 */
export function speak(text, report) {
  if (!('speechSynthesis' in globalThis)) {
    report('speech-unsupported');
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.05;
  u.onstart = () => report('speech-start', { text });
  u.onend = () => report('speech-end');
  u.onerror = (e) => report('speech-error', { error: e.error });
  speechSynthesis.cancel(); // a newer cue replaces one still queued
  speechSynthesis.speak(u);
  report('speech-queued', { text });
}
