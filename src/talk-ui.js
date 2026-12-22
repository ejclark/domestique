/**
 * The Talk button and its Settings (ADR 0036). Tap Talk, speak, hear the answer. Everything here stays hidden
 * until the rider saves their own Claude API key, except where the mic stands: that always shows, on the ride and in
 * Preflight, with what is missing. The key box works like the
 * intervals.icu one: typed here, kept only on this phone, never shown again. When the phone can't hear (a call
 * holds the microphone, no permission, no speech recognition), the ready-made questions still work by tap.
 *
 * Open mic: with a key saved, the microphone comes on by itself when a real ride starts (Eric, Dec 21: "just have the
 * mic hot out of the gate"), and the ride screen says so beside a one-tap off switch for that ride. Only the tick in
 * Settings keeps it off, and a ride with its mic off says so aloud (mic-watch.js RideMic). No button
 * and no trigger word (talk-listen.js); talk.js judge() drops what isn't for the coach. A practice ride starts with
 * it off, because that is where the app is shown to other people. The listening check shows those judgments for a minute with no
 * call to Claude, so the rider can try their headset and a class first.
 */
import { Talk } from './talk-session.js';
import { Listener } from './talk-listen.js';
import { judge, answer, EchoGuard } from './talk.js';
import { opensNote } from './talk-notes.js';
import { cannedFor, askShown } from './talk-canned.js';
import { TalkLog } from './talk-log.js';
import { mountReport } from './talk-report-ui.js';
import { mountVoiceCheck } from './voice-check.js';
import { RideMic, OFF_SAID, PRACTICE_SAID } from './mic-watch.js';
import { VoiceSettings } from './voice-settings.js';
import { Checks } from './checks.js';
import { Hush, TAP_BACK, BACK } from './hush.js';
import { buzz } from './haptics.js';
import { KEPT } from './note-filing.js';
import { askClaude, testClaude, tryClaude, loadClaude, forgetClaude, costUsd, costSaid } from './talk-claude.js';

/** Stop waiting for words after this. */
export const LISTEN_MS = 10000;
/** An answer stays on screen this long, and a question with answers to tap a little longer. */
const SHOW_MS = 15000;
const ASKED_MS = 22000;
const BRIEF_MS = 4000;
/** Longer than this, a line is set smaller, so three lines still fit the strip. */
const LONG = 95;
const DOUBLE_MS = 350;
/** Said and tapped at once: the later of the two lands on a strip the first has already changed, so for this long it changes nothing. */
const CROSS_MS = 1500;
/** "Stop pedaling, call 911" plays to its end whatever is tapped meanwhile. */
const HELP_MS = 12000;
/** While the rider talks the mic's icon moves this often: "could you hear me?" answered without a word. */
const RIPPLE_MS = 800;
/** Open mic on this phone: 'off' once the rider unticked it in Settings; anything else is on. Counts only with a key saved. */
export const OPEN_KEY = 'ride-coach:open-mic';
/** The coach's voice reaches the recogniser late, so the mic stays deaf this long after a line ends. */
export const TAIL_MS = 900;
export const CHECK_MS = 60000;
const BEAT_MS = 250;
/** What to do in that minute, so one check answers all four: a free question, one for Claude, breathing, the class. */
export const CHECK_SCRIPT = 'Listening for a minute, and staying silent: the coach never talks back here. Say “how\'s my power”, then “should I ease off”. Breathe hard for ten seconds, then let the class talk.';

/** After a silent check: how to hear the coach for real. @param {{key: boolean, open: boolean}} o */
export const hearLine = ({ key, open }) => `To hear the coach, ${key ? '' : 'save your Claude key, '}${key && !open ? 'tick Open mic, ' : ''}start a ride (no sensors needed) and ask “can you hear me”.`;

/** Is the microphone to come on with a ride? Never without a key. @param {{key: string|null, kept: string|null}} o */
export const micWanted = ({ key, kept }) => Boolean(key) && kept !== 'off';

/** The button, tapped with no key saved. */
export const NO_KEY = 'I can\'t hear you yet. After the ride, tap Coach\'s voice in Preflight and add your Claude key.';

/** On screen as the ride starts. */
export const MIC_ON = 'Mic on. Just talk, or say “feedback” to leave us a note. “Quiet” hushes me.';

/** The big button's words, which always say where the mic stands: hidden, a missing key looked like a broken app (Eric,
 * Dec 21). Never says it is on before Chrome says it is listening. @param {boolean} on @param {string} state @param {boolean} [key] */
export const micLine = (on, state, key = true) => (!key ? 'Mic off: needs a Claude key' : !on ? 'Mic off: tap to talk' : state === 'listening' ? 'Mic on: just talk' : state === 'opening' ? 'Mic starting…' : 'Mic trouble');

/** Pass a state on only when it changes: each restart says "listening" again. @param {(s: string) => void} on */
const changes = (on) => {
  let last = null;
  return (s) => {
    if (s !== last) on(s);
    last = s;
  };
};

/**
 * Was the coach speaking just now? The phone's own "speaking" flag, plus a tail. Until that flag has been seen to
 * work, the director's estimate counts too; after that it doesn't, because it runs long and would swallow a quick
 * answer to the coach's question. Asked often while the microphone is on, so the end of a line is caught.
 * @param {{director: {until: number}, speaking: () => boolean, now?: () => number}} o @returns {() => boolean}
 */
export function coachVoice({ director, speaking, now = () => Date.now() }) {
  let last = -Infinity;
  let works = false;
  return () => {
    const t = now();
    if (speaking()) {
      last = t;
      works = true;
    } else if (works) return t - last < TAIL_MS;
    else if (t < director.until) last = t;
    else if (Number.isFinite(director.until)) last = Math.max(last, director.until);
    return t - last < TAIL_MS;
  };
}

/** A step line that waited for the rider to finish: as it was for a few seconds, then where the ride is now, because
 * "in 10 seconds" goes stale. A choice waits as it is. @param {{text: string, kind: string, ageMs: number}} h @param {object|null} f talkFacts */
export const freshLine = (h, f) => (h.ageMs < 5000 || h.kind === 'choice' ? h.text : f?.step ? answer('target', f) : h.ageMs < 30000 ? h.text : null);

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

/**
 * @param {{storage: Storage, director: object, facts: () => object|null, note: Function, laps?: object, outbox?: object, version?: () => string, onTap?: () => void, warn?: () => void}} o
 *   laps: the ride's laps (laps-ui.js), so the coach can set and mark them; outbox: where feedback said on a ride waits and goes (send-note.js)
 *   onUpdate: the rider said "update" (talk-session.js); version: the build, for the report; onTap: unlock sound, from inside the tap; warn: chime and buzz
 */
export function setupTalk({ storage, director, facts, note, laps = null, outbox = null, version = () => 'dev', onUpdate = () => false, onTap = () => {}, warn = () => {} }) {
  const bar = $('talk-bar');
  const btn = $('talk-go');
  const out = $('talk-said');
  const el = { key: $('talk-key'), save: $('talk-save'), test: $('talk-test'), forget: $('talk-forget'), state: $('talk-state') };
  if (!bar || !btn || !out || Object.values(el).some((e) => !e)) return { start() {}, stop() {} };
  let hide = null;
  let ear = null;

  const canned = $('talk-canned');
  // Hush (hush.js, ADR 0056): a tap or "quiet" and the coach says nothing; the whole strip, or "talk to me", brings it back
  const hush = new Hush();
  const [hushBtn, backBtn, backSaid, backMic] = ['talk-hush', 'talk-back', 'talk-back-said', 'talk-back-mic'].map($);
  let changed = { at: -Infinity, by: '' }; // the last hush or return
  let saying = ''; // the line the voice started last
  /** One short pulse of an icon, so the eye knows something landed (talk.css; none when the phone asks for less motion). */
  const pulse = (...els) => {
    for (const e of els.filter(Boolean)) {
      e.classList.remove('ping');
      void e.offsetWidth; // starts it again when the last one is still on
      e.classList.add('ping');
    }
  };
  let asking = null; // the question in the strip, waiting for a tap
  /** The strip shows one thing at a time (talk.css): quiet, says, tells, asks, answers or hushed. */
  const strip = (state) => { bar.dataset.strip = state; };
  const later = (ms) => {
    clearTimeout(hide);
    hide = setTimeout(() => show('', 'thinking'), ms);
  };
  const show = (text, state, { answers: own = null, opens = false, brief = false } = {}) => {
    clearTimeout(hide);
    const answers = canned && state === 'answer' && talk.live ? own ?? cannedFor(text) : [];
    asking = answers.length ? { text, answers, opens } : null; // opens: the answers come up by themselves once it has been said (quiz.js)
    out.textContent = asking ? askShown(text) : text;
    out.dataset.state = state;
    out.dataset.long = String(out.textContent.length > LONG);
    out.hidden = !text;
    // hushed, only what the rider asked for or must know is written (an answer, trouble with the mic); the cues are not
    const plain = asking ? '' : text;
    backSaid.textContent = plain || TAP_BACK;
    backSaid.dataset.long = String(plain.length > LONG);
    if (hush.on && plain && state !== 'thinking') pulse(backBtn);
    strip(asking ? 'asks' : hush.on ? 'hushed' : !text ? 'quiet' : state === 'answer' ? 'tells' : 'says');
    if (text && state !== 'thinking') later(asking ? ASKED_MS : brief ? BRIEF_MS : SHOW_MS);
  };
  /**
   * The one switch behind both ways in, the tap and the word. Each asks for hushed or for the voice, never for "the other
   * one", so the second to arrive finds it done, and one that comes too late to be about what is there now is dropped.
   * @param {boolean} on @param {'tap'|'voice'} by
   */
  const setHush = (on, by) => {
    const now = Date.now();
    if (on === hush.on || now - changed.at < (by === changed.by ? DOUBLE_MS : CROSS_MS)) return;
    changed = { at: now, by };
    const help = now - talk.unwellAt < HELP_MS;
    director.hushed = hush.on = on;
    const parked = talk.parkNote();
    talk.unsaid(on ? 'hushed' : 'the voice is back');
    if (!help) director.drop();
    trace('hush', { act: on ? 'hushed' : 'back', by }); // the report tells which way the rider used
    note('hush', { act: on ? 'hushed' : 'back', by });
    buzz('tick'); // felt, since nothing is said
    show(parked ? KEPT : help ? director.line?.text ?? '' : '', 'answer');
    pulse(hushBtn, backBtn);
    if (on || help || !talk.live) return;
    if (practice) rideMic.offLine = null; // they want the coach, not word that the mic is off
    const f = facts();
    const line = f && !f.paused && talk.unwellAt === -Infinity ? `${BACK} ${answer('target', f)}` : BACK;
    if (director.answer(line)) talk.echo.said(line); // where the ride is now, said and not written
  };
  bar.addEventListener('click', (e) => { // the strip has just changed under the finger: a bouncy tap's second half hits nothing
    if (Date.now() - changed.at < DOUBLE_MS) e.stopPropagation();
  }, { capture: true });
  hushBtn?.addEventListener('click', () => {
    onTap();
    setHush(true, 'tap');
  });
  backBtn?.addEventListener('click', () => {
    onTap();
    setHush(false, 'tap');
  });
  /** One tap on the question: its answers take its place, until one is tapped or they are left alone. */
  const openAnswers = () => {
    if (!asking && saying === out.textContent && coachTalking()) return setHush(true, 'tap'); // the words are the button while it says them
    if (!asking) return show('', 'thinking'); // a plain line, said: a tap puts it away
    const at = Date.now();
    canned.replaceChildren(...asking.answers.map((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a;
      b.addEventListener('click', () => {
        if (Date.now() - at < DOUBLE_MS) return; // the second half of a bouncy tap is not an answer
        onTap();
        show('', 'thinking');
        talk.tapped(a);
      });
      return b;
    }));
    strip('answers');
    later(ASKED_MS);
  };
  /** The question has been said: its answers come up by themselves, one tap and not two, with no breath to spare. */
  const openQuiz = () => {
    if (!asking?.opens) return;
    openAnswers();
    asking.opens = false;
  };
  out.addEventListener('click', openAnswers);
  $('talk-answer')?.addEventListener('click', openAnswers);
  const log = new TalkLog({ storage });
  const checks = new Checks({ storage, trace: (type, detail) => log.add(type, detail) });
  /** The ride's log calls this on every event, so a slip in it may never reach the ride. */
  const used = (type, detail) => {
    try {
      checks.seen(type, detail, Date.now());
    } catch (err) {
      log.add('checks-error', { error: String(err) });
    }
  };
  const trace = (type, detail = {}) => {
    log.add(type, detail);
    used(`talk:${type}`, detail);
  };
  /** The ride screen showing, by the name its pill goes by (views.js). */
  const screen = () => document.body.dataset.lens || document.body.dataset.view;
  globalThis.addEventListener?.('ride-view', () => talk.live && used('view', { to: screen() }));
  const settings = laps && new VoiceSettings({ laps, note });
  const talk = new Talk({ director, facts, settings, outbox, storage, checks, onUpdate, onHush: (on) => setHush(on, 'voice'), getKey: () => loadClaude(storage), ask: askClaude, show, note, trace, busy: () => speaking(), playing: () => speaking() || (!heardOut.started && Date.now() < director.until) });
  director.yielding = () => talk.riderTalking();
  director.muted = (text, o) => hush.holds(text, { ...o, hot: Boolean(facts()?.hot) });

  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null;
  const speaking = () => Boolean(globalThis.speechSynthesis?.speaking);
  const coachTalking = coachVoice({ director, speaking });
  const isOpen = () => micWanted({ key: loadClaude(storage), kept: storage.getItem(OPEN_KEY) });
  const keepOpen = (on) => {
    if (on) storage.removeItem(OPEN_KEY);
    else storage.setItem(OPEN_KEY, 'off');
  };
  let wanted = false; // this ride's microphone, on or off
  let practice = false;
  const rideMic = new RideMic(); // says aloud when the coach can't hear
  let heardOut = { started: 0, errors: 0 }; // lines the phone's voice really started this ride, and its errors
  let beat = null; // hears the coach's lines end, and every 8th time asks whether the coach should speak first
  let state = 'off'; // what the recogniser last said
  const micState = changes((s) => trace('mic', { state: s }));
  let rippled = -Infinity; // the mic's icon last moved
  let deaf = false; // "stop listening" closes the open mic until Talk is tapped
  const mic = new Listener({
    Recognition, coachTalking,
    onWords: (text) => {
      if (Date.now() - rippled > RIPPLE_MS && !talk.echo.isOwn(text)) { // words are really coming in, and not the coach's own
        rippled = Date.now();
        pulse(btn, backMic);
      }
      talk.words(text);
    },
    onHeard: async (text, confidence, over) => {
      const q = asking;
      const r = await talk.heard(text, confidence, over);
      if (q && asking === q && !talk.starter.asked && !talk.quiz.open) show('', 'thinking'); // answered out loud: fold away
      if (r?.intent !== 'deaf') return;
      deaf = true; // for this ride: said aloud, so it may have been a class; the switch is what the phone remembers
      mic.stop();
      label();
    },
    onState: (s) => {
      micState(s);
      rideMic.state(s, Date.now());
      state = s;
      label();
      if (s === 'listening') return;
      if (s === 'off') return;
      note('talk-mic', { state: s });
      if (s !== 'offline') show(MIC[s], 'error');
    },
  });
  const openMic = () => {
    if (!talk.live || !wanted || deaf) return;
    trace('mic', { state: 'opening' });
    state = 'opening';
    if (!mic.on) rideMic.opened(Date.now());
    mic.start();
    label();
  };

  /** Say aloud what is wrong with the mic, when there is something. @returns {boolean} said now */
  const tellMic = () => {
    if (deaf || hush.on || ear || !loadClaude(storage)) return false;
    const line = rideMic.next(Date.now(), { on: wanted, wordsAt: mic.wordsAt, asked: talk.starter.opened });
    if (!line || !director.say(line, 'warn')) return false;
    rideMic.spoke(line);
    talk.echo.said(line);
    trace('mic', { said: line });
    return true;
  };

  const sw = $('talk-mic');
  const label = () => {
    const key = Boolean(loadClaude(storage));
    bar.dataset.key = String(key); // with none, only the button that says so shows (talk.css)
    btn.textContent = ear ? 'Listening…' : micLine(mic.on, state, key);
    btn.setAttribute('aria-pressed', String(Boolean(ear)));
    btn.dataset.mic = ear || (mic.on && state === 'listening') ? 'on' : 'off';
    if (backMic) {
      backMic.dataset.mic = btn.dataset.mic; // hushed, the coach still listens, and the strip shows both
      backMic.setAttribute('aria-label', `Microphone ${btn.dataset.mic}`);
    }
    if (sw) sw.textContent = mic.on ? 'Turn mic off' : 'Turn mic on';
  };
  sw?.addEventListener('click', () => {
    onTap();
    if (ear) ear.stop();
    wanted = !mic.on;
    if (!wanted && talk.notes) mic.flush();
    deaf = false;
    if (wanted && !practice) keepOpen(true); // off lasts for this ride: a tap mid-ride silenced every later one
    if (wanted) return openMic();
    mic.stop();
    label();
    rideMic.offLine = null; // they just turned it off, so no need to say it
    show('The mic is off for this ride. To keep it off every ride, untick Open mic in Settings.', 'answer');
  });
  btn.addEventListener('click', async () => {
    onTap();
    if (!loadClaude(storage)) {
      show(NO_KEY, 'error');
      return void director.say(NO_KEY, 'warn');
    }
    if (ear) return ear.stop();
    show('', 'answer');
    mic.stop(); // one listener at a time
    deaf = false;
    ear = listenOnce({ Recognition, onWords: (t) => show(t, 'thinking') });
    label();
    const r = await ear.done;
    ear = null;
    label();
    if (!talk.live) return;
    if (r.error) trace('button', { error: r.error });
    note('talk-heard', { ok: Boolean(r.text), error: r.error ?? null }); // never the words
    openMic();
    if (r.error) return show(deafLine(r.error), 'error');
    talk.said(r.text);
  });
  for (const b of bar.querySelectorAll('[data-ask]')) {
    b.addEventListener('click', () => {
      onTap();
      talk.said(b.dataset.ask, 'tap');
    });
  }

  let voiceCheck = null;
  const render = (said) => {
    const kept = loadClaude(storage);
    label();
    voiceCheck?.draw();
    el.key.value = '';
    el.key.placeholder = kept ? 'paste a new key to replace it' : 'paste your key';
    el.test.hidden = el.forget.hidden = !kept;
    if ($('key-steps')) $('key-steps').hidden = Boolean(kept);
    if ($('talk-open-row')) $('talk-open-row').hidden = !kept;
    if ($('talk-open')) $('talk-open').checked = isOpen();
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
  /** A key pasted here or on the preflight row takes the same way in. */
  const tryKey = async (raw) => {
    el.save.disabled = true;
    el.state.textContent = 'Asking Claude…';
    const r = await tryClaude(storage, raw);
    el.save.disabled = false;
    el.state.dataset.ok = String(r.ok);
    render(r.text);
    return r;
  };
  el.save.addEventListener('click', () => tryKey(el.key.value));
  el.test.addEventListener('click', test);
  const dropKey = () => {
    forgetClaude(storage);
    render('Key removed from this phone. Talk is off.');
  };
  el.forget.addEventListener('click', dropKey);
  $('talk-open')?.addEventListener('change', (e) => {
    keepOpen(e.target.checked);
    voiceCheck?.draw();
  });
  const about = () => ({ build: version(), openMic: isOpen() });
  const env = () => ({ ...about(), userAgent: navigator.userAgent, speechIn: Boolean(Recognition), key: loadClaude(storage), tail: checks.report(log.sessions) });
  const [drawSettings, drawSummary] = ['talk-report', 'sum-talk'].map((id) => mountReport($(id), { log, env, onChange: () => redraw() }));
  let talked = false; // the summary offers the report only after a ride with talk in it
  const redraw = () => {
    drawSettings();
    drawSummary();
    if ($('sum-talk') && !talked) $('sum-talk').hidden = true;
  };
  const check = setupCheck({ Recognition, coachTalking, onTap, onStart: () => voiceCheck?.stop(), log, about, onDone: redraw, toHear: () => hearLine({ key: Boolean(loadClaude(storage)), open: isOpen() }) });
  voiceCheck = mountVoiceCheck({ Recognition, director, coachTalking, getKey: () => loadClaude(storage), tryKey, dropKey, isOpen, ask: askClaude, log, about, onTap, onStart: () => { check.stop(); hush.begin({}); director.hushed = false; }, onDone: redraw, warn });
  render();
  redraw();

  return {
    /** Is there something in this ride's report, and the tap that copies it (the finish screen, finish.js). */
    talked: () => talked,
    /** One or two lines on what the ride's questions showed. */
    asked: () => talk.quizSaid(),
    copyReport: () => drawSummary.copy(),
    /** An event of the ride's log: some of them mean that a new feature was used (ride-checks.js). */
    seen: used,
    /** Hushed, the microphone on or off, and what was said, as they are now: for a page about to be loaded again (swap.js). */
    leave() {
      if (talk.notes) mic.flush(); // a note half spoken is kept
      talk.closeNote({ quietly: true });
      return { hushed: hush.on, mic: wanted && !deaf, talk: talk.keep() };
    },
    /** The open mic is on for this ride: the page then keeps quiet about sensors that aren't there. */
    listening: () => mic.on,
    /** The phone's voice, for the report: that a line really started, and each error. Never throws into the voice. */
    voice(type, e) {
      if (type === 'speech-start') {
        saying = e?.text ?? '';
        if (e?.text) talk.echo.said(e.text, { cue: true }); // every line, cues too, so none is taken for the rider
        if (/^Lap \d+:/.test(e?.text ?? '')) settings?.about(Date.now()); // "make that every two miles"
        heardOut.started += 1;
        voiceCheck.voice('start');
      }
      if (type === 'speech-end' && talk.quiz.open && !talk.quiz.open.ended) {
        talk.quiz.voiceEnded(Date.now());
        openQuiz();
      }
      if (type !== 'error') return;
      heardOut.errors += 1;
      if (e.last) voiceCheck.voice('gave-up');
      if (e.last && director.line) director.line.cut = true; // not heard
      trace('voice', { error: e.error, tries: e.tries, gaveUp: e.last, hidden: document.hidden });
    },
    /** Before the first line of a ride. @param {{quiet?: boolean, practice?: boolean}} o quiet: it starts hushed. Hush lasts until
     * the next ride or voice check, so a hushed ride's closing line isn't said either */
    ready(o) {
      hush.begin(o);
      director.hushed = hush.on;
      show('', 'thinking');
    },
    /** @param {{demo?: boolean, was?: {mic: boolean, talk?: object}|null}} [o] was: this ride a moment ago, before the page was loaded again (leave) */
    start({ demo = false, was = null } = {}) {
      check.stop();
      voiceCheck.stop();
      log.begin(demo ? 'demo' : 'ride', about());
      heardOut = { started: 0, errors: 0 };
      talk.start({ quiz: !demo, back: was && (was.talk ?? {}) });
      used('ride-on', {});
      deaf = false;
      practice = demo;
      wanted = was ? was.mic && Boolean(loadClaude(storage)) : isOpen() && !demo;
      openMic();
      const off = !isOpen();
      rideMic.start(Date.now(), { off, practice: demo && !off });
      if (mic.on) rideMic.opened(Date.now());
      if (was) rideMic.offLine = null; // they know how they had it
      else if (mic.on) show(MIC_ON, 'answer');
      else if (loadClaude(storage) && !hush.on) show(off ? OFF_SAID : PRACTICE_SAID, 'answer');
      label();
      clearInterval(beat);
      let n = 0;
      beat = setInterval(() => {
        if (mic.on) coachTalking();
        if (!speaking()) director.release((h) => freshLine(h, facts()));
        if (talk.quiz.open && !speaking() && Date.now() > talk.quiz.open.until) openQuiz(); // Chrome can lose the event that a line has ended
        if ((n += 1) % 4 === 0) {
          talk.watch();
          checks.on(screen());
        }
        if (n % 8) return;
        if (hush.on && !facts()?.hot) hush.calm();
        if ((!talk.quiz.open && tellMic()) || !mic.on) return; // a question gets its answer time first; then the mic's trouble is news
        if (mic.on && state === 'listening' && !ear) talk.tick({ talking: Date.now() - mic.wordsAt < 5000 });
      }, BEAT_MS);
    },
    /** The ride is over: stop listening, and say what the talking cost. */
    stop() {
      ear?.stop();
      if (talk.notes) mic.flush();
      director.held = null;
      if (mic.starts) note('talk-mic-restarts', { starts: mic.starts });
      clearInterval(beat);
      const { starts } = mic;
      mic.stop();
      mic.starts = 0;
      talk.stop();
      talked = Boolean(log.open);
      log.end({ micStarts: starts, voiceStarted: heardOut.started, voiceErrors: heardOut.errors, calls: talk.spend.calls, usd: Math.round(talk.spend.usd * 1e4) / 1e4 });
      redraw();
      show('', 'answer');
      if (talk.spend.calls) render(`Last ride: ${talk.spend.calls} question${talk.spend.calls === 1 ? '' : 's'} to Claude, ${costSaid(talk.spend.usd)}.`);
    },
  };
}

/**
 * The listening check: a minute of open mic with every line shown and what the coach would do with it. No ride, no
 * key and no call to Claude needed. What was heard goes in the report (talk-log.js), kept on this phone.
 * @param {{Recognition: Function|null, coachTalking: () => boolean, onTap: () => void, log: TalkLog, about: () => object, onDone: () => void, toHear: () => string}} o
 */
function setupCheck({ Recognition, coachTalking, onTap, onStart, log, about, onDone, toHear }) {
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
    log.end({ micStarts: starts });
    onDone();
    el.btn.textContent = 'Listening check';
    say(`Done. Heard ${n.heard} line${n.heard === 1 ? '' : 's'}, would have passed ${n.passed} to the coach. Chrome started listening ${starts} time${starts === 1 ? '' : 's'}. ${toHear()}`);
  };
  el.btn.addEventListener('click', () => {
    if (ears) return stop();
    onTap();
    onStart();
    n = { heard: 0, passed: 0 };
    el.list.replaceChildren();
    log.begin('check', about());
    log.add('mic', { state: 'opening' });
    const micState = changes((state) => log.add('mic', { state }));
    ears = new Listener({
      Recognition, coachTalking,
      onHeard: (text, confidence, overCoach) => {
        const j = opensNote(text) ? { act: 'answer', why: 'would write it down as feedback' } : judge(text, confidence, { echo: echo.isEcho(text) });
        log.add('heard', { by: 'mic', text, confidence: Number.isFinite(confidence) ? Math.round(confidence * 100) / 100 : null, overCoach, act: j.act, intent: j.intent, why: j.why });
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
        micState(s);
        if (s === 'listening') say(CHECK_SCRIPT);
        else if (s !== 'off') say(MIC[s]);
      },
    });
    el.btn.textContent = 'Stop the check';
    timer = setTimeout(stop, CHECK_MS);
    ears.start();
  });
  return { stop };
}
