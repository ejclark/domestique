/**
 * What the rider said, and what the coach answers from the ride's own numbers (ADR 0036). Questions the ride can
 * answer (power, zone, how long you can hold it, heart rate, time left, what's next) are answered at once, on the
 * phone, and cost nothing; the rest go to Claude (talk-session.js). Pure: no DOM, no network.
 */
import { sustain } from './power-view.js';
import { POWER_ZONES, HR_ZONES, zoneIndex } from './zones.js';
import { bandOf, stepName } from './plan.js';

/** Sounds and fillers that aren't words for the coach. */
const FILLER = new Set(['uh', 'um', 'hmm', 'hm', 'mm', 'mhm', 'ah', 'oh', 'ha', 'huh', 'ugh', 'er', 'eh', 'phew', 'woo', 'whoo', 'shh']);

/** Lower case, no punctuation or apostrophes, fillers dropped. @param {string} text */
export function normal(text) {
  return String(text ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9% ]+/g, ' ').split(/\s+/).filter((w) => w && !FILLER.has(w)).join(' ');
}

/** Politeness and the coach's name around a question. */
const strip = (t) => t.replace(/^((hey|ok|okay|so|and|well|yeah|coach|domestique|please|can you|could you|tell me|give me|show me|let me know) )+/, '').replace(/( (please|coach|right now|now|again|currently|at the moment))+$/, '');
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
 * @returns {string|null} power, zone, hold, hr, cadence, average, left, next, target, status, unwell
 */
export function understand(text) {
  const n = normal(text);
  const t = strip(n);
  if (!t) return null;
  if (/\b(my chest (hurts|is tight|feels tight)|i (have|got|am having|feel) (some )?chest pain|(i|im) (feel |feeling |getting |am )*(dizzy|faint|lightheaded|light headed)|i (think i )?(might|may|am going to|m going to) (faint|pass out)|im going to (faint|pass out)|i cant breathe)\b/.test(n)) return 'unwell';
  if (/^how long (can|could|will|would|do|am) i\b.*\b(hold|keep|sustain|last|go|maintain)\b|^can i (hold|keep|sustain) this\b/.test(t)) return 'hold';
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
 * The numbers an answer may use, once, so every answer and the note to Claude read the same ones.
 * @param {{live: object, watts5?: number|null, ftp: number, maxHr: number, reserve: object, snap: object, coach: object, plan: object|null, lost?: string[], paused?: boolean}} s
 */
export function talkFacts({ live, watts5 = null, ftp, maxHr, reserve, snap, coach, plan, lost = [], paused = false }) {
  const has = (v) => Number.isFinite(v);
  const watts = lost.includes('power') || !has(live.watts) ? null : Math.round(has(watts5) ? watts5 : live.watts);
  const hr = lost.includes('hr') || !(live.hr > 0) ? null : Math.round(live.hr);
  const on = plan && !plan.done ? plan : null;
  const step = on?.current() ?? null;
  const next = on?.next() ?? null;
  const anchor = coach.mode === 'hr' ? maxHr : ftp;
  const named = (s) => s && { name: stepName(s, on.reps()), ms: s.ms, band: bandOf(s, coach.mode, anchor) };
  return {
    watts, hr, rpm: live.rpm > 0 ? Math.round(live.rpm) : null, ftp, maxHr, paused,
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
  average: (f) => (f.avgWatts === null ? 'No average power yet.' : `Average so far, ${f.avgWatts} watts${f.avgHr ? `, heart rate ${f.avgHr}` : ''}.`),
  target: targetLine,
  left: (f) => (f.planLeftMs === null ? `No workout is set, so nothing is counting down. You have ridden ${saidTime(f.elapsedMs)}.` : `${saidTime(f.stepLeftMs)} left in this step, ${saidTime(f.planLeftMs)} in the workout.`),
  next: (f) => (f.planLeftMs === null ? 'No workout is set, so there is no next step.' : f.next ? `Next: ${f.next.name}, ${saidTime(f.next.ms)}, ${f.next.band.join(' to ')} ${unit(f)}.` : 'This is the last step.'),
  status: (f) => [powerLine(f), f.hr ? `Heart rate ${f.hr}.` : '', holdLine(f) === NO_POWER || f.hold?.state === 'rest' ? '' : holdLine(f)].filter(Boolean).join(' '),
  unwell: () => 'Stop pedaling and get off the bike. If you have chest pain, call 911 now.',
};

/**
 * What the coach says back. Near max heart rate, easing off leads.
 * @param {string} intent from understand() @param {ReturnType<typeof talkFacts>} f @returns {string}
 */
export function answer(intent, f) {
  const say = ANSWERS[intent]?.(f) ?? '';
  return f.hot && intent !== 'unwell' ? `${hotLine(f)} ${say}`.trim() : say;
}
