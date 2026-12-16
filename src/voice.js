/**
 * Speech output through the phone's text-to-speech, which plays through
 * whatever headphones are paired (bone conduction on the bike).
 * Chrome lets a page speak only after one tap on it, so the Start button
 * unlocks speech for the rest of the ride.
 */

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
