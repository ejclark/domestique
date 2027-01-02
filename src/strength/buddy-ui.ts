/**
 * The gym buddy on the page (ADR 0038): the microphone, the voice, the line at the top of the live screen that says
 * where things stand, and the report. The rules are in buddy.ts; the listening is the ride coach's (talk-listen.ts),
 * used as it is. The key is the one saved on the ride page (ADR 0036): never asked for, shown or changed here.
 */
import { Listener } from '../talk-listen.ts';
import { loadClaude } from '../talk-claude.ts';
import { createMind } from './mind.ts';
import { Buddy } from './buddy.ts';
import { BuddyLog } from './buddy-log.ts';
import { WordsOut } from '../words-out.ts';
import { Echo } from './buddy-echo.ts';
import { mountReport } from './buddy-report.ts';
import { ReportOut } from './report-out.ts';
import { gentleOut } from './between.ts';
import { figures } from './in3d.ts';
import { WRAP_LINE } from './buddy-words.ts';
import { micLevel } from './mic-level.ts';
import { framed } from './frame.ts';
import { tried } from './step-back.ts';
import { ALWAYS, micLook } from './mic-look.ts';
import { GOES_UNDER, UP_LINE } from './out-of-sight.ts';

const TICK_MS = 250;
const $ = (id) => document.getElementById(id);

/** On the start screen: is it on, and what is missing. */
export function pickLine({ on, key, ears }: {on: boolean, key: boolean, ears: boolean}) {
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
  lost: "Can't hear a thing. Trying again. Use buttons.",
  unsupported: "This browser can't hear you. Use the buttons.",
};

/** "Catching up" goes away this long after it is over, ms: four words, read from across the room. */
const READ_MS = 1200;
/** How long what is wrong with the microphone stands in words over a set or a rest on a phone, ms. */
const TROUBLE_MS = 9000;

/**
 * Has he had time to read it? Once a workout for each trouble: after that the microphone's own color says it, and no later rest opens with it again.
 * @param seen when each trouble first stood in his sight, this workout @param trouble a key of TROUBLE, or any other state
 * @param sight a set or a rest is on the screen
 */
export function troubleTold(seen: Map<string, number>, trouble: string, sight: boolean, now) {
  if (!TROUBLE[trouble]) return false;
  if (sight && !seen.has(trouble)) seen.set(trouble, now);
  return seen.has(trouble) && now - seen.get(trouble) >= TROUBLE_MS;
}

/** The line beside the microphone: words only when something is wrong or still to be learned; then the last thing heard or said. */
export function liveLine(v, mic, now = Date.now()) {
  if (TROUBLE[mic]) return { state: 'trouble', title: TROUBLE[mic], sub: '' };
  if (mic === 'off' || mic === 'opening') return { state: mic, title: '', sub: '' };
  if (v.wrap && v.rating) return { state: v.state, title: 'How hard, 1 to 10?', sub: 'Say a number, like “seven”' };
  if (v.wrap) return { state: v.state, title: WRAP_LINE, sub: 'Say it, like “the rests are too long”' }; // the summary says the rest: this is the one thing it asks
  const learn = v.first && v.state === 'listening' ? `Say ${ALWAYS.map((w) => `“${w}”`).join(' ')}` : ''; // the few words that always work, by the microphone that hears them
  const about = micLook(v, now).title;
  const title = about || learn;
  const sub = v.state === 'talking' || (v.state === 'listening' && v.saidIsNewer) ? v.said : v.heard ? `“${v.heard}”` : ''; // what it said stays up: a headset on a call may never have played it
  return { state: v.state, title, sub };
}

/**
 * The microphone's switch, as on the ride page (gear.css): filled when on, crossed out in a ring when off, amber when it can't hear;
 * a ring while words come in, dots while the answer is coming. */
export function micSwitch(v, mic, now = Date.now()): {state: 'on'|'off'|'lost', sign: string, label: string} {
  const key = v.room ? ' (M key)' : '';
  if (TROUBLE[mic]) return { state: 'lost', sign: '', label: `The microphone can't hear. Tap to turn it off${key}` };
  if (mic === 'off') return { state: 'off', sign: '', label: `Microphone off. Tap to turn it on${key}` };
  const sign = micLook(v, now).sign || ({ thinking: 'working', talking: 'answering' }[v.state] ?? '');
  return { state: 'on', sign, label: `${mic === 'opening' ? 'Microphone starting' : sign === 'behind' ? 'Microphone catching up' : 'Microphone on'}. Tap to turn it off${key}` };
}

/** In the clock's place while it stands still, waiting for them to set up: the one thing to say. A stopped number reads as a running one. */
export const heldWord = (v) => (!v.waiting ? '' : v.gate ? (v.byTap ? 'Tap “ready”' : 'Say “ready”') : 'Waiting');

/** Over that word: the figure lies under the weights already, and who does as he does has them up before anyone has asked (critics, K-80 and K-81). By voice it is said from there. @param ex the lift that comes */
export const heldOver = (v: {gate?: boolean, byTap?: boolean}, ex?: string) => (v.gate && GOES_UNDER.has(ex) ? v.byTap ? UP_LINE.replace('.', '') : 'In place?' : '');

/** Under the count, once it is through and nobody has said so: the coach says it once, and that is easy to miss. '' while there is nothing to say. */
export const overWord = (v) => (v?.over ? 'Say “done”' : '');

/** Under the rest clock, when it is standing still. */
export function waitLine(v) {
  if (v.gate) return ''; // the one ask is in the clock's place once it waits (heldWord), its button under it
  return v.story ? 'It waits while you talk. Or say “ready”.' : v.waiting ? 'The clock waits while we talk.' : '';
}

/**
 * @param o wanted: is the buddy switched on
 */
export function setupBuddy({ storage, voice, wanted }: {storage: Storage, voice: ReturnType<typeof import('./buddy-voice.ts').createBuddyVoice>, wanted: () => boolean, onTap?: () => void}) {
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null;
  const log = new BuddyLog({ storage, figures });
  const mind = createMind({ storage }); // who thinks for the coach: the lifter's own key, or the laptop this page is served from
  let build = 'dev';
  globalThis.fetch?.('version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.version) build = j.version; }).catch(() => {});
  const words = new WordsOut({ log, kind: 'lift', storage, build: () => build }); // what they say, on its way to their account (ADR 0120)
  const env = () => ({ build, userAgent: globalThis.navigator?.userAgent ?? '', key: loadClaude(storage) });
  const report = new ReportOut({ log, words, env, onNews: () => drawReport() }); // the whole of it, once a workout is over (ADR 0134)
  // on the summary, and again on the start screen, so leaving the summary doesn't lose it
  const draws = ['buddy-report', 'buddy-reports'].map((id) => mountReport($(id), { log, env, sent: () => report.line(), away: () => report.away(), onChange: () => drawReport(), quick: id === 'buddy-report' ? $('sum-copy') : null }));
  const drawReport = () => {
    draws.forEach((d) => d());
  };
  /** All that can go, now. */
  const sendAll = () => Promise.all([words.tick({ all: true }), report.tick({ all: true })]).then((did) => did.some(Boolean));

  let buddy = null;
  let ear = null;
  let timer = null;
  let mic = 'off';
  let micOff = false; // turned off by a tap, for this workout
  const seen = new Map(); // what was wrong with it and when that first stood on the screen, this workout

  /** The coach's last answer, as big as its length allows (strength-wide.css). */
  const drawAnswer = () => {
    const text = buddy?.view().answer ?? '';
    const box = $('coach-said');
    if (!box || (box.hidden === !text && $('coach-said-text').textContent === text)) return;
    box.hidden = !text;
    $('coach-said-text').textContent = text;
    box.dataset.size = text.length <= 70 ? 'l' : text.length <= 150 ? 'm' : 's';
  };

  /** Is what he said still on its way? Once it says so, long enough to be read. */
  let behindTill = -Infinity;
  const behind = () => {
    if (ear?.behind) behindTill = Date.now() + READ_MS;
    return Date.now() < behindTill;
  };

  const drawBar = () => {
    drawAnswer();
    const bar = $('buddy-bar');
    if (!bar) return;
    bar.hidden = !buddy;
    if (!buddy) return;
    const now = buddy.view().deaf ?? mic, view = { ...buddy.view(), behind: behind() };
    const l = liveLine(view, now);
    bar.dataset.state = l.state;
    bar.dataset.told = String(troubleTold(seen, now, ['set', 'rest'].includes(buddy.session.phase), Date.now())); // lift-strip.css
    bar.dataset.below = String(Boolean(l.sub) && l.sub === buddy.view().answer); // the same words are big on the screen, where there is room for them
    const look = micLook(view, Date.now());
    bar.dataset.tell = l.state === 'trouble' || !l.title ? '' : look.title ? 'heard' : buddy.view().first ? 'learn' : ''; // what became of a line stays in sight in a set too (lift-mic.css)
    bar.dataset.talk = String(l.state !== 'trouble' && Boolean(look.whole));
    $('buddy-state').textContent = l.title;
    $('buddy-words').textContent = l.sub;
    const b = $('buddy-mic');
    const wrap = buddy.mode === 'wrap' && !framed(); // after the workout it ends the talk, in a word; in the big screen's frame the microphone keeps its face (lift-frame.css)
    b.textContent = wrap ? WRAP_NO : '';
    b.className = wrap ? '' : 'gear-sw st-mic';
    const m = micSwitch(view, now);
    b.dataset.state = m.state;
    b.dataset.sign = m.sign;
    b.title = wrap ? '' : m.label;
    b.setAttribute('aria-label', wrap ? WRAP_NO : m.label);
    $('buddy-hears').dataset.moving = String(m.state === 'on' && look.moving);
    $('buddy-hears').dataset.behind = String(m.state === 'on' && look.sign === 'behind');
    const live = !wrap && ['set', 'rest', 'ready', 'checkin'].includes(buddy.session.phase);
    $('buddy-hears').hidden = !live;
    const off = m.state !== 'on' || now !== 'listening';
    $('buddy-hears').dataset.off = String(off);
  };

  const close = () => {
    clearInterval(timer);
    ear?.stop();
    ear = null;
    mic = 'off';
    buddy = null;
    sendAll().then(() => drawReport());
    drawBar();
    drawReport();
  };

  let before = 0; // sounds the listeners before this one heard, this workout
  const ears = {
    sounds: () => before + (ear ? ear.ears.sound + ear.ears.speech : 0),
    /** Its level, and it listens anew where that is dead. Where nothing tells, only once it is known to be lost: a word said in the third of a second between is gone, and he has just been asked for one. */
    async tryAgain(lost: boolean) {
      const level = await micLevel();
      if (level === 'dead' || (lost && level === 'unknown')) ear?.anew();
      log.add('mic', { state: `quiet: ${level}` });
      return level;
    },
  };

  const beat = () => {
    buddy?.tick();
    drawBar();
  };

  const openEar = () => {
    const mine = buddy;
    before = ears.sounds();
    mic = 'opening';
    ear = new Listener({
      Recognition,
      tends: !/Android|iPhone|iPad/i.test(globalThis.navigator?.userAgent ?? ''),
      onWords: (text) => buddy === mine && mine.words(text), // as they come in, so it stops talking at the first ones
      coachTalking: () => voice.active(),
      onHeard: (text, conf, over, when) => {
        if (buddy !== mine) return;
        mine.heard(text, conf, over, when);
        beat(); // its answer and the screen don't wait for the clock's next beat
      },
      ends: (text) => (buddy === mine ? mine.endsAfter(text) : null), // an order doesn't wait as long for more as a story does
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
    if (document.visibilityState !== 'visible') { sendAll(); return void (hiddenAt = Date.now()); }
    report.tick().then((did) => did && drawReport()); // signed in meanwhile, on another page or in another tab
    const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
    hiddenAt = null;
    if (!buddy || micOff || (mic === 'listening' && away < 2000)) return;
    ear?.stop();
    openEar();
    drawBar();
  });

  const reportsGo = (n?) => report.tick({ all: true }).then((did) => (n || did) && drawReport()); // from before the page closed, or with no signal then
  reportsGo();
  words.back().then(reportsGo); // and what the record had lost
  globalThis.addEventListener?.('online', () => sendAll().then((n) => n && drawReport()));

  globalThis.addEventListener?.('pageshow', (e) => { if (e.persisted) sendAll().then(() => drawReport()); }); // back from signing in

  $('coach-said')?.addEventListener('click', () => buddy?.repeat());
  $('buddy-mic')?.addEventListener('click', () => {
    if (!buddy) return;
    if (buddy.mode === 'wrap') return buddy.stop();
    micOff = !micOff;
    seen.clear(); // they touched it: what is wrong is said again
    if (micOff) {
      ear?.stop();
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
    /** On, and hearing nothing (deaf.ts)? */
    deaf: () => Boolean(buddy?.deaf.why),
    /** "Set done" or "I'm ready" was pressed. */
    byHand: () => buddy?.byHand(),
    /** Is the microphone open and turning speech into words? */
    hears: () => Boolean(buddy) && mic === 'listening' && !buddy.deaf.why,
    drawReport,
    words,
    /** What they have said about the app in this workout, to go with its report. @returns {number} */
    log,
    /** From the Start tap. @param o again: carry on a workout the page closed on @returns false: off, or nothing to listen with */
    start({ session, name, kit, play, onStart, preflight = '', again = null, ...hooks }: {session: Loose, name: string, kit: Loose, play: Function, onStart: Function, preflight?: string, again?: {brief: Loose|null}|null}): boolean {
      if (buddy) close();
      if (!wanted() || !Recognition) return false;
      micOff = false;
      seen.clear();
      log.begin({ name, build });
      log.gentle = () => gentleOut(session);
      buddy = new Buddy({ session, name, kit, voice, echo: new Echo(), log, getKey: mind.key, ask: mind.ask, room: mind.by === 'laptop', play, onStart, onStop: close, preflight, ears, ...hooks });
      if (again) buddy.again(again.brief);
      else buddy.intro();
      openEar();
      clearInterval(timer);
      timer = setInterval(() => {
        beat();
        words.tick().then((n) => n && drawReport());
      }, TICK_MS);
      drawBar();
      return true;
    },
    events: (evs) => buddy?.events(evs),
    /** Say what a tap led to. */
    say: (line) => buddy?.reply(line, { passing: true }),
    /** The question about what hurts, tapped along: its next line, and then the first lift. */
    ownWords: (line) => buddy?.ownWords(line),
    /** An answer to the coach's open question, by tap (buddy-asks.ts). @returns taken */
    tapped: (id): boolean => (buddy ? tried(buddy.session, () => buddy.tapped(id)) : false),
    /** One step back, by tap; false: there was none. */
    back: () => { if (buddy && voice.active()) buddy.cutOff(); return Boolean(buddy?.back()); },
    askAgain: () => buddy?.askAgain() ?? false,
    /** "End here?" is up by tap: a spoken yes or no counts for it too. */
    askEnd: () => { if (buddy && voice.active()) buddy.cutOff(); buddy?.askEnd(); },
    hurtDone: (go) => buddy?.hurtDone(go),
    /** What they usually lift, by tap: the line they could have said ("bench press 40, row 35"), so both ways end the same. */
    usual(line: string) {
      if (voice.active()) buddy?.cutOff();
      return buddy?.checked(line, true) ?? false;
    },
    tell: (line) => buddy?.tell(line),
    /** A line of a lesson, in step with its picture (lesson/live.ts). @param own never written down @param first before what else is waiting */
    teach: (line: string, own: boolean = false, first: boolean = false) => buddy?.queue[first ? 'unshift' : 'push']({ line: () => line, kind: 'cue', own, ok: () => true }),
    /** A question that is heard and drawn the way the one about what hurts is. */
    asks: (q) => { if (buddy) { buddy.hurt = q; buddy.ownWords(q.line()); if (buddy.rest) buddy.rest.askAt = buddy.tank = null; } }, // one question a rest
    /** Nothing being said, about to be said, or heard? */
    free: () => !buddy || buddy.idle(Date.now()),
    /** Skip this lift, by tap, during a rest: the next one is named, and waits for them. */
    skipLift: (ex) => buddy && tried(buddy.session, () => buddy.skipLift(ex, true)),
    lowers: () => Boolean(buddy && tried(buddy.session, () => buddy.lowers())),
    swapLift: () => Boolean(buddy && tried(buddy.session, () => buddy.swapLift())),
    stand: () => (buddy ? buddy.stand() : false),
    more: () => buddy?.more(),
    holdsCount: (t) => Boolean(buddy?.holdsCount(t)),
    /** The workout is about to be saved. */
    closing: () => buddy?.closing(),
    /** The workout is over and its summary is showing. */
    finished: (line: string, how, bye) => { buddy?.finished(line, how, bye); drawBar(); report.ended().then(() => drawReport()); },
    /** The count on a lift where the screen is out of sight: its word, and the end nobody has answered. */
    beat: (word) => buddy?.beat(word),
    countedOut: () => buddy?.countedOut(),
    after: (lines) => buddy?.after(lines),
    /** "Not sure", by tap, to what they usually lift. */
    unsure: () => buddy?.checked('not sure'),
    view: () => buddy?.view() ?? null,
    /** Leaving the summary: stop listening, keep what was said. */
    stop: () => buddy?.stop(),
  };
}
