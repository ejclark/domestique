/**
 * A ride at a desk: a computer's microphone in the same room as its speakers, so Chrome hears the coach and the rider
 * as one stream (wired.mjs hears only the rider, as a headset does). The recogniser here does what Chrome's does on a
 * computer: words show as they come, a pause closes the line, and a line holds whoever spoke before that pause. Nobody here
 * knows what Chrome writes when two voices overlap, so there are two guesses: near, the rider drowns the coach out; even, every
 * word of both in the order said, which is worse than a real microphone.
 */
import { wired } from './wired.mjs';

/** Chrome closes a line after a pause of about this long. */
export const PAUSE_MS = 700;
/** A person's pace: 170 words a minute. */
const WORD_MS = 350;

/** @param {object} [o] as wired(); hears: 'near' or 'even' (above), or 'headset': the coach never reaches the microphone;
 * garbled: these of the coach's words, by place in its line, come back as something else */
export function desk({ hears = 'near', garbled = [], ...o } = {}) {
  const r = wired(o);
  const rider = []; // { at, w }
  const spans = []; // when the rider was talking
  let seg = null; // the line being heard: { words, last }
  let from = 0; // sound up to here has been heard
  /** Every word that sounded between two moments, the coach's from the speakers and the rider's. */
  const sound = (a, b) => {
    const coach = hears === 'headset' ? [] : r.spoken.flatMap((x) => {
      const words = x.text.split(' ');
      const each = (x.end - x.from) / words.length;
      return words.map((w, i) => ({ at: x.from + (i + 1) * each, w: garbled.includes(i) ? 'mumble' : w })).filter((k) => k.at <= x.to && !(hears === 'near' && spans.some((p) => k.at > p.from && k.at <= p.to)));
    });
    return [...coach, ...rider].filter((k) => k.at > a && k.at <= b).sort((p, q) => p.at - q.at);
  };
  const listen = () => {
    const now = r.now();
    const heard = sound(from, now);
    from = now;
    if (heard.length) {
      seg = { words: [...(seg?.words ?? []), ...heard.map((k) => k.w)], last: now };
      r.hears(seg.words.join(' '), false);
    } else if (seg && now - seg.last >= PAUSE_MS) {
      const { words } = seg;
      seg = null;
      r.hears(words.join(' '), true);
    }
  };
  const wait = async (ms) => { for (const end = r.now() + ms; r.now() < end;) { await r.wait(100); listen(); } };
  /** The rider says this, starting now. "..." is a pause of a second. @returns {Promise<{from: number, to: number}>} */
  const talks = async (text) => {
    const start = r.now();
    let at = start;
    for (const w of text.split(' ')) {
      at += w === '...' ? 1000 : WORD_MS;
      if (w !== '...') rider.push({ at, w });
    }
    spans.push({ from: start, to: at });
    await wait(at - start);
    return { from: start, to: at };
  };
  /** How long the coach was speaking inside a stretch, in milliseconds. */
  const over = ({ from: a, to: b }) => r.spoken.reduce((ms, x) => ms + Math.max(0, Math.min(b, x.to) - Math.max(a, x.from)), 0);
  return { ...r, wait, talks, over };
}
