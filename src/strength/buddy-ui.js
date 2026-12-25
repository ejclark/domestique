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
import { Echo } from './buddy-echo.js';
import { mountReport } from './buddy-report.js';

const TICK_MS = 250;
const $ = (id) => document.getElementById(id);

/** On the start screen: is it on, and what is missing. @param {{on: boolean, key: boolean, ears: boolean}} o */
export function pickLine({ on, key, ears }) {
  if (!ears) return { title: "Gym buddy can't listen here", sub: 'This browser has no speech recognition. Chrome on your phone does.', tone: 'off' };
  if (!on) return { title: 'Gym buddy off', sub: 'Buttons only. Tap to turn the buddy on.', tone: 'off' };
  if (!key) return { title: 'Gym buddy on, but it can\'t chat', sub: "No Claude key on this phone. It still runs your sets and keeps your feedback. Add the key on the ride page: Preflight, Coach's voice.", tone: 'warn' };
  return { title: 'Gym buddy on', sub: 'Mic on when you start. It talks between sets, you can talk over it. Tap to turn off.', tone: 'on' };
}

const TROUBLE = {
  blocked: 'Mic blocked. Allow it for this page in Chrome. The buttons still work.',
  'no-mic': "Chrome can't get the mic. A call or another app may have it. The buttons still work.",
  offline: 'No signal to turn speech into words. Still trying.',
  unsupported: "This browser can't turn speech into words. Use the buttons.",
};

/** The line at the top of the live screen: a word for the state, then the last thing heard or said. */
export function liveLine(v, mic) {
  if (TROUBLE[mic]) return { state: 'trouble', title: TROUBLE[mic], sub: '' };
  if (mic === 'off') return { state: 'off', title: v.named ? 'Mic off · M key: on' : 'Mic off', sub: '' };
  if (mic === 'opening') return { state: 'opening', title: 'Mic starting…', sub: '' };
  const idle = v.named ? 'Say “coach” first · M key: mic off' : 'Mic on: just talk';
  const title = { feedback: `Writing it all down · ${v.words} word${v.words === 1 ? '' : 's'}`, hearing: 'Listening to you…', thinking: 'Thinking…', talking: 'Buddy', listening: idle }[v.state] ?? idle;
  const sub = v.state === 'talking' || (v.state === 'listening' && v.saidIsNewer) ? v.said : v.heard ? `“${v.heard}”` : ''; // what it said stays up: a headset on a call may never have played it
  return { state: v.state, title, sub };
}

/** Under the rest clock, when it is standing still. */
export function waitLine(v) {
  const say = v.named ? 'coach, ' : '';
  if (v.paused) return `Paused. Say “${say}carry on” when you are ready.`;
  if (v.gate) return v.waiting ? `Waiting for you. Say “${say}ready” when you are set up.` : `New lift. Take your time: press I'm ready, or say “${say}ready”.`;
  return v.waiting ? 'The clock waits while we talk.' : '';
}

/**
 * @param {{storage: Storage, voice: ReturnType<import('./buddy-voice.js').createBuddyVoice>, wanted: () => boolean, onTap?: () => void}} o wanted: is the buddy switched on
 */
export function setupBuddy({ storage, voice, wanted }) {
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null;
  const log = new BuddyLog({ storage });
  const mind = createMind({ storage }); // who thinks for the coach: the lifter's own key, or the laptop this page is served from
  let build = 'dev';
  globalThis.fetch?.('version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.version) build = j.version; }).catch(() => {});
  const env = () => ({ build, userAgent: globalThis.navigator?.userAgent ?? '', key: loadClaude(storage) });
  // on the summary, and again on the start screen, so leaving the summary doesn't lose it
  const draws = ['buddy-report', 'buddy-reports'].map((id) => mountReport($(id), { log, env, onChange: () => drawReport() }));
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
    const l = liveLine(buddy.view(), mic);
    bar.dataset.state = l.state;
    bar.dataset.below = String(Boolean(l.sub) && l.sub === buddy.view().answer); // the same words are big on the screen, where there is room for them
    $('buddy-state').textContent = l.title;
    $('buddy-words').textContent = l.sub;
    $('buddy-mic').textContent = buddy.mode === 'wrap' ? 'Stop' : micOff ? 'Mic on' : 'Mic off';
  };

  const close = () => {
    clearInterval(timer);
    ear?.stop();
    ear = null;
    mic = 'off';
    buddy = null;
    drawBar();
    drawReport();
  };

  const openEar = () => {
    const mine = buddy;
    mic = 'opening';
    ear = new Listener({
      Recognition,
      onWords: (text) => buddy === mine && mine.words(text), // as they come in, so it stops talking at the first ones
      coachTalking: () => voice.active(),
      onHeard: (text, conf, over) => buddy === mine && mine.heard(text, conf, over),
      onState: (s) => {
        if (buddy !== mine) return;
        if (s !== mic) log.add('mic', { state: s });
        mic = s;
        mine.mic(s);
      },
    });
    ear.start();
  };

  // Back from a message or a call: the phone may have closed the microphone and said nothing, or said it is blocked
  let hiddenAt = null;
  globalThis.document?.addEventListener?.('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return void (hiddenAt = Date.now());
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    if (!buddy || micOff || (mic === 'listening' && away < 2000)) return;
    ear?.stop();
    openEar();
    drawBar();
  });

  $('coach-said')?.addEventListener('click', () => buddy?.repeat());
  $('buddy-mic')?.addEventListener('click', () => {
    if (!buddy) return;
    if (buddy.mode === 'wrap') return buddy.stop();
    micOff = !micOff;
    if (micOff) {
      ear?.stop();
      mic = 'off';
      buddy.mic('blocked'); // no gates while nobody can answer
      buddy.queue = [];
    } else openEar();
    drawBar();
  });

  return {
    /** Can it run here at all? */
    ears: Boolean(Recognition),
    /** What to say to it: on the laptop, with its name first. @param {string} word */
    word: (word) => (mind.by === 'laptop' ? `coach, ${word}` : word),
    key: () => Boolean(mind.key()),
    active: () => Boolean(buddy),
    drawReport,
    /** From the Start tap. @param {{session: object, name: string, kit: object, play: Function, onStart: Function, preflight?: string, again?: {paused: object|null, calm?: boolean}|null}} o again: carry on a workout the page closed on, paused as it was @returns {boolean} false: off, or nothing to listen with */
    start({ session, name, kit, play, onStart, preflight = '', again = null, ...hooks }) {
      if (buddy) close();
      if (!wanted() || !Recognition) return false;
      micOff = false;
      log.begin({ name, build });
      buddy = new Buddy({ session, name, kit, voice, echo: new Echo(), log, getKey: mind.key, ask: mind.ask, named: mind.by === 'laptop', play, onStart, onStop: close, preflight, ...hooks });
      if (again) buddy.again(again.paused, again.calm, again.brief);
      else buddy.intro();
      openEar();
      clearInterval(timer);
      timer = setInterval(() => {
        buddy?.tick();
        drawBar();
        if ((log.workouts.at(-1)?.feedback.length ?? 0) !== counted) drawReport();
      }, TICK_MS);
      drawBar();
      return true;
    },
    events: (evs) => buddy?.events(evs),
    tell: (line) => buddy?.tell(line),
    /** Skip this lift, by tap, during a rest: the next one is named, and waits for them. */
    skipLift: (ex) => buddy?.skipLift(ex, true),
    /** The workout is over and its summary is showing. @param {string} line */
    finished: (line) => { buddy?.finished(line); drawBar(); },
    view: () => buddy?.view() ?? null,
    /** Paused because something hurt, and which lift; kept with an open workout. */
    paused: () => buddy?.paused ?? null,
    /** Leaving the summary: stop listening, keep what was said. */
    stop: () => buddy?.stop(),
  };
}
