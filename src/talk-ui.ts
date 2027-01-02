/**
 * The coach on the ride screen, and its Settings (ADR 0036, 0060). Everything here stays quiet until the rider saves
 * their own Claude API key. The microphone and the coach's voice are the two switches in the ride's top corner (gear.ts),
 * a tap or a word each; "Coach me" is a small button beside the workout. What the coach says is not written: "it uses more
 * real estate than we have to offer" (Eric, Dec 22). A strip comes up over the Pause button only when something has to be
 * read or tapped, and goes again by itself (stripFor). The key box works like the
 * intervals.icu one: typed here, kept only on this phone, never shown again.
 *
 * Open mic: with a key saved, the microphone comes on by itself when a real ride starts (Eric, Dec 21: "just have the
 * mic hot out of the gate"). Only the tick in Settings keeps it off, and a ride with its mic off says so aloud
 * (mic-watch.ts RideMic). No trigger word (talk-listen.ts); talk.ts judge() drops what isn't for the coach. A practice
 * ride starts with it off, because that is where the app is shown to other people. The listening check shows those
 * judgments for a minute with no call to Claude, so the rider can try their headset and a class first.
 */
import { actionNode } from './kit/press/button.ts';
import { trying } from './lab-state.ts';
import { Talk } from './talk-session.ts';
import { Listener } from './talk-listen.ts';
import { judge, answer, understand, EchoGuard } from './talk.ts';
import { cannedFor, askShown } from './talk-canned.ts';
import { TalkLog } from './talk-log.ts';
import { WordsOut } from './words-out.ts';
import { mountReport } from './talk-report-ui.ts';
import { mountVoiceCheck } from './voice-check.ts';
import { RideMic, Spell } from './mic-watch.ts';
import { VoiceSettings } from './voice-settings.ts';
import { Checks } from './checks.ts';
import { Hush, HUSHED_START, BACK } from './hush.ts';
import { buzz } from './haptics.ts';
import { askClaude, testClaude, tryClaude, loadClaude, forgetClaude, costUsd, costSaid } from './talk-claude.ts';
import { K } from './saved-keys.ts';
import { say as tell } from './kit/say/said.ts';
import { sits } from './kit/read/reading.ts';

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
/** While the rider talks the mic's icon lights this often: "could you hear me?" answered without a word. */
const RIPPLE_MS = 800;
/** Called by name, and not made out: only then does the mic's icon say so, or a class would keep it asking. */
const NAMED = /\b(coach|domestique)\b/i;
/** Open mic on this phone: 'off' once the rider unticked it in Settings; anything else is on. Counts only with a key saved. */
export const OPEN_KEY = K.openMic;
/** The coach's voice reaches the recogniser late, so the mic stays deaf this long after a line ends. */
export const TAIL_MS = 900;
export const CHECK_MS = 60000;
const BEAT_MS = 250;
/** What to do in that minute, so one check answers all four: a free question, one for Claude, breathing, the class. */
export const CHECK_SCRIPT = 'Listening for a minute, and staying silent: the coach never talks back here. Say “how\'s my power”, then “should I ease off”. Breathe hard for ten seconds, then let the class talk.';

/** After a silent check: how to hear the coach for real. */
export const hearLine = ({ key, open }: {key: boolean, open: boolean}) => `To hear the coach, ${key ? '' : 'save your Claude key, '}${key && !open ? 'tick Open mic, ' : ''}start a ride (no sensors needed) and ask “can you hear me”.`;

/** Is the microphone to come on with a ride? Never without a key. */
export const micWanted = ({ key, kept }: {key: string|null, kept: string|null}) => Boolean(key) && kept !== 'off';

/** The button, tapped with no key saved. */
export const NO_KEY = 'I can\'t hear you yet. After the ride, tap Coach\'s voice in Preflight and add your Claude key.';

/**
 * What the strip over the Pause button shows: nothing, unless there is something to read or to tap. While the coach has its
 * voice, what it says is said and not written; hushed, the answer to what the rider asked is written; trouble always is.
 * @param o state: thinking, answer or
 *   error; asking: a question with answers to tap; mute: nobody will say it, so it has to be read
 * */
export const stripFor = ({ text, state, asking = false, hushed = false, mute = false }: {text: string, state: string, asking?: boolean, hushed?: boolean, mute?: boolean}): 'quiet'|'says'|'asks' => (asking ? 'asks' : text && (state === 'error' || mute || (hushed && state === 'answer')) ? 'says' : 'quiet');

/** Pass a state on only when it changes: each restart says "listening" again. */
const changes = (on: (s: string) => void) => {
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
 * */
export function coachVoice({ director, speaking, now = () => Date.now() }: {director: {until: number}, speaking: () => boolean, now?: () => number}): () => boolean {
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
 * "in 10 seconds" goes stale. A choice waits as it is. @param f talkFacts */
export const freshLine = (h: {text: string, kind: string, ageMs: number}, f: Parameters<typeof answer>[1]|null) => (h.ageMs < 5000 || h.kind === 'choice' ? h.text : f?.step ? answer('target', f) : h.ageMs < 30000 ? h.text : null);

/** What the open mic's trouble means, in words. */
const MIC = {
  blocked: 'The microphone is blocked for this page. Allow it in Chrome, then try again.',
  'no-mic': "Chrome can't get the microphone. A call or another app may be using it.",
  offline: 'No signal to turn speech into words. It keeps trying.',
  unsupported: "This browser can't turn speech into words.",
};

const $ = (id) => document.getElementById(id);

/**
 * @param o
 *   laps: the ride's laps (laps-ui.ts), so the coach can set and mark them
 *   version: the build, for the report; onTap: unlock sound, from inside the tap; warn: chime and buzz; onGear: the mic or the voice changed, so its icon has to; sign, hold: what the mic's icon says to him (gear.ts)
 */
export function setupTalk({ storage, director, facts, note, laps = null, version = () => 'dev', onUpdate = () => false, onTap = () => {}, warn = () => {}, onGear = () => {}, sign = () => {}, hold = () => {} }: {storage: Shelf, director: Loose & {until: number}, facts: () => ReturnType<typeof import('./talk.ts').talkFacts>|null, note: (type: string, detail?: Loose) => void, laps?: ConstructorParameters<typeof VoiceSettings>[0]['laps']|null, version?: () => string, onTap?: () => void, warn?: () => void, onGear?: () => void; onUpdate?: (...a: any[]) => any; sign?: (...a: any[]) => any; hold?: (...a: any[]) => any }) {
  const bar = $('talk-bar');
  const out = $('talk-said');
  const el = { key: $('talk-key'), save: $('talk-save'), test: $('talk-test'), forget: $('talk-forget'), state: $('talk-state') };
  if (!bar || !out || Object.values(el).some((e) => !e)) return { start() {}, stop() {} };
  let hide = null;

  const canned = $('talk-canned');
  // Hush (hush.ts, ADR 0056): a tap or "quiet" and the coach says nothing; the same icon, or "talk to me", brings it back
  const hush = new Hush();
  let changed = { at: -Infinity, by: '' }; // the last hush or return
  /** One short pulse of an icon, so the eye knows something landed (talk.css; none when the phone asks for less motion). */
  const pulse = (e) => {
    if (!e) return;
    e.classList.remove('ping');
    void e.offsetWidth; // starts it again when the last one is still on
    e.classList.add('ping');
  };
  let asking = null; // the question in the strip, waiting for a tap
  /** The strip shows one thing at a time (talk.css): quiet, says, asks or answers. */
  const strip = (state) => { bar.dataset.strip = state; };
  const me = $('coach-me');
  /** He was heard, and what comes of it: on the microphone for a word, on Coach for a tap. Read from the talk as it stands, often, so it can't get stuck. */
  const light = () => {
    const s = talk.signal();
    hold(s.by === 'voice' ? s.sign : null);
    if (!me) return;
    if (s.by === 'tap' && s.sign) me.dataset.sign = s.sign;
    else delete me.dataset.sign;
    me.setAttribute('aria-busy', String(s.by === 'tap' && Boolean(s.sign)));
  };
  const later = (ms) => {
    clearTimeout(hide);
    hide = setTimeout(() => show('', 'thinking'), ms);
  };
  const show = (text, state, { answers: own = null, short = null, opens = false, brief = false, mute = false }: { answers?: any; short?: any; opens?: boolean; brief?: boolean; mute?: boolean } = {}) => {
    clearTimeout(hide);
    const answers = canned && state === 'answer' && talk.live ? own ?? cannedFor(text) : [];
    asking = answers.length ? { text, answers, opens, short: short ?? askShown(text) } : null; // opens: the answers come up by themselves once it has been said (quiz.ts)
    out.textContent = asking ? askShown(text) : text;
    out.dataset.state = state;
    out.dataset.long = String(out.textContent.length > LONG);
    out.hidden = !text;
    strip(stripFor({ text, state, asking: Boolean(asking), hushed: hush.on, mute }));
    light();
    if (text && state !== 'thinking') later(asking ? ASKED_MS : brief ? BRIEF_MS : SHOW_MS);
  };
  /**
   * The one switch behind both ways in, the tap and the word. Each asks for hushed or for the voice, never for "the other
   * one", so the second to arrive finds it done, and one that comes too late to be about what is there now is dropped.
   * */
  const setHush = (on: boolean, by: 'tap'|'voice') => {
    const now = Date.now();
    if (on === hush.on || now - changed.at < (by === changed.by ? DOUBLE_MS : CROSS_MS)) return;
    changed = { at: now, by };
    const help = now - talk.unwellAt < HELP_MS;
    director.hushed = hush.on = on;
    talk.unsaid(on ? 'hushed' : 'the voice is back');
    if (!help) director.drop();
    trace('hush', { act: on ? 'hushed' : 'back', by }); // the report tells which way the rider used
    note('hush', { act: on ? 'hushed' : 'back', by });
    buzz('tick'); // felt, since nothing is said
    show(help ? director.line?.text ?? '' : '', 'answer');
    onGear();
    pulse($('gear-voice'));
    if (on || help || !talk.live) return;
    if (practice) rideMic.offLine = null; // they want the coach, not word that the mic is off
    const f = facts();
    const reads = f?.[f.mode === 'hr' ? 'hr' : 'watts'] ?? null;
    const off = f && !f.paused && sits(reads, f.band).by > 0; // on target there is nothing to add
    const line = off && talk.unwellAt === -Infinity ? `${BACK} ${answer('target', f)}` : BACK;
    if (director.answer(line)) talk.echo.said(line); // said and not written
  };
  bar.addEventListener('click', (e) => { // the strip has just changed under the finger: a bouncy tap's second half hits nothing
    if (Math.abs(Date.now() - changed.at) < DOUBLE_MS) e.stopPropagation();
  }, { capture: true });
  /** One tap on the question: its answers take its place, until one is tapped or they are left alone. */
  const openAnswers = () => {
    if (!asking) return show('', 'thinking'); // a plain line, said: a tap puts it away
    const at = Date.now();
    const of = document.createElement('span'); // what they answer: "Trainer, Road, Not now" alone left a rider guessing (critics, ADR 0094)
    of.className = 'talk-of';
    of.textContent = asking.short;
    canned.replaceChildren(of, ...asking.answers.map((a) => {
      return actionNode(a, { does: 'run', type: 'button' }, () => {
        if (Math.abs(Date.now() - at) < DOUBLE_MS) return; // the second half of a bouncy tap is not an answer
        onTap();
        show('', 'thinking');
        talk.tapped(a);
      });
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
  const words = new WordsOut({ log, kind: 'ride', storage, build: version }); // what they say, on its way to their account (ADR 0120)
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
  /** The ride screen showing, by the name its pill goes by (views.ts). */
  const screen = () => document.body.dataset.lens || document.body.dataset.view;
  globalThis.addEventListener?.('ride-view', () => talk.live && used('view', { to: screen() }));
  const settings = laps && new VoiceSettings({ laps, note });
  const talk = new Talk({ director, facts, settings, storage, checks, onUpdate, onHush: (on) => setHush(on, 'voice'), getKey: () => loadClaude(storage), ask: askClaude, show, note, trace, busy: () => speaking(), playing: () => speaking() || (!heardOut.started && Date.now() < director.until) });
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
  const spell = new Spell(); // a long stretch with no words
  const unheard = ({ ears, starts }) => {
    const s = spell.end(Date.now(), ears, starts);
    if (s) trace('silence', s);
  };
  let deaf = false; // "stop listening" closes the open mic until Talk is tapped
  const mic = new Listener({
    Recognition, coachTalking, urgent: (text) => understand(text) === 'unwell', soon: (text) => talk.soon(text),
    onWords: (text, over) => {
      if (Date.now() - rippled > RIPPLE_MS && (over ? talk.echo.joined(text) || !talk.echo.isOwn(text) : !talk.echo.isEcho(text))) { // words are really coming in, and not the coach's own
        rippled = Date.now();
        sign('you');
      }
      talk.words(text, over);
      unheard(mic);
    },
    onSame: () => talk.same(),
    onHeard: async (text, confidence, over, when) => {
      const q = asking;
      const done = talk.heard(text, confidence, over, when);
      light(); // at once, not when the answer is in
      const r = await done;
      light();
      if (q && asking === q && !talk.starter.asked && !talk.quiz.open) show('', 'thinking'); // answered out loud: fold away
      if (r?.act === 'ignore' && NAMED.test(text) && !talk.echo.isOwn(text)) sign('missed');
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

  /** Say aloud what is wrong with the mic, when there is something. @returns said now */
  const tellMic = (): boolean => {
    if (deaf || hush.on || !loadClaude(storage)) return false;
    const line = rideMic.next(Date.now(), { on: wanted, wordsAt: mic.wordsAt, asked: talk.unanswered() });
    if (!line || !director.say(line, 'warn')) return false;
    rideMic.spoke(line);
    talk.echo.said(line);
    trace('mic', { said: line });
    return true;
  };

  /** With no key there is no coach to ask, so "Coach me" goes; the mic's icon stays, crossed out, and a tap on it says why. */
  const label = () => {
    if (me) me.hidden = !loadClaude(storage);
    onGear();
  };
  /** The microphone closes, or the ride ends, in the middle of a line: it is kept, and nobody answers it. */
  const keepHalf = () => {
    const text = mic.letGo();
    if (text && !talk.echo.isEcho(text) && !talk.echo.isOwn(text)) log.add('heard', { by: 'mic', text, act: 'ignore', why: 'the microphone closed on it' });
  };
  /** The mic's icon, tapped: off for this ride, or on again. */
  const flipMic = () => {
    onTap();
    if (!loadClaude(storage)) {
      show(NO_KEY, 'error');
      return void director.say(NO_KEY, 'warn');
    }
    wanted = !mic.on;
    if (!wanted) keepHalf();
    deaf = false;
    buzz('tick');
    if (wanted && !practice) keepOpen(true); // off lasts for this ride: a tap mid-ride silenced every later one
    if (wanted) {
      talk.attend(); // they tapped to say something
      return openMic();
    }
    mic.stop();
    rideMic.offLine = null; // they just turned it off, so no need to say it
    label();
  };
  me?.addEventListener('click', () => {
    onTap();
    pulse(me);
    talk.said(me.dataset.ask, 'tap');
    light();
  });

  let voiceCheck = null;
  const render = (said?) => {
    const kept = loadClaude(storage);
    label();
    voiceCheck?.draw();
    el.key.value = '';
    el.key.placeholder = kept ? 'paste a new key to replace it' : 'paste your key';
    el.test.hidden = el.forget.hidden = !kept;
    if ($('key-steps')) $('key-steps').hidden = Boolean(kept);
    if ($('talk-open-row')) $('talk-open-row').hidden = !kept;
    if ($('talk-open')) $('talk-open').checked = isOpen();
    tell(el.state, said ?? (kept ? `Key saved on this phone, ending ${kept.slice(-4)}.` : 'No key saved, so Talk is off.'));
  };
  const test = async () => {
    el.test.disabled = true;
    tell(el.state, 'Asking Claude…');
    const r = await testClaude(loadClaude(storage));
    el.test.disabled = false;
    el.state.dataset.ok = String(r.ok);
    render(r.ok ? `${r.text} That test cost ${costSaid(costUsd(r.usage))}.` : r.text);
  };
  /** A key pasted here or on the preflight row takes the same way in. */
  const tryKey = async (raw) => {
    el.save.disabled = true;
    tell(el.state, 'Asking Claude…');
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
  if ($('talk-keep')) {
    $('talk-keep').checked = words.on();
    $('talk-keep').disabled = words.stopped();
    $('talk-keep').addEventListener('change', (e) => words.set(e.target.checked));
  }
  const sendAll = () => words.tick({ all: true }).then((n) => n && redraw());
  globalThis.addEventListener?.('online', sendAll);
  document.addEventListener('visibilitychange', () => document.visibilityState !== 'visible' && sendAll()); // it may never come back
  $('talk-open')?.addEventListener('change', (e) => {
    keepOpen(e.target.checked);
    voiceCheck?.draw();
  });
  const about = () => ({ build: version(), openMic: isOpen() });
  const env = () => ({ ...about(), userAgent: navigator.userAgent, speechIn: Boolean(Recognition), key: loadClaude(storage), tail: checks.report(log.sessions) });
  let past = null; // the summary shows a past ride: that ride's own sessions
  const shown = { get sessions() { return past ?? log.sessions; }, get past() { return Boolean(past); } };
  const drawSettings = mountReport($('talk-report'), { log, env, onChange: () => redraw() });
  const drawSummary = mountReport($('sum-talk'), { log: shown, env, sent: () => (past ? '' : words.line()), wipes: false });
  let talked = false; // the summary offers the report only after a ride with talk in it
  const redraw = () => {
    drawSettings();
    drawSummary();
    if ($('sum-talk') && !talked && !past) $('sum-talk').hidden = true;
  };
  const check = setupCheck({ Recognition, coachTalking, onTap, onStart: () => voiceCheck?.stop(), log, about, onDone: redraw, toHear: () => hearLine({ key: Boolean(loadClaude(storage)), open: isOpen() }) });
  voiceCheck = mountVoiceCheck({ Recognition, director, coachTalking, getKey: () => loadClaude(storage), tryKey, dropKey, isOpen, ask: askClaude, log, about, onTap, onStart: () => { check.stop(); hush.begin({}); director.hushed = false; }, onDone: redraw, warn });
  render();
  redraw();
  words.back().then((n) => n && redraw()); // said before the page closed, or with no signal then

  return {
    /** Is there something in this ride's report, and the tap that copies it (the finish screen, finish.ts). */
    talked: () => talked,
    /** One or two lines on what the ride's questions showed. */
    asked: () => talk.quizSaid(),
    copyReport: () => drawSummary.copy(),
    /** The coach's voice, the icon beside the mic: on, or off while hushed; and the tap on it, there with or without a key. */
    speaks: () => (hush.on ? 'off' : 'on'),
    flipVoice: () => {
      onTap();
      setHush(!hush.on, 'tap');
    },
    /** The mic's icon (gear.ts): on, off (or no key), or on but not hearing; and the tap on it. */
    flipMic,
    gear: () => (!loadClaude(storage) || !mic.on ? 'off' : state === 'listening' || state === 'opening' ? 'on' : 'lost'),
    /** A discarded ride's part of the report goes with it, and comes back with it (ride-keep.ts). */
    report: {
      of: (from, to) => log.of(from, to),
      /** The summary shows a past ride, or one the page was loaded again on: its own report is there to copy, or none. @param sessions null: this ride again, just stopped */
      show(sessions: Loose[]|null) {
        past = sessions;
        redraw();
      },
      take(from, to) {
        const out = log.take(from, to);
        redraw();
        return out;
      },
      give(sessions) {
        log.give(sessions);
        redraw();
      },
    },
    /** An event of the ride's log: some of them mean that a new feature was used (ride-checks.ts). */
    seen: used,
    /** Hushed, the microphone on or off, and what was said, as they are now: for a page about to be loaded again (swap.ts). */
    leave() {
      keepHalf();
      return { hushed: hush.on, mic: wanted && !deaf, talk: talk.keep() };
    },
    /** The open mic is on for this ride: the page then keeps quiet about sensors that aren't there. */
    listening: () => mic.on,
    /** The phone's voice, for the report: that a line really started, and each error. Never throws into the voice. */
    voice(type, e) {
      if (type === 'speech-start') {
        if (e?.text) talk.echo.said(e.text, { cue: true }); // every line, cues too, so none is taken for the rider
        if (e?.text) talk.started(e.text);
        if (/^Lap \d+:/.test(e?.text ?? '')) settings?.about(Date.now()); // "make that every two miles"
        heardOut.started += 1;
        voiceCheck.voice('start');
      }
      if (type === 'speech-end') director.ended(e?.text);
      if (type === 'speech-never' || type === 'speech-skipped' || (type === 'error' && e.last && !e.started)) talk.voiceless(e.text);
      if (type === 'speech-end' && talk.quiz.open && !talk.quiz.open.ended) {
        talk.quiz.voiceEnded(Date.now());
        openQuiz();
      }
      if (type !== 'error') return;
      heardOut.errors += 1;
      if (e.last) voiceCheck.voice('gave-up');
      if (e.last && !e.started) director.unheard(e.text);
      if (e.last && director.line) director.line.cut = true; // not heard, or not to its end
      trace('voice', { error: e.error, tries: e.tries, gaveUp: e.last, hidden: document.hidden });
    },
    /** Before the first line of a ride. @param o quiet: it starts hushed. Hush lasts until
     * the next ride or voice check, so a hushed ride's closing line isn't said either */
    ready(o: {quiet?: boolean, practice?: boolean}) {
      hush.begin(o);
      director.hushed = hush.on;
      show('', 'thinking');
    },
    /** @param o was: this ride a moment ago, before the page was loaded again (leave) */
    start({ demo = false, was = null, since = 0 }: {demo?: boolean, was?: {mic: boolean, talk?: Loose}|null; since?: number } = {}) {
      check.stop();
      voiceCheck.stop();
      log.goOn(demo ? 'demo' : 'ride', about(), since, was ? 'update' : 'resumed');
      heardOut = { started: 0, errors: 0 };
      talk.start({ quiz: !demo, back: was && (was.talk ?? {}) });
      used('ride-on', { lab: trying(storage) });
      deaf = false;
      practice = demo;
      wanted = was ? was.mic && Boolean(loadClaude(storage)) : isOpen() && !demo;
      spell.begin(Date.now(), mic.ears, mic.starts);
      openMic();
      const off = !isOpen();
      rideMic.start(Date.now(), { off, practice: demo && !off });
      if (mic.on) rideMic.opened(Date.now());
      if (was) rideMic.offLine = null; // they know how they had it
      else if (hush.on && demo) show(HUSHED_START, 'answer', { mute: true }); // nothing will be said, so say once where the voice is
      label();
      clearInterval(beat);
      let n = 0;
      beat = setInterval(() => {
        if (mic.on) coachTalking();
        light();
        if (!speaking()) director.release((h) => freshLine(h, facts()));
        if (talk.quiz.open && !speaking() && Date.now() > talk.quiz.open.until) openQuiz(); // Chrome can lose the event that a line has ended
        words.tick();
        if ((n += 1) % 4 === 0) {
          talk.watch();
          checks.on(screen());
        }
        if (n % 8) return;
        if (hush.on && !facts()?.hot) hush.calm();
        if ((!talk.quiz.open && tellMic()) || !mic.on) return; // a question gets its answer time first; then the mic's trouble is news
        if (mic.on && state === 'listening') talk.tick({ talking: Date.now() - mic.wordsAt < 5000 });
      }, BEAT_MS);
    },
    /** The ride is over: stop listening, and say what the talking cost. */
    stop() {
      keepHalf();
      director.held = null;
      if (mic.starts) note('talk-mic-restarts', { starts: mic.starts });
      clearInterval(beat);
      const { starts, gaps } = mic;
      if (mic.on) unheard(mic);
      mic.stop();
      mic.starts = 0;
      mic.gaps = { n: 0, ms: 0 };
      talk.stop();
      light();
      talked = Boolean(log.open);
      log.end({ micStarts: starts, micGaps: gaps.n, micGapMs: gaps.ms, voiceStarted: heardOut.started, voiceErrors: heardOut.errors, calls: talk.spend.calls, usd: Math.round(talk.spend.usd * 1e4) / 1e4 });
      redraw();
      sendAll();
      show('', 'answer');
      if (talk.spend.calls) render(`Last ride: ${talk.spend.calls} question${talk.spend.calls === 1 ? '' : 's'} to Claude, ${costSaid(talk.spend.usd)}.`);
    },
  };
}

/**
 * The listening check: a minute of open mic with every line shown and what the coach would do with it. No ride, no
 * key and no call to Claude needed. What was heard goes in the report (talk-log.ts), kept on this phone.
 * */
function setupCheck({ Recognition, coachTalking, onTap, onStart, log, about, onDone, toHear }: {Recognition: Function|null, coachTalking: () => boolean, onTap: () => void, log: TalkLog, about: () => Loose, onDone: () => void, toHear: () => string; onStart?: any }) {
  const el = { btn: $('talk-check'), state: $('talk-check-state'), list: $('talk-check-list') };
  if (Object.values(el).some((e) => !e)) return { stop() {} };
  const echo = new EchoGuard();
  let timer = null;
  let ears = null;
  let n = { heard: 0, passed: 0 };
  const say = (t) => tell(el.state, t);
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
        const j = judge(text, confidence, { echo: echo.isEcho(text) });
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
