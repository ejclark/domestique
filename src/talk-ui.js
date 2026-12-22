/**
 * The Talk button and its Settings (ADR 0036). Tap Talk, speak, hear the answer. Everything here stays hidden
 * until the rider saves their own Claude API key, so without one the app is as it was. The key box works like the
 * intervals.icu one: typed here, kept only on this phone, never shown again. When the phone can't hear (a call
 * holds the microphone, no permission, no speech recognition), the ready-made questions still work by tap.
 */
import { Talk } from './talk-session.js';
import { askClaude, testClaude, loadClaude, saveClaude, forgetClaude, costUsd } from './talk-claude.js';

/** Stop waiting for words after this. */
export const LISTEN_MS = 10000;
/** An answer stays on screen this long. */
const SHOW_MS = 15000;

/** What to say when listening didn't work. @param {string} [error] the recogniser's error code */
export function deafLine(error) {
  if (error === 'not-allowed' || error === 'service-not-allowed') return 'The microphone is blocked for this page. Tap a question instead.';
  if (error === 'unsupported') return "This browser can't turn speech into words. Tap a question instead.";
  if (error === 'network') return "No signal to turn speech into words. Tap a question instead.";
  return "I didn't hear you. If you're on a call, it may hold the microphone. Tap a question instead.";
}

/**
 * Listen for one spoken line. Resolves once, with the words or why there are none. Interim words are kept, because
 * Android can end a session without marking the last line final.
 * @param {{Recognition: Function|null, onWords?: (t: string) => void, ms?: number}} o
 * @returns {{done: Promise<{text?: string, error?: string}>, stop: () => void}}
 */
export function listenOnce({ Recognition, onWords = () => {}, ms = LISTEN_MS }) {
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

const $ = (id) => document.getElementById(id);

/** Money in words: under a cent reads as that, not as $0.00. @param {number} usd */
export const costSaid = (usd) => (usd < 0.01 ? 'under 1 cent' : `about ${Math.round(usd * 100)} cents`);

/**
 * @param {{storage: Storage, director: object, facts: () => object|null, note: Function, onTap?: () => void}} o
 *   onTap: unlock sound, from inside the tap
 */
export function setupTalk({ storage, director, facts, note, onTap = () => {} }) {
  const bar = $('talk-bar');
  const btn = $('talk-go');
  const out = $('talk-said');
  const el = { key: $('talk-key'), save: $('talk-save'), test: $('talk-test'), forget: $('talk-forget'), state: $('talk-state') };
  if (!bar || !btn || !out || Object.values(el).some((e) => !e)) return { start() {}, stop() {} };
  let hide = null;
  let ear = null;

  const show = (text, state) => {
    clearTimeout(hide);
    out.textContent = text;
    out.dataset.state = state;
    out.hidden = !text;
    if (state !== 'thinking') hide = setTimeout(() => { out.hidden = true; }, SHOW_MS);
  };
  const talk = new Talk({ director, facts, getKey: () => loadClaude(storage), ask: askClaude, show, note, busy: () => Boolean(globalThis.speechSynthesis?.speaking) });

  const label = (listening) => {
    btn.textContent = listening ? 'Listening…' : 'Talk';
    btn.setAttribute('aria-pressed', String(listening));
  };
  btn.addEventListener('click', async () => {
    onTap();
    if (ear) return ear.stop();
    show('', 'answer');
    ear = listenOnce({ Recognition: globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null, onWords: (t) => show(t, 'thinking') });
    label(true);
    const r = await ear.done;
    ear = null;
    label(false);
    if (!talk.live) return;
    note('talk-heard', { ok: Boolean(r.text), error: r.error ?? null }); // never the words
    if (r.error) return show(deafLine(r.error), 'error');
    talk.said(r.text);
  });
  for (const b of bar.querySelectorAll('[data-ask]')) {
    b.addEventListener('click', () => {
      onTap();
      talk.said(b.dataset.ask);
    });
  }

  const render = (said) => {
    const kept = loadClaude(storage);
    bar.hidden = !kept;
    el.key.value = '';
    el.key.placeholder = kept ? 'paste a new key to replace it' : 'paste your key';
    el.test.hidden = el.forget.hidden = !kept;
    el.state.textContent = said ?? (kept ? `Key saved on this phone, ending ${kept.slice(-4)}.` : 'No key saved, so Talk is off.');
  };
  const test = async () => {
    el.test.disabled = true;
    el.state.textContent = 'Asking Claude…';
    const r = await testClaude(loadClaude(storage));
    el.test.disabled = false;
    el.state.dataset.ok = String(r.ok);
    render(r.ok ? `${r.text} That test cost ${costSaid(costUsd(r.usage))}.` : r.text);
  };
  el.save.addEventListener('click', () => {
    if (!el.key.value.trim()) return render('Paste your key first.');
    saveClaude(storage, el.key.value);
    render();
    test();
  });
  el.test.addEventListener('click', test);
  el.forget.addEventListener('click', () => {
    forgetClaude(storage);
    render('Key removed from this phone. Talk is off.');
  });
  render();

  return {
    start: () => talk.start(),
    /** The ride is over: stop listening, and say what the talking cost. */
    stop() {
      ear?.stop();
      talk.stop();
      show('', 'answer');
      if (talk.spend.calls) render(`Last ride: ${talk.spend.calls} question${talk.spend.calls === 1 ? '' : 's'} to Claude, ${costSaid(talk.spend.usd)}.`);
    },
  };
}
