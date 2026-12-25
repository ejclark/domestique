/**
 * One spoken line off the bike, where the coach isn't listening: the feedback list after a ride (send-ui.js). On a ride the
 * microphone stays open and belongs to the coach (talk-listen.js).
 */

/** What to say when listening didn't work. @param {string} [error] the recogniser's error code */
export function deafLine(error) {
  if (error === 'not-allowed' || error === 'service-not-allowed') return 'The microphone is blocked for this page. Type it instead.';
  if (error === 'network') return 'No signal to turn speech into words. Type it instead.';
  return "I didn't hear you. If you're on a call, it may hold the microphone. Type it instead.";
}

/**
 * Listen for one spoken line. Resolves once, with the words or why there are none. Interim words are kept, because
 * Android can end a session without marking the last line final.
 * @param {{Recognition: Function|null, onWords?: (t: string) => void, ms?: number}} o
 * @returns {{done: Promise<{text?: string, error?: string}>, stop: () => void}}
 */
export function listenOnce({ Recognition, onWords = () => {}, ms = 45000 }) {
  if (!Recognition) return { done: Promise.resolve({ error: 'unsupported' }), stop() {} };
  const rec = new Recognition();
  let words = '';
  let error = null;
  let timer = null;
  const done = new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      resolve(words ? { text: words } : { error: error ?? 'no-speech' });
    };
    rec.lang = 'en-US';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      // the last result is the whole line on Android; desktop splits it, so join what isn't a repeat
      const parts = Array.from(e.results, (r) => r[0]?.transcript?.trim() ?? '').filter(Boolean);
      words = parts.reduce((all, p) => (p.toLowerCase().startsWith(all.toLowerCase()) ? p : `${all} ${p}`), '').trim();
      onWords(words);
    };
    rec.onerror = (e) => { error = e?.error ?? 'error'; };
    rec.onend = finish;
    timer = setTimeout(() => { rec.stop(); setTimeout(finish, 1500); }, ms); // some phones never send the end event
    try {
      rec.start();
    } catch {
      error = 'error';
      finish();
    }
  });
  return { done, stop: () => rec.stop() };
}
