/**
 * When was each word said? The listener on the laptop writes the words well but tells their times wrongly while it listens (ADR 0144), so a second, small reader
 * (NVIDIA's, the one of hear.html) hears the same sound, and the words that were written are laid along what it heard, each where it fits best.
 */
/** One moment of that reader. */
export const STEP = 0.04;

/** A word in the reader's own pieces, the longest first; what it can't spell is left out. @param {string} word @param {Map<string, number>} of */
export function spell(word, of) {
  const out = [], all = `▁${word.toLowerCase().replace(/’/g, "'").replace(/[^a-z']/g, '')}`;
  for (let i = 0; i < all.length;) {
    let n = all.length - i;
    while (n > 0 && !of.has(all.slice(i, i + n))) n -= 1;
    if (n) out.push(of.get(all.slice(i, i + n)));
    i += Math.max(1, n);
  }
  return all.length > 1 ? out : [];
}

/**
 * The likeliest way through: every piece in its order, blanks between. @param {Float32Array} lp moments x size @param {number} size the last one is the blank
 * @param {string[]} words @param {Map<string, number>} of @returns {([number, number]|null)[]} for each word its first moment and the one after its last
 */
export function lay(lp, size, words, of) {
  const ids = [], who = [];
  words.forEach((w, i) => { for (const k of spell(w, of)) { ids.push(k); who.push(i); } });
  const T = Math.floor(lp.length / size), N = ids.length * 2 + 1, out = words.map(() => null), blank = size - 1;
  if (!ids.length || T < ids.length) return out;
  const way = new Uint8Array(T * N), tok = (s) => (s % 2 ? ids[(s - 1) / 2] : blank);
  let now = new Float32Array(N).fill(-Infinity);
  now[0] = lp[blank]; now[1] = lp[tok(1)];
  for (let t = 1; t < T; t += 1) {
    const next = new Float32Array(N).fill(-Infinity);
    for (let s = Math.max(0, N - 2 * (T - t)); s < Math.min(N, 2 * t + 2); s += 1) {
      let best = now[s], by = 0;
      if (s > 0 && now[s - 1] > best) { best = now[s - 1]; by = 1; }
      if (s > 1 && s % 2 && tok(s) !== tok(s - 2) && now[s - 2] > best) { best = now[s - 2]; by = 2; }
      next[s] = best + lp[t * size + tok(s)];
      way[t * N + s] = by;
    }
    now = next;
  }
  for (let t = T - 1, s = now[N - 1] > now[N - 2] ? N - 1 : N - 2; t >= 0; t -= 1) {
    if (s % 2) { const i = who[(s - 1) / 2]; out[i] = [t, out[i]?.[1] ?? t + 1]; }
    s -= way[t * N + s];
  }
  return out;
}

/** The quietest spot to cut a long sound at, in its last third, on a moment of the reader's. @param {Float32Array} x @returns {number} */
export function cutAt(x) {
  const one = STEP * 16000;
  let at = x.length, low = Infinity;
  for (let a = Math.ceil(x.length * 0.66 / one) * one; a + 2 * one <= x.length; a += one) {
    let e = 0;
    for (let i = a - one; i < a + one; i += 1) e += x[i] * x[i];
    if (e < low) { low = e; at = a; }
  }
  return at;
}

/** So much sound goes to the reader at once, s: enough to understand, little enough to keep up. */
const AT_ONCE = 14;
/**
 * The times of the words of a talk, worked out while it goes on. @param {(x: Float32Array) => Promise<{lp: Float32Array, size: number}>} read
 */
export function timer(read) {
  let wait = [], n = 0, all = Promise.resolve();
  const parts = [];
  const send = (last) => {
    const x = new Float32Array(n);
    wait.reduce((at, q) => { x.set(q, at); return at + q.length; }, 0);
    const cut = last ? x.length : cutAt(x), rest = x.subarray(cut), mine = x.slice(0, cut);
    wait = rest.length ? [rest] : []; n = rest.length;
    if (!mine.length) return;
    const spot = parts.push(null) - 1;
    all = all.then(async () => { const { lp, size } = await read(mine), t = Math.round(mine.length / 16000 / STEP), part = new Float32Array(t * size).fill(-20); part.set(lp.subarray(0, t * size)); parts[spot] = { part, size }; });
  };
  return {
    give(x) { wait.push(x); n += x.length; if (n >= AT_ONCE * 16000) send(false); },
    /** @param {{text: string, from: number, sec: number}[]} lines @param {Map<string, number>} of @returns {Promise<{word: string, from: number, to: number, lost?: boolean}[]>} lost: it was written, but not found in the sound; its time is a guess */
    async words(lines, of) {
      send(true);
      await all;
      const size = parts[0]?.size ?? 1, lp = new Float32Array(parts.reduce((s, q) => s + q.part.length, 0));
      parts.reduce((at, { part }) => { lp.set(part, at); return at + part.length; }, 0);
      const out = lines.flatMap(({ text, from, sec }) => {
        const words = text.trim().split(/\s+/).filter(Boolean), a = Math.max(0, Math.floor((from - 0.2) / STEP)), b = Math.min(lp.length / size, Math.ceil((from + sec + 0.3) / STEP));
        const at = lay(lp.subarray(a * size, b * size), size, words, of);
        return words.map((word, i) => (at[i] ? { word, from: (a + at[i][0]) * STEP, to: (a + at[i][1]) * STEP } : { word, from: null, to: null, lost: true }));
      });
      out.forEach((w, i) => { if (w.lost) w.from = w.to = out[i - 1]?.to ?? 0; });
      return out;
    },
  };
}
