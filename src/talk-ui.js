/**
 * The Talk button and its Settings (ADR 0036). Tap Talk, speak, hear the answer. Everything here stays hidden
 * until the rider saves their own Claude API key, so without one the app is as it was. The key box works like the
 * intervals.icu one: typed here, kept only on this phone, never shown again. When the phone can't hear (a call
 * holds the microphone, no permission, no speech recognition), the ready-made questions still work by tap.
 *
 * Open mic (opt in, a trial): listens the whole ride with no button and no trigger word (talk-listen.js), and
 * talk.js judge() drops what isn't for the coach. The listening check shows those judgments for a minute with no
 * call to Claude, so the rider can try their headset and a class first.
 */
import { Talk } from './talk-session.js';
import { Listener } from './talk-listen.js';
import { judge, EchoGuard } from './talk.js';
import { askClaude, testClaude, loadClaude, saveClaude, forgetClaude, costUsd } from './talk-claude.js';

/** Stop waiting for words after this. */
export const LISTEN_MS = 10000;
/** An answer stays on screen this long. */
const SHOW_MS = 15000;
/** Open mic on this phone: 'on' or not set. */
export const OPEN_KEY = 'ride-coach:open-mic';
/** The coach's voice reaches the recogniser late, so the mic stays deaf this long after a line ends. */
export const TAIL_MS = 900;
export const CHECK_MS = 60000;

/**
 * Was the coach speaking just now? The phone's own "speaking" flag, or the director's estimate, plus a tail.
 * @param {{director: {until: number}, speaking: () => boolean, now?: () => number}} o @returns {() => boolean}
 */
export function coachVoice({ director, speaking, now = () => Date.now() }) {
  let last = -Infinity;
  return () => {
    const t = now();
    if (speaking() || t < director.until) last = t;
    else if (Number.isFinite(director.until)) last = Math.max(last, director.until);
    return t - last < TAIL_MS;
  };
}

/** What the open mic's trouble means, in words. */
const MIC = {
  blocked: 'The microphone is blocked for this page. Allow it in Chrome, then try again.',
  'no-mic': "Chrome can't get the microphone. A call or another app may be using it.",
  offline: 'No signal to turn speech into words. It keeps trying.',
  unsupported: "This browser can't turn speech into words.",
};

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
  const talk = new Talk({ director, facts, getKey: () => loadClaude(storage), ask: askClaude, show, note, busy: () => speaking() });

  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null;
  const speaking = () => Boolean(globalThis.speechSynthesis?.speaking);
  const coachTalking = coachVoice({ director, speaking });
  const isOpen = () => storage.getItem(OPEN_KEY) === 'on' && Boolean(loadClaude(storage));
  let hushed = false; // "quiet" closes the open mic until Talk is tapped
  const mic = new Listener({
    Recognition, coachTalking,
    onHeard: async (text, confidence, over) => {
      const r = await talk.heard(text, confidence, over);
      if (r?.intent !== 'quiet') return;
      hushed = true;
      mic.stop();
      label(false);
    },
    onState: (s) => {
      if (s === 'listening') return label(false);
      if (s === 'off') return;
      note('talk-mic', { state: s });
      if (s !== 'offline') show(MIC[s], 'error');
    },
  });
  const openMic = () => { if (talk.live && isOpen() && !hushed) mic.start(); };

  const label = (listening) => {
    btn.textContent = listening ? 'Listening…' : mic.on ? 'Just talk' : 'Talk';
    btn.setAttribute('aria-pressed', String(listening));
  };
  btn.addEventListener('click', async () => {
    onTap();
    if (ear) return ear.stop();
    show('', 'answer');
    mic.stop(); // one listener at a time
    hushed = false;
    ear = listenOnce({ Recognition, onWords: (t) => show(t, 'thinking') });
    label(true);
    const r = await ear.done;
    ear = null;
    label(false);
    if (!talk.live) return;
    note('talk-heard', { ok: Boolean(r.text), error: r.error ?? null }); // never the words
    openMic();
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
    if ($('talk-open-row')) $('talk-open-row').hidden = !kept;
    if ($('talk-open')) $('talk-open').checked = storage.getItem(OPEN_KEY) === 'on';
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
  $('talk-open')?.addEventListener('change', (e) => (e.target.checked ? storage.setItem(OPEN_KEY, 'on') : storage.removeItem(OPEN_KEY)));
  const check = setupCheck({ Recognition, coachTalking, onTap });
  render();

  return {
    /** The open mic is on for this ride: the page then keeps quiet about sensors that aren't there. */
    listening: () => mic.on,
    start() {
      check.stop();
      talk.start();
      hushed = false;
      openMic();
      label(false);
    },
    /** The ride is over: stop listening, and say what the talking cost. */
    stop() {
      ear?.stop();
      if (mic.starts) note('talk-mic-restarts', { starts: mic.starts });
      mic.stop();
      mic.starts = 0;
      talk.stop();
      show('', 'answer');
      if (talk.spend.calls) render(`Last ride: ${talk.spend.calls} question${talk.spend.calls === 1 ? '' : 's'} to Claude, ${costSaid(talk.spend.usd)}.`);
    },
  };
}

/**
 * The listening check: a minute of open mic with every line shown and what the coach would do with it. No ride, no
 * key and no call to Claude needed; nothing heard is kept.
 * @param {{Recognition: Function|null, coachTalking: () => boolean, onTap: () => void}} o
 */
function setupCheck({ Recognition, coachTalking, onTap }) {
  const el = { btn: $('talk-check'), state: $('talk-check-state'), list: $('talk-check-list') };
  if (Object.values(el).some((e) => !e)) return { stop() {} };
  const echo = new EchoGuard();
  let timer = null;
  let ears = null;
  let n = { heard: 0, passed: 0 };
  const say = (t) => {
    el.state.hidden = false;
    el.state.textContent = t;
  };
  const stop = () => {
    if (!ears) return;
    clearTimeout(timer);
    const starts = ears.starts;
    ears.stop();
    ears = null;
    el.btn.textContent = 'Listening check';
    say(`Done. Heard ${n.heard} line${n.heard === 1 ? '' : 's'}, would have replied to ${n.passed}. Chrome started listening ${starts} time${starts === 1 ? '' : 's'}.`);
  };
  el.btn.addEventListener('click', () => {
    if (ears) return stop();
    onTap();
    n = { heard: 0, passed: 0 };
    el.list.replaceChildren();
    ears = new Listener({
      Recognition, coachTalking,
      onHeard: (text, confidence, overCoach) => {
        const j = judge(text, confidence, { overCoach, echo: echo.isEcho(text) });
        n.heard += 1;
        n.passed += j.act === 'ignore' ? 0 : 1;
        const li = document.createElement('li');
        li.dataset.act = j.act;
        const b = document.createElement('b');
        b.textContent = `“${text}”`;
        li.append(b, j.why);
        el.list.hidden = false;
        el.list.prepend(li);
        while (el.list.children.length > 12) el.list.lastChild.remove();
      },
      onState: (s) => {
        if (s === 'listening') say('Listening for a minute. Ask something, breathe hard, let the class talk.');
        else if (s !== 'off') say(MIC[s]);
      },
    });
    el.btn.textContent = 'Stop the check';
    timer = setTimeout(stop, CHECK_MS);
    ears.start();
  });
  return { stop };
}
