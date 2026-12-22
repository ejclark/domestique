/**
 * What the rider answered to one of the coach's short questions (quiz.js), read on the phone: a length of time, a number
 * from one to ten, trainer or road, and "skip". Speech recognition writes the same answer many ways, and a class may be
 * talking too, so each reader takes only a line that can be an answer and leaves the rest. Pure.
 */
import { normal } from './talk.js';
import { digits, numberIn } from './lap-rule.js';

/** "Skip": on to the riding, this stretch is left alone. "Not now" counts too (talk-starter.js isLater). @param {string} text */
export const isSkip = (text) => /^(no )?(skip|pass)( (it|this|that|one|this one|that one))?( (please|coach|thanks))*$/.test(normal(text));

/** No more questions this ride. Said in full, so a class's "stop" or "no" can't do it. @param {string} text */
export function endsQuiz(text) {
  const n = normal(text);
  return n.split(' ').length <= 9 && !/\basked\b/.test(n)
    && /\b(stop|no more|quit|end|enough|drop|cut|skip|cancel|no)( asking)?( me)?( with| of)?( the| your| any| all)?( these| those| of the)? (questions|quiz)\b|\bstop (asking|quizzing)\b/.test(n);
}

/**
 * "On the trainer" or "on the road"? An instructor says "flat road" all day, so a road has to be the whole answer.
 * @param {string} text @returns {'trainer'|'road'|null}
 */
export function placeSaid(text) {
  const n = normal(text);
  if (n.split(' ').length > 9) return null;
  if (/\b(not|no|nope|isnt|arent|wasnt|off|left|without|never|dont)\b/.test(n)) return null; // "no trainer today": asking on the road is the one mistake to never make
  const inside = /\b(trainer|inside|indoors?|peloton|living room|basement|garage)\b/.test(n) && !/\b(road|outside|outdoors?|street|trail)\b/.test(n);
  const outside = /^((yes|yeah|im|i am|we are|were|its|riding|out|on|the|a) )*(road|outside|outdoors?|street|trail)( (today|bike|coach|now))*$/.test(n);
  return inside === outside ? null : inside ? 'trainer' : 'road';
}

/** Something is wrong with him: that goes before any question. */
const SICK = /\b(dizzy|faint\w*|light ?headed|chest|pass(ing)? out|black(ing)? out|blurry|nause\w*|sick|throw(ing)? up|cant breathe|numb)\b/;
/** He wants something of the coach. */
const WANTS = /\b(should|can|could|would|shall) (i|you|we)\b|\bcoach (what|whats|how|hows|why|when|where|is|are|do|did|tell|give|make|set|change|stop)\b/;
const BEGINS = /^(coach|hey|what|whats|why|how|hows|when|where|which|is|are|am|do|does|did|will|tell|give|make|set|change)\b/;

/**
 * Not an answer but something for the coach, which then comes first. @param {string} text
 * @param {{readable?: boolean}} [o] readable: it can be read as an answer to the question, as "is it two minutes" can
 */
export function forTheCoach(text, { readable = false } = {}) {
  const n = normal(text);
  return SICK.test(n) || WANTS.test(n) || (!readable && BEGINS.test(n));
}

/** What a recogniser writes for a number said alone. */
const SOUNDS = { to: 2, too: 2, for: 4, ate: 8, won: 1, tan: 10 };
/** A number about something else: an instructor's "ten more seconds". */
const OTHER = /\b(seconds?|minutes?|mins?|hours?|watts?|beats|bpm|rpm|cadence|resistance|percent|miles?|zone|more|left|reps?|rounds?)\b|%/;

/** A number from one to ten; "seven or eight" is 7.5. @param {string} text @returns {number|null} */
export function effortSaid(text) {
  const raw = normal(String(text ?? '').replace(/\/\s*10\b/g, ' ').replace(/(\d)\.(\d)/g, '$1 point $2'));
  const n = raw.replace(/\b(out )?of (10|ten)\b/g, '').trim();
  if (n in SOUNDS) return SOUNDS[n];
  if (!n || n.split(' ').length > 9 || OTHER.test(n)) return null;
  const pair = /\b(\d+) (?:or|to|maybe) (?:an? )?(\d+)\b/.exec(digits(n));
  const v = pair ? (Number(pair[1]) + Number(pair[2])) / 2 : numberIn(n);
  return v !== null && v >= 1 && v <= 10 && (!pair || Math.abs(pair[1] - pair[2]) <= 2) ? v : null;
}

/**
 * A length of time. A bare number may be minutes or seconds, so both come back and the grader takes the nearer.
 * @param {string} text @returns {{ms: number[], fine: boolean}|null} fine: said to the second, so it is held to more
 */
export function timeSaid(text) {
  const colon = /\b(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)\b/.exec(String(text ?? ''));
  if (colon) return { ms: [((Number(colon[1] ?? 0) * 60 + Number(colon[2])) * 60 + Number(colon[3])) * 1000], fine: true };
  const n = normal(String(text ?? '').replace(/(\d)\.(\d)/g, '$1 point $2'));
  if (!n || n.split(' ').length > 12) return null;
  const t = digits(n.replace(/\b(?:an?|1|one) (minute|hour) and a half\b/g, '1.5 $1s').replace(/\bhalf (?:a |an )?(minute|hour)\b/g, '0.5 $1s').replace(/\b(a|an) (minute|hour)\b/g, '1 $2').replace(/\b(a )?couple (of )?/g, '2 ')
    .replace(/\b(\w+) and a half\b/g, '$1 .5')).replace(/(\d+) \.5/g, '$1.5').replace(/(\d+) point (\d)\b/g, '$1.$2');
  const get = (unit) => { const m = new RegExp(`(\\d+(?:\\.\\d+)?) (?:${unit})\\b(?: and)?(?: (\\d+)$)?`).exec(t); return m && [Number(m[1]), Number(m[2] ?? 0)]; };
  const h = get('hours?');
  const m = get('minutes?|mins?');
  const s = get('seconds?|secs?');
  if (h || m || s) {
    const min = (h ? h[0] * 60 + (m ? 0 : h[1]) : 0) + (m ? m[0] : 0);
    const sec = s ? s[0] : m ? m[1] : 0;
    return { ms: [(min * 60 + sec) * 1000], fine: Boolean(sec) };
  }
  if (/\b(watts?|beats|bpm|percent|cadence|zone|miles?)\b|%/.test(t)) return null;
  const nums = t.match(/\d+(\.\d+)?/g) ?? [];
  if (nums.length === 2 && /\d+ \d\d\b/.test(t) && Number(nums[1]) < 60) return { ms: [(Number(nums[0]) * 60 + Number(nums[1])) * 1000], fine: true }; // "2 30"
  return nums.length === 1 ? { ms: [Number(nums[0]) * 60000, Number(nums[0]) * 1000], fine: false } : null;
}

/** Said to the second it may be this far off; in round minutes, half a minute and a glance. */
const FINE_MS = 15000;
const ROUND_MS = 40000;

/**
 * How far an answer about time was off. The clock moves while the rider looks and speaks, so anything between the time
 * at the question and at the answer is right.
 * @param {{ms: number[], fine: boolean}} said @param {number} from @param {number} to the clock at the question and at the answer
 * @returns {{offMs: number, right: boolean}}
 */
export function gradeTime(said, from, to) {
  const [lo, hi] = [Math.min(from, to), Math.max(from, to)];
  const off = said.ms.map((v) => (v < lo ? v - lo : v > hi ? v - hi : 0)).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
  return { offMs: off, right: Math.abs(off) <= (said.fine ? FINE_MS : ROUND_MS) };
}

/** A length of time on a button: "45 sec", "2 min", "2½ min". @param {number} ms to the half minute */
const button = (ms) => (ms < 60000 ? `${ms / 1000} sec` : `${Math.floor(ms / 60000)}${ms % 60000 ? '½' : ''} min`);

/**
 * Three times to tap, the true one among them and not always in the same place, far enough apart that a tap can be judged.
 * @param {number} trueMs @param {number} turn 0, 1 or 2: how many of the others are shorter @returns {{text: string, ms: number}[]}
 */
export function timeChoices(trueMs, turn) {
  const half = (v) => Math.max(30000, Math.round(v / 30000) * 30000);
  const t = half(trueMs);
  const longer = [half(Math.max(t * 1.7, t + 60000)), half(Math.max(t * 2.6, t + 120000))];
  const shorter = [half(t * 0.6), half(t * 0.3)].filter((v, i, a) => v < t && a.indexOf(v) === i);
  const under = Math.min(turn, shorter.length);
  return [...shorter.slice(0, under), t, ...longer.slice(0, 2 - under)].sort((a, b) => a - b).map((ms) => ({ text: button(ms), ms }));
}

/** How something went (checks.js). Trouble first: "it worked but I had to tap twice" is trouble. */
const TROUBLE = /\b(but|except|didnt|doesnt|wasnt|isnt|not|no|never|couldnt|cant|hard|harder|fiddly|annoying|slow|late|wrong|missed|misses|confus\w*|weird|awkward|bad|badly|broken|trouble|problem\w*|difficult|struggl\w*|twice|so so|meh|too many|too much|okay ish|failed|nothing happened|crash\w*|ignor\w*|lag\w*|froze|frozen|stuck|small|tiny|bigger|louder|quieter|lost|unclear|wish|should|jump\w*|sometimes)\b/;
const WELL = /\b(good|fine|great|well|worked|works|working|easy|easily|nice|nicely|perfect\w*|love|loved|liked|smooth\w*|useful|helpful|helps|helped|clear|quick|awesome|okay|ok|alright)\b/;
/** "Not bad", "no problems", "no, it was fine": the opposite of how they begin. */
const NOT_BAD = /\b(not (too |so )?(bad|hard|difficult)|no (problems?|trouble|issues?|complaints)|not an? (problem|issue)|(cant|no) complain\w*|no (?=(it|that) (was|is|went)))\b/g;

/** Did that go well? Null when the words don't say; then they are kept to be read. @param {string} text @returns {'worked'|'friction'|null} */
export function verdictSaid(text) {
  const n = normal(text).replace(NOT_BAD, (m) => (m === 'no ' ? '' : 'fine'));
  if (!n || n.split(' ').length > 20) return null;
  return TROUBLE.test(n) ? 'friction' : WELL.test(n) ? 'worked' : null;
}
