/**
 * What the rider said, and what the coach answers from the ride's own numbers (ADR 0036). Questions the ride can
 * answer (power, zone, how long you can hold it, heart rate, time left, what's next) are answered at once, on the
 * phone, and cost nothing; the rest go to Claude (talk-session.js). Pure: no DOM, no network.
 */
import { sustain } from './power-view.js';
import { POWER_ZONES, HR_ZONES, zoneIndex } from './zones.js';
import { bandOf, stepName } from './plan.js';
import { split, joinedIn } from './two-voices.js';

/** Sounds and fillers that aren't words for the coach. */
const FILLER = new Set(['uh', 'um', 'hmm', 'hm', 'mm', 'mhm', 'ah', 'oh', 'ha', 'huh', 'ugh', 'er', 'eh', 'phew', 'woo', 'whoo', 'shh']);

/** Under this the recogniser is guessing. 0 means "not given" on Android, so it isn't held against a line. */
export const MIN_CONFIDENCE = 0.45;


/** Lower case, no punctuation or apostrophes, fillers dropped. @param {string} text */
export function normal(text) {
  return String(text ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9% ]+/g, ' ').split(/\s+/).filter((w) => w && !FILLER.has(w)).join(' ');
}

/** Words, or just breathing, wind and scraps? @param {string} text @param {number} [confidence] */
export function isDialogue(text, confidence) {
  if (confidence > 0 && confidence < MIN_CONFIDENCE) return false;
  const words = normal(text).split(' ').filter((w) => w.length > 1);
  return words.length > 0 && !(words.length > 1 && new Set(words).size === 1);
}

/** Politeness and the coach's name around a question. */
export const strip = (t) => t.replace(/^((hey|ok|okay|so|and|well|yeah|coach|domestique|please|can you|could you|tell me|give me|show me|let me know) )+/, '').replace(/( (please|coach|right now|now|again|currently|at the moment))+$/, '');
/** Starts like a question about me or the ride. */
const ASK = /^(whats|what is|what are|hows|how is|how much|how many|how fast|check|say|read)\b/;
const METRIC = [
  ['average', /\b(average|avg)\b/],
  ['cadence', /\b(cadence|rpm)\b/],
  ['hr', /\b(heart ?rate|pulse|bpm|beats)\b/],
  ['power', /\b(power|watts?|wattage)\b/],
];
/** A bare metric as a whole line ("power", "power update") is a question too. */
const BARE = { power: /^(my )?(power|watts?|wattage|power update|power check)$/, hr: /^(my )?(heart ?rate|pulse)( update| check)?$/, cadence: /^(my )?(cadence|rpm)( update| check)?$/, average: /^(my )?(average|average power|average watts)$/, zone: /^(my )?(zone|power zone)$/, status: /^(an? |the )?(update|status|status update|quick update)$/, left: /^time (left|remaining)$/ };

/**
 * The question a line asks, or null when it isn't one the ride answers. Asks only: an instructor saying "add some
 * power" or "take it to zone four" is not a question, so it sets nothing off.
 * @param {string} text
 * @returns {string|null} power, zone, hold, hr, cadence, average, left, next, target, status, hello, quiet (hush the voice), deaf (the mic off), unwell
 */
export function understand(text) {
  const n = normal(text);
  const t = strip(n);
  if (!t) return null;
  if (/\b(my chest (hurts|is tight|feels tight)|i (have|got|am having|feel) (some )?chest pain|(i|im) (feel |feeling |getting |am |really |very |so |pretty |kind of |a bit |a little |quite |just )*(dizzy|faint|lightheaded|light headed)|i (think i )?(might|may|am going to|m going to) (faint|pass out)|im going to (faint|pass out)|i cant breathe)\b/.test(n)) return 'unwell';
  if (/^(be |stay |go )?(quiet|silent)$|^(hush|mute|shush|shut up|silence|voice off|no more talking|less talking)$|^stop (the )?(talking|speaking|voice|coaching)( to me)?$|^turn (the|your) voice off$|^turn off (the|your) voice$|^dont (talk|speak)( to me)?$|\bcant hear (my|the) (instructor|coach|teacher|class|music)\b/.test(t)) return 'quiet';
  if (/^(stop listening|(turn the )?(mic|microphone) off)$/.test(t)) return 'deaf';
  if (/^((hello|hi|hey|ok|okay|coach|domestique) )*((can|do) you (still )?hear me|are you (still )?(there|listening|hearing me)|(you )?still there|i (still )?cant hear (you|anything))$/.test(n)) return 'hello';
  if (/^how long (can|could|will|would|do|am) i\b.*\b(hold|keep|sustain|last|go|maintain)\b|^can i (hold|keep|sustain) this\b/.test(t)) return /\d/.test(t) ? null : 'hold'; // "hold 180 watts" isn't about the power right now
  if (/^how (much|long|many)\b.*\b(left|remaining|to go)\b|^how much longer\b|^(when|whens)\b.*\b(over|done|end|finish)\b|^whats the time left\b/.test(t)) return 'left';
  if (/^(whats|what is|what comes|whats coming|what do i do) (up )?next$|^whats the next (interval|step|one|part)$/.test(t)) return 'next';
  if (/^what (should|do) i (do|be doing)$|^(whats|what is) (my|the) (target|goal|band|range)$|^am i (on target|in (the|my) (band|range|zone)|doing it right|too (high|low))$|^what (power|watts|cadence|heart ?rate|zone) should i\b/.test(t)) return 'target';
  for (const [k, re] of Object.entries(BARE)) if (re.test(t)) return k;
  if (/^(what|which|whats my|what is my) (power )?zone\b|^am i in zone\b/.test(t)) return 'zone';
  if (/^how am i (doing|looking)$|^hows it (going|looking)$|^how do i look$/.test(t)) return 'status';
  // "how's my heart rate", "how many watts am I doing"; a "your" is somebody else talking
  if (ASK.test(t) && !/\byour\b/.test(t) && t.split(' ').length <= 9) for (const [k, re] of METRIC) if (re.test(t)) return k;
  // "give me my power" lost its first words to strip()
  if (n !== t) for (const [k, re] of METRIC) if (/^my\b/.test(t) && t.split(' ').length <= 4 && re.test(t)) return k;
  return null;
}

/**
 * Could these words be meant for the coach? Decides what may go on to Claude, so a class instructor or a TV
 * doesn't run up calls. Questions, first person about the ride or the body, or an answer just after the coach spoke;
 * after a run of lines that weren't for the coach (skips), only opening questions and the word "coach". A first-person
 * remark about something else is dropped: Eric's own first check (Dec 21) let through "but I can see that you're
 * capturing my text". Talking with the coach already (engaged): any few words, for a while.
 * @param {string} text @param {{sinceCoachMs?: number, skips?: number, engaged?: boolean}} [o]
 */
export function forCoach(text, { sinceCoachMs = Infinity, skips = 0, engaged = false } = {}) {
  const n = normal(text);
  const words = n.split(' ').length;
  if (words > 40) return false;
  if (/\b(coach|domestique)\b/.test(n)) return true;
  if (words >= 3 && /^(what|whats|why|how|hows|when|where|should|can|could|do|does|did|is|am|are|will|would|have) /.test(n)) return true;
  if (skips >= TIRED) return false;
  if (words >= 3 && /\b(i|im|ive|ill|id|my|me)\b/.test(n) && (ASKS_INSIDE.test(n) || ABOUT_RIDE.test(n))) return true;
  // one number read off a bike's screen ("180 watts", "heart rate is 152"); a range is an instructor's callout
  if (words <= 7 && (n.match(/\d+/g) ?? []).length === 1 && /\b(watts?|power|output|heart ?rate|bpm|beats|cadence|rpm|resistance|ftp|minutes?|miles?)\b/.test(n)) return true;
  if (engaged && words >= 4 && /\b(i|im|ive|ill|id|my|me)\b/.test(n)) return true; // mid-conversation, "I" is the rider until Claude says otherwise
  return (words >= 2 && sinceCoachMs < 15000) || (engaged && words >= 3 && sinceCoachMs < 45000);
}

/** A question later in the line: "I slept badly so should I ease off". */
const ASKS_INSIDE = /\b(should|can|could|do|does|did|am|was|will|would) (i|we|you|it|this|that)\b/;
/** The ride, the body and the numbers: what a rider tells a coach about. */
const ABOUT_RIDE = /\b(legs?|quads?|calves|hamstrings?|glutes?|knees?|hips?|foot|feet|shoulders?|neck|chest|stomach|breath\w*|heart|lungs|tired|exhausted|fresh|strong|weak|heavy|sore|hurts?|hurting|pain|ach(e|es|ing)|cramp\w*|burn(s|ing)?|sweat\w*|thirsty|hungry|slept|sleep|feel\w*|easy|easier|hard|harder|tough|pac(e|ing)|push(ing)?|hold(ing)?|slow\w*|fast\w*|speed|eas(e|ing)|stop(ping)?|rest(ing)?|recover\w*|warm\w*|cool\w*|water|drink\w*|snack|eat\w*|ate|watts?|power|output|cadence|rpm|resistance|zones?|ftp|target|intervals?|effort|climb\w*|hills?|sprint\w*|spin\w*|rid(e|es|ing)|rode|bike|class|workout|training|miles?|minutes?|seconds?|goal|record)\b/;

/** Lines ignored in a row, not meant for the coach, before only questions get through. */
export const TIRED = 3;

/**
 * Open mic: what to do with a line the microphone picked up. One judgment, used on the ride and by the listening
 * check in Settings, so the check shows exactly what the ride would do. No trigger word.
 * @param {string} text @param {number} [confidence]
 * @param {{echo?: boolean, sinceCoachMs?: number, skips?: number, engaged?: boolean}} [o] echo: these are the coach's own
 *   words coming back. Talking at the same time as the coach is no reason to drop a line: that lost 11 of the 34 lines on
 *   Eric's first ride (Dec 21)
 * @returns {{act: 'answer'|'claude'|'ignore', intent?: string, why: string}} why: plain words for the check
 */
export function judge(text, confidence, { echo = false, sinceCoachMs, skips, engaged } = {}) {
  if (!isDialogue(text, confidence)) return { act: 'ignore', why: 'ignored: noise or unclear' };
  const intent = understand(text);
  if (intent === 'unwell') return { act: 'answer', intent, why: 'would stop you and point to help' };
  if (echo) return { act: 'ignore', why: "ignored: the coach's own voice" };
  if (intent === 'quiet') return { act: 'answer', intent, why: 'would hush the coach' };
  if (intent) return { act: 'answer', intent, why: 'would answer from your ride, free' };
  if (forCoach(text, { sinceCoachMs, skips, engaged })) return { act: 'claude', why: 'would go to Claude, which answers only if it sounds meant for the coach' };
  return { act: 'ignore', why: "ignored: didn't sound meant for the coach" };
}

/** Words of `a` found in `b` in the same order (longest common subsequence). @param {string[]} a @param {string[]} b */
function inOrder(a, b) {
  let row = new Array(b.length + 1).fill(0);
  for (const w of a) {
    const next = [0];
    for (let j = 0; j < b.length; j++) next.push(w === b[j] ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    row = next;
  }
  return row[b.length];
}
/** This much of a line heard over the coach being the coach's words makes it the coach's voice. */
const OWN_SHARE = 0.6;

/** Remembers what the coach just said, so its own voice in the microphone isn't taken for the rider. */
export class EchoGuard {
  /** @param {{now?: () => number, keepMs?: number}} [o] */
  constructor({ now = () => Date.now(), keepMs = 15000 } = {}) {
    this.now = now;
    this.keepMs = keepMs;
    this.lines = [];
  }

  /** @param {string} text a line the coach is saying @param {{cue?: boolean}} [o] cue: coaching, not conversation */
  said(text, { cue = false } = {}) {
    const t = this.now();
    this.lines = this.lines.filter((l) => t - l.at < this.keepMs);
    this.lines.push({ at: t, cue, text: normal(text), list: normal(text).split(' ') });
  }

  /** How much of this is the coach's own words, in the coach's order: 0 to 1. @param {string} text */
  share(text) {
    const t = this.now();
    const words = normal(text).split(' ').filter(Boolean);
    if (!words.length) return 0;
    return Math.max(0, ...this.lines.filter((l) => t - l.at < this.keepMs).map((l) => inOrder(words, l.list) / words.length));
  }

  /** Mostly the coach's own words? Short lines are let through: "power" is a question. @param {string} text */
  isEcho(text) { return normal(text).split(' ').length >= 3 && this.share(text) >= 0.75; }

  /** The same while the coach is speaking: the microphone garbles its voice, so less has to match, and a word or two
   * counts. @param {string} text */
  isOwn(text) { return this.share(text) >= OWN_SHARE; }

  /** Everything it has said lately, each line once, as one run of words. */
  stream() {
    const t = this.now();
    const lines = this.lines.filter((l) => t - l.at < this.keepMs);
    return lines.filter((l, i) => !lines.slice(i + 1).some((x) => x.text === l.text)).flatMap((l) => l.list);
  }

  /** The rider's part of a line heard while the coach was speaking; '' when there is none. @param {string} text */
  rider(text) {
    const raw = String(text).split(/\s+/).filter((w) => normal(w));
    const words = raw.map((w) => normal(w).split(' '));
    const { keep, mixed } = split(words.flat(), this.stream());
    if (!mixed) return this.isOwn(text) ? '' : text;
    let i = 0;
    const rest = raw.filter((w, k) => words[k].map(() => keep[i++]).some(Boolean)).join(' ');
    return rest && !this.isOwn(rest) ? rest : '';
  }

  /** Words still coming in while the coach speaks: has the rider joined in? @param {string} text */
  joined(text) { return joinedIn(normal(text).split(' '), this.stream()); }

  /** Five or more words in a row out of a line the coach just said. @param {string} text */
  isCopy(text) {
    const t = this.now();
    const n = normal(text);
    return n.split(' ').length >= 5 && this.lines.some((l) => t - l.at < this.keepMs && ` ${l.text} `.includes(` ${n} `));
  }

  /** These words are welcome from the rider now: the coach has just told him to say them. @param {string} text its line */
  forget(text) { this.lines = this.lines.filter((l) => l.text !== normal(text)); }

  /** Milliseconds since the coach last spoke in conversation; its cues don't invite an answer. */
  since() {
    const l = this.lines.filter((x) => !x.cue).at(-1);
    return l ? this.now() - l.at : Infinity;
  }
}

/**
 * The numbers an answer may use, once, so every answer and the note to Claude read the same ones.
 * @param {{live: object, watts5?: number|null, ftp: number, maxHr: number, reserve: object, snap: object, coach: object, plan: object|null, lost?: string[], paused?: boolean, choice?: boolean}} s choice: the workout is offering one to tap
 */
export function talkFacts({ live, watts5 = null, ftp, maxHr, reserve, snap, coach, plan, lost = [], paused = false, choice = false }) {
  const has = (v) => Number.isFinite(v);
  const watts = lost.includes('power') || !has(live.watts) ? null : Math.round(has(watts5) ? watts5 : live.watts);
  const hr = lost.includes('hr') || !(live.hr > 0) ? null : Math.round(live.hr);
  const on = plan && !plan.done ? plan : null;
  const step = on?.current() ?? null;
  const next = on?.next() ?? null;
  const anchor = coach.mode === 'hr' ? maxHr : ftp;
  const named = (s) => s && { name: stepName(s, on.reps()), kind: s.kind, rep: s.rep, reps: on.reps(), ms: s.ms, band: bandOf(s, coach.mode, anchor) };
  return {
    watts, hr, rpm: live.rpm > 0 ? Math.round(live.rpm) : null, ftp, maxHr, paused, choice,
    pct: watts === null ? null : Math.round((watts / ftp) * 100),
    zone: watts ? zoneIndex(watts, ftp, POWER_ZONES) : -1,
    hrZone: hr ? zoneIndex(hr, maxHr, HR_ZONES) : -1,
    hold: watts === null || !reserve ? null : sustain(watts, ftp, reserve),
    avgWatts: has(snap?.avgWatts) ? Math.round(snap.avgWatts) : null, avgHr: has(snap?.avgHr) ? Math.round(snap.avgHr) : null,
    elapsedMs: snap?.elapsedMs ?? 0, mode: coach.mode, band: [coach.low, coach.high], hot: coach.hot?.kind === 'ease' ? coach.hot : null,
    step: named(step), stepLeftMs: on ? on.left() : null, next: named(next), planLeftMs: on ? on.total() - on.elapsed() : null,
  };
}

/** "50 seconds", "3 minutes", "1 minute": time as it is said. @param {number} ms */
export function saidTime(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  if (sec < 60) return `${sec} second${sec === 1 ? '' : 's'}`;
  const m = Math.round(sec / 60);
  return `${m} minute${m === 1 ? '' : 's'}`;
}

/** Heart rate and power said together: the one the ride is coached by first, so heart rate unless that is power (docs/loop.md). */
const heartFirst = (f, hr, power) => (f.mode === 'power' ? [power, hr] : [hr, power]).filter(Boolean);
const unit = (f) => (f.mode === 'hr' ? 'beats' : 'watts');
const zoneSaid = (f) => `Zone ${f.zone + 1}, ${POWER_ZONES[f.zone].name === 'VO2 max' ? 'VO2 max' : POWER_ZONES[f.zone].name.toLowerCase()}.`;
const NO_POWER = 'No power reading right now.';

/** The power group in one breath: watts, zone in words, share of FTP. */
export function powerLine(f) {
  if (f.watts === null) return NO_POWER;
  if (f.zone < 0) return 'No watts. You are not pedaling.';
  return `${f.watts} watts. ${zoneSaid(f)} ${f.pct} percent of FTP.`;
}

/** How long this power could be held, always as an estimate (power-view.js sustain). */
function holdLine(f) {
  if (!f.hold) return NO_POWER;
  if (f.hold.state === 'rest') return 'You are spinning easy, so there is nothing to hold.';
  if (f.hold.state === 'long') return 'An hour or more at this power, by estimate.';
  if (f.hold.state === 'empty') return 'Close to nothing left above FTP, by estimate.';
  return `About ${f.hold.unit === 's' ? `${f.hold.text} seconds` : saidTime(Number(f.hold.text) * 60000)} at this power, by estimate.`;
}

/** Ease off first: said ahead of anything else while heart rate is near max (heart-guard.js). */
export function hotLine(f) {
  if (!f.hot) return '';
  const to = f.hot.to?.say ?? 'ease off';
  return `Heart rate ${f.hot.hr}, ${f.hot.over ? 'over' : 'near'} your max. ${to[0].toUpperCase()}${to.slice(1)}.`;
}

/** One line on where the rider is against what was asked. */
function targetLine(f) {
  const v = f.mode === 'hr' ? f.hr : f.watts;
  const [lo, hi] = f.band;
  const what = f.step ? `${f.step.name}: ${lo} to ${hi} ${unit(f)}.` : `Your band is ${lo} to ${hi} ${unit(f)}.`;
  if (v === null) return `${what} ${f.mode === 'hr' ? 'No heart rate reading right now.' : NO_POWER}`;
  return `${what} You are at ${v}, ${v < lo ? 'under it' : v > hi ? 'over it' : 'in it'}.`;
}

/** The answers, by question. */
const ANSWERS = {
  power: powerLine,
  hold: holdLine,
  zone: (f) => (f.zone < 0 ? NO_POWER : `Power ${zoneSaid(f).toLowerCase().replace('vo2', 'VO2')}${f.hr ? ` Heart rate zone ${f.hrZone + 1}.` : ''}`),
  hr: (f) => (f.hr === null ? 'No heart rate reading right now.' : `Heart rate ${f.hr}, zone ${f.hrZone + 1}, ${Math.round((f.hr / f.maxHr) * 100)} percent of your max.`),
  cadence: (f) => (f.rpm === null ? 'No cadence reading right now.' : `Cadence ${f.rpm}.`),
  average: (f) => (f.avgWatts === null ? 'No average power yet.' : `Average so far, ${heartFirst(f, f.avgHr ? `heart rate ${f.avgHr}` : '', `${f.avgWatts} watts`).join(', ')}.`),
  target: targetLine,
  left: (f) => (f.planLeftMs === null ? `No workout is set, so nothing is counting down. You have ridden ${saidTime(f.elapsedMs)}.` : f.planLeftMs - f.stepLeftMs < 1000 ? `${saidTime(f.stepLeftMs)} left, and this is the last one.` : `${saidTime(f.stepLeftMs)} left in this one. ${f.stepLeftMs < 60000 ? saidTime(f.planLeftMs) : Math.round(f.planLeftMs / 60000)} left in all.`),
  next: (f) => (f.planLeftMs === null ? 'No workout is set, so there is no next step.' : f.next ? `Next: ${f.next.name}, ${saidTime(f.next.ms)}, ${f.next.band.join(' to ')} ${unit(f)}.` : 'This is the last step.'),
  status: (f) => [...heartFirst(f, f.hr ? `Heart rate ${f.hr}.` : '', powerLine(f)), holdLine(f) === NO_POWER || f.hold?.state === 'rest' ? '' : holdLine(f)].join(' ').trimEnd(),
  hello: () => "I hear you. Ask me anything.",
  deaf: () => 'Okay, my mic is off. Tap the microphone at the top when you want it back.',
  unwell: () => 'Stop pedaling and get off the bike. If you have chest pain, call 911 now.',
};

/** Which reading each answer needs; without it the question goes to Claude, who has what the rider said aloud. */
const NEEDS = { power: 'watts', hold: 'watts', zone: 'watts', status: 'watts', average: 'avgWatts', hr: 'hr', cadence: 'rpm', left: 'planLeftMs', next: 'planLeftMs' };

/** Can the ride itself answer this? @param {string} intent @param {ReturnType<typeof talkFacts>} f */
export const canAnswer = (intent, f) => (intent === 'target' ? f[f.mode === 'hr' ? 'hr' : 'watts'] !== null : !NEEDS[intent] || f[NEEDS[intent]] !== null);

/**
 * What the coach says back. Near max heart rate, easing off leads.
 * @param {string} intent from understand() @param {ReturnType<typeof talkFacts>} f @returns {string}
 */
export function answer(intent, f) {
  const say = ANSWERS[intent]?.(f) ?? '';
  return f.hot && intent !== 'unwell' && intent !== 'deaf' ? `${hotLine(f)} ${say}`.trim() : say;
}
