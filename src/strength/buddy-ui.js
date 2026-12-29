/**
 * The gym buddy on the page (ADR 0038): the microphone, the voice, the line at the top of the live screen that says
 * where things stand, and the report. The rules are in buddy.js; the listening is the ride coach's (talk-listen.js),
 * used as it is. The key is the one saved on the ride page (ADR 0036): never asked for, shown or changed here.
 */
import { Listener } from '../talk-listen.js';
import { loadClaude } from '../talk-claude.js';
import { createMind } from './mind.js';
import { Buddy } from './buddy.js';
import { BuddyLog } from './buddy-log.js';
import { Remarks } from './send-remarks.js';
import { Echo } from './buddy-echo.js';
import { mountReport } from './buddy-report.js';
import { figures } from './in3d.js';
import { WRAP_LINE } from './buddy-words.js';
import { framed } from './frame.js';
import { tried } from './step-back.js';
import { FOUR, micLook } from './mic-look.js';
import { GOES_UNDER, UP_LINE } from './out-of-sight.js';
import { onlyTheirs } from './whose-line.js';

const TICK_MS = 250;
const $ = (id) => document.getElementById(id);

/** On the start screen: is it on, and what is missing. @param {{on: boolean, key: boolean, ears: boolean}} o */
export function pickLine({ on, key, ears }) {
  if (!ears) return { title: "Gym buddy can't listen here", sub: 'This browser cannot turn speech into words. Chrome can. The buttons work.', tone: 'off' };
  if (!on) return { title: 'Gym buddy off', sub: 'Buttons only. Tap to turn on.', tone: 'off' };
  if (!key) return { title: "Gym buddy can't chat", sub: "Add the Claude key: ride page, Preflight, Coach's voice.", tone: 'warn' };
  return { title: 'Gym buddy on', sub: 'Runs your sets by voice. Tap to turn off.', tone: 'on' };
}

/** After the workout the coach asks what should change: the button that says nothing should. */
const WRAP_NO = 'Nothing';

/** What is wrong with the microphone, in the two short lines beside it (46 letters at most): the buttons are up by then, so no word about them where they work. */
export const TROUBLE = {
  blocked: 'Mic blocked. Allow it for this page in Chrome.',
  'no-mic': "Chrome can't get the mic. Is a call using it?",
  offline: "No internet: I can't hear you. Still trying.",
  quiet: "Can't hear you. Check Chrome's microphone.",
  unsupported: "This browser can't hear you. Use the buttons.",
};

/** The line beside the microphone: words only when something is wrong, being written down or still to be learned; then the last thing heard or said. */
export function liveLine(v, mic, now = Date.now()) {
  if (TROUBLE[mic]) return { state: 'trouble', title: TROUBLE[mic], sub: '' };
  if (mic === 'off' || mic === 'opening') return { state: mic, title: '', sub: '' };
  if (v.wrap && v.rating && v.state !== 'feedback') return { state: v.state, title: 'How hard, 1 to 10?', sub: 'Say a number, like “seven”' };
  if (v.wrap && v.state !== 'feedback') return { state: v.state, title: WRAP_LINE, sub: 'Say it, like “the rests are too long”' }; // the summary says the rest: this is the one thing it asks
  const learn = v.first && v.state === 'listening' ? `Say ${FOUR.map((w) => `“${w}”`).join(' ')}` : ''; // the few words that always work, by the microphone that hears them
  const about = micLook(v, now).title;
  const title = about ? about : v.state === 'feedback' ? `Writing it all down · ${v.words} word${v.words === 1 ? '' : 's'}` : learn;
  const sub = v.state === 'talking' || (v.state === 'listening' && v.saidIsNewer) ? v.said : v.heard ? `“${v.heard}”` : ''; // what it said stays up: a headset on a call may never have played it
  return { state: v.state, title, sub };
}

/**
 * The microphone's switch, as on the ride page (gear.css): filled when on, crossed out in a ring when off, amber when it can't hear;
 * a ring while words come in, dots while the answer is coming. @returns {{state: 'on'|'off'|'lost', sign: string, label: string}}
 */
export function micSwitch(v, mic, now = Date.now()) {
  const key = v.room ? ' (M key)' : '';
  if (TROUBLE[mic]) return { state: 'lost', sign: '', label: `The microphone can't hear. Tap to turn it off${key}` };
  if (mic === 'off') return { state: 'off', sign: '', label: `Microphone off. Tap to turn it on${key}` };
  const sign = micLook(v, now).sign || ({ feedback: 'you', thinking: 'working', talking: 'answering' }[v.state] ?? '');
  return { state: 'on', sign, label: `${mic === 'opening' ? 'Microphone starting' : 'Microphone on'}. Tap to turn it off${key}` };
}

/** In the clock's place while it stands still, waiting for them to set up: the one thing to say. A stopped number reads as a running one. */
export const heldWord = (v) => (v.paused ? 'Paused' : !v.waiting ? '' : v.gate ? (v.byTap ? 'Tap “ready”' : 'Say “ready”') : 'Waiting');

/** Over that word: the figure lies under the weights already, and who does as he does has them up before anyone has asked (critics, K-80 and K-81). @param {{paused?: boolean, gate?: boolean}} v @param {string} [ex] the lift that comes */
export const heldOver = (v, ex) => (v.gate && !v.paused && GOES_UNDER.has(ex) ? UP_LINE.replace('.', '') : '');

/** Under the count, once it is through and nobody has said so: the coach says it once, and that is easy to miss. '' while there is nothing to say. */
export const overWord = (v) => (v?.over ? 'Say “done”' : '');

/** Under the rest clock, when it is standing still. */
export function waitLine(v) {
  if (v.paused) return 'Paused. Say “carry on” when you are ready.';
  if (v.gate) return ''; // the one ask is in the clock's place once it waits (heldWord), its button under it
  return v.waiting ? 'The clock waits while we talk.' : '';
}

/**
 * @param {{storage: Storage, voice: ReturnType<import('./buddy-voice.js').createBuddyVoice>, wanted: () => boolean, onTap?: () => void}} o wanted: is the buddy switched on
 */
export function setupBuddy({ storage, voice, wanted }) {
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null;
  const log = new BuddyLog({ storage, figures });
  const mind = createMind({ storage }); // who thinks for the coach: the lifter's own key, or the laptop this page is served from
  let build = 'dev';
  globalThis.fetch?.('version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.version) build = j.version; }).catch(() => {});
  const remarks = new Remarks({ log, storage, build: () => build }); // what they say about the app, on its way (ADR 0116)
  const env = () => ({ build, userAgent: globalThis.navigator?.userAgent ?? '', key: loadClaude(storage) });
  // on the summary, and again on the start screen, so leaving the summary doesn't lose it
  const draws = ['buddy-report', 'buddy-reports'].map((id) => mountReport($(id), { log, env, sent: () => remarks.line(), onChange: () => drawReport(), quick: id === 'buddy-report' ? $('sum-copy') : null }));
  let counted = 0; // pieces of feedback on screen
  const drawReport = () => {
    counted = log.workouts.at(-1)?.feedback.length ?? 0;
    draws.forEach((d) => d());
  };

  let buddy = null;
  let ear = null;
  let timer = null;
  let mic = 'off';
  let micOff = false; // turned off by a tap, for this workout

  /** The coach's last answer, as big as its length allows (strength-wide.css). */
  const drawAnswer = () => {
    const text = buddy?.view().answer ?? '';
    const box = $('coach-said');
    if (!box || (box.hidden === !text && $('coach-said-text').textContent === text)) return;
    box.hidden = !text;
    $('coach-said-text').textContent = text;
    box.dataset.size = text.length <= 70 ? 'l' : text.length <= 150 ? 'm' : 's';
  };

  const drawBar = () => {
    drawAnswer();
    const bar = $('buddy-bar');
    if (!bar) return;
    bar.hidden = !buddy;
    if (!buddy) return;
    const now = buddy.view().deaf ?? mic;
    const l = liveLine(buddy.view(), now);
    bar.dataset.state = l.state;
    bar.dataset.below = String(Boolean(l.sub) && l.sub === buddy.view().answer); // the same words are big on the screen, where there is room for them
    const look = micLook(buddy.view(), Date.now());
    bar.dataset.tell = l.state === 'trouble' || !l.title ? '' : look.title ? 'heard' : buddy.view().first ? 'learn' : ''; // what became of a line stays in sight in a set too (lift-mic.css)
    $('buddy-state').textContent = l.title;
    $('buddy-words').textContent = l.sub;
    const b = $('buddy-mic');
    const wrap = buddy.mode === 'wrap' && !framed(); // after the workout it ends the talk, in a word; in the big screen's frame the microphone keeps its face (lift-frame.css)
    b.textContent = wrap ? WRAP_NO : '';
    b.className = wrap ? '' : 'gear-sw st-mic';
    const m = micSwitch(buddy.view(), now);
    b.dataset.state = m.state;
    b.dataset.sign = m.sign;
    b.title = wrap ? '' : m.label;
    b.setAttribute('aria-label', wrap ? WRAP_NO : m.label);
    $('buddy-hears').dataset.moving = String(m.state === 'on' && look.moving);
    const live = !wrap && ['set', 'rest', 'ready', 'checkin'].includes(buddy.session.phase);
    $('buddy-hears').hidden = $('buddy-note').hidden = !live;
    const off = m.state !== 'on' || now !== 'listening';
    $('buddy-hears').dataset.off = String(off);
    $('buddy-note').dataset.off = String(off || buddy.view().note !== null); // nothing to write down what is said, no button for it; its room stays, so the microphone never moves
    $('buddy-note').disabled = off || buddy.view().note !== null;
    $('buddy-note').setAttribute('aria-pressed', String(buddy.view().note !== null));
  };

  const close = () => {
    clearInterval(timer);
    ear?.stop();
    ear = null;
    globalThis.domestiqueWhose?.()?.close();
    mic = 'off';
    buddy = null;
    remarks.tick({ all: true }).then(() => drawReport());
    drawBar();
    drawReport();
  };

  const openEar = () => {
    const mine = buddy;
    mic = 'opening';
    const whose = globalThis.domestiqueWhose?.() ?? null; // the laptop's own server puts it there, once they gave it their voice (tools/local/whose, ADR 0119); nowhere else
    ear = new Listener({
      ...onlyTheirs(whose, {
        Recognition,
        words: (text) => buddy === mine && mine.words(text), // as they come in, so it stops talking at the first ones
        heard: (text, conf, over) => buddy === mine && mine.heard(text, conf, over),
        other: () => log.add('heard', { act: 'another voice' }), // that there was one, not what it said
      }),
      coachTalking: () => voice.active(),
      onState: (s) => {
        if (buddy !== mine) return;
        if (s !== mic) log.add('mic', { state: s });
        mic = s;
        mine.mic(s);
      },
    });
    if (whose) whose.open().catch(() => {}).then(() => buddy === mine && mic === 'opening' && ear.start()); // no sound to share: Chrome listens by itself, and every line counts
    else ear.start();
  };

  // Back from a message or a call: the phone may have closed the microphone and said nothing, or said it is blocked
  let hiddenAt = null;
  globalThis.document?.addEventListener?.('visibilitychange', () => {
    if (document.visibilityState !== 'visible') { remarks.tick({ all: true }); return void (hiddenAt = Date.now()); }
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    if (!buddy || micOff || (mic === 'listening' && away < 2000)) return;
    ear?.stop();
    openEar();
    drawBar();
  });

  remarks.tick({ all: true }).then((n) => n && drawReport()); // said before the page closed, or with no signal then
  globalThis.addEventListener?.('online', () => remarks.tick({ all: true }).then((n) => n && drawReport()));

  $('coach-said')?.addEventListener('click', () => buddy?.repeat());
  $('buddy-note')?.addEventListener('click', () => { if (buddy && !buddy.endNote()) buddy.startNote(); drawBar(); }); // the word "note", by tap
  $('buddy-mic')?.addEventListener('click', () => {
    if (!buddy) return;
    if (buddy.mode === 'wrap') return buddy.stop();
    micOff = !micOff;
    if (micOff) {
      ear?.stop();
      globalThis.domestiqueWhose?.()?.close();
      mic = 'off';
      buddy.mic('off'); // what waits for "ready" goes on waiting, for the button now: a tap here never starts a set
      buddy.queue = [];
    } else openEar();
    drawBar();
  });

  return {
    /** Can it run here at all? */
    ears: Boolean(Recognition),
    key: () => Boolean(mind.key()),
    active: () => Boolean(buddy),
    /** On, and hearing nothing (deaf.js)? */
    deaf: () => Boolean(buddy?.deaf.why),
    /** Is the microphone open and turning speech into words? */
    hears: () => Boolean(buddy) && mic === 'listening' && !buddy.deaf.why,
    drawReport,
    remarks,
    /** What they have said about the app in this workout, to go with its report. @returns {number} */
    notes: () => log.workouts.at(-1)?.feedback.length ?? 0,
    log,
    /** From the Start tap. @param {{session: object, name: string, kit: object, play: Function, onStart: Function, preflight?: string, again?: {paused: object|null, calm?: boolean}|null}} o again: carry on a workout the page closed on, paused as it was @returns {boolean} false: off, or nothing to listen with */
    start({ session, name, kit, play, onStart, preflight = '', again = null, ...hooks }) {
      if (buddy) close();
      if (!wanted() || !Recognition) return false;
      micOff = false;
      log.begin({ name, build });
      buddy = new Buddy({ session, name, kit, voice, echo: new Echo(), log, getKey: mind.key, ask: mind.ask, room: mind.by === 'laptop', play, onStart, onStop: close, preflight, ...hooks });
      if (again) buddy.again(again.paused, again.calm, again.brief);
      else buddy.intro();
      openEar();
      clearInterval(timer);
      timer = setInterval(() => {
        buddy?.tick();
        remarks.tick();
        drawBar();
        if ((log.workouts.at(-1)?.feedback.length ?? 0) !== counted) drawReport();
      }, TICK_MS);
      drawBar();
      return true;
    },
    events: (evs) => buddy?.events(evs),
    /** Say what a tap led to. */
    say: (line) => buddy?.reply(line, { passing: true }),
    /** The question about what hurts, tapped along: its next line, and then the first lift. */
    ownWords: (line) => buddy?.ownWords(line),
    /** An answer to the coach's open question, by tap (buddy-asks.js). @returns {boolean} taken */
    tapped: (id) => (buddy ? tried(buddy.session, () => buddy.tapped(id)) : false),
    /** One step back, by tap; false: there was none. */
    back: () => { if (buddy && voice.active()) buddy.cutOff(); return Boolean(buddy?.back()); },
    /** "Done", by tap, to an open note. @returns {boolean} there was one */
    noteDone: () => buddy?.endNote() ?? false,
    /** "Yes, stop the set", under "Did something hurt?" @returns {boolean} false: nobody asked */
    yesHurt: () => buddy?.yesHurt() ?? false,
    askAgain: () => buddy?.askAgain() ?? false,
    /** "End here?" is up by tap: a spoken yes or no counts for it too. */
    askEnd: () => { if (buddy && voice.active()) buddy.cutOff(); buddy?.askEnd(); },
    hurtDone: (go) => buddy?.hurtDone(go),
    /** What they usually lift, by tap: the line they could have said ("bench press 40, row 35"), so both ways end the same. @param {string} line */
    usual(line) {
      if (voice.active()) buddy?.cutOff();
      return buddy?.checked(line, true) ?? false;
    },
    tell: (line) => buddy?.tell(line),
    /** A line of a lesson, in step with its picture (lesson/live.js). @param {string} line @param {boolean} [own] never written down @param {boolean} [first] before what else is waiting */
    teach: (line, own = false, first = false) => buddy?.queue[first ? 'unshift' : 'push']({ line: () => line, kind: 'cue', own, ok: () => true }),
    /** A question that is heard and drawn the way the one about what hurts is. */
    asks: (q) => { if (buddy) { buddy.hurt = q; buddy.ownWords(q.line()); if (buddy.rest) buddy.rest.askAt = buddy.tank = null; } }, // one question a rest
    /** Nothing being said, about to be said, or heard? */
    free: () => !buddy || buddy.idle(Date.now()),
    /** Skip this lift, by tap, during a rest: the next one is named, and waits for them. */
    skipLift: (ex) => buddy && tried(buddy.session, () => buddy.skipLift(ex, true)),
    swapLift: () => Boolean(buddy && tried(buddy.session, () => buddy.swapLift())),
    /** "I'm ready", by tap: set up, with rest still to run (Buddy.setUp). @returns {boolean} handled */
    setUp: () => (buddy ? tried(buddy.session, () => buddy.setUp()) : false),
    /** The workout is about to be saved. */
    closing: () => buddy?.closing(),
    /** The workout is over and its summary is showing. @param {string} line */
    finished: (line, how, bye) => { buddy?.finished(line, how, bye); drawBar(); },
    /** The count on a lift where the screen is out of sight: its word, and the end nobody has answered. */
    beat: (word) => buddy?.beat(word),
    countedOut: () => buddy?.countedOut(),
    after: (lines) => buddy?.after(lines),
    /** "Not sure", by tap, to what they usually lift. */
    unsure: () => buddy?.checked('not sure'),
    view: () => buddy?.view() ?? null,
    /** Paused because something hurt, and which lift; kept with an open workout. */
    paused: () => buddy?.paused ?? null,
    /** Leaving the summary: stop listening, keep what was said. */
    stop: () => buddy?.stop(),
  };
}
