/**
 * When laps close by themselves: every so many miles or minutes, or never. Eric, Dec 21: a lap is "a ride
 * configuration", "minutes or miles or whatever", and he'd rather say it than tap it. This file turns words, the
 * Settings boxes and what this phone saved into one checked rule, and a rule back into words. Pure.
 */
import { normal } from './talk.js';
import { K } from './saved-keys.js';

/** Where the rule is kept on this phone: "5" is miles (as first saved, Dec 21), "10min" is minutes, "0" is off. */
export const AUTO_LAP_KEY = K.autoLap;
/** Garmin's Auto Lap default, 5 miles. */
export const DEFAULT_RULE = Object.freeze({ every: 5, unit: 'mi' });
export const OFF = Object.freeze({ every: 0, unit: 'mi' });
/** What makes a sensible lap, smallest and largest. */
export const LIMITS = { mi: [0.25, 100], min: [1, 180] };

/** The rule if it is one we'd keep, else null. @param {number} every @param {string} unit @returns {{every: number, unit: string}|null} */
export function lapRule(every, unit) {
  const n = Math.round(Number(every) * 100) / 100;
  if (n === 0) return OFF;
  const [lo, hi] = LIMITS[unit] ?? [Infinity, 0];
  return n >= lo && n <= hi ? { every: n, unit } : null;
}

/** @param {{getItem: (k: string) => string|null}} storage anything unreadable is the default */
export function loadRule(storage) {
  const m = /^(\d+(?:\.\d+)?)(min)?$/.exec(storage.getItem(AUTO_LAP_KEY) ?? '');
  return (m && lapRule(Number(m[1]), m[2] ?? 'mi')) || DEFAULT_RULE;
}
/** @param {{setItem: (k: string, v: string) => void}} storage @param {{every: number, unit: string}} rule */
export const saveRule = (storage, rule) => storage.setItem(AUTO_LAP_KEY, `${rule.every}${rule.every && rule.unit === 'min' ? 'min' : ''}`);

export const sameRule = (a, b) => a.every === b.every && (a.every === 0 || a.unit === b.unit);

/** "10 minutes", "1 mile", "half a mile", as said after "every". @param {{every: number, unit: string}} rule */
export function amount({ every, unit }) {
  const name = unit === 'min' ? 'minute' : 'mile';
  if (every === 0.25 || every === 0.5) return every === 0.5 ? `half a ${name}` : `a quarter ${name}`;
  return `${every} ${name}${every === 1 ? '' : 's'}`;
}

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const one = (w) => (/^\d+$/.test(w ?? '') ? Number(w) : ONES.includes(w) ? ONES.indexOf(w) : TENS[w] ?? null);

/** Number words as digits, one number each: "two minutes twenty five" reads "2 minutes 25". @param {string} words as normal() leaves them */
export const digits = (words) => words.replace(new RegExp(`\\b(${Object.keys(TENS).join('|')}) (${ONES.slice(1, 10).join('|')})\\b`, 'g'), (_, a, b) => String(TENS[a] + ONES.indexOf(b)))
  .split(' ').map((w) => one(w) ?? w).join(' ');

/**
 * The one number in these words, or null when there is none or more than one: a wrong guess changes a setting.
 * @param {string} words as normal() leaves them, decimals kept as "1.5"
 */
export function numberIn(words) {
  const t = words
    .replace(/\b(\w+) and a half\b/g, (all, w) => (one(w) === null ? all : `${one(w)}.5`))
    .replace(/\b(a )?half (of )?(an? )?(?=mile|minute|hour)/g, '0.5 ')
    .replace(/\b(a )?quarter (of )?(an? )?(?=mile|minute|hour)/g, '0.25 ');
  const found = [];
  const list = t.split(' ');
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    if (/^\d+\.\d+$/.test(w)) { found.push(Number(w)); continue; }
    let n = one(w);
    if (n === null) continue;
    if (TENS[w] && ONES.indexOf(list[i + 1]) > 0 && ONES.indexOf(list[i + 1]) < 10) n += ONES.indexOf(list[++i]);
    if (list[i + 1] === 'point' && one(list[i + 2]) !== null && one(list[i + 2]) < 10) { n += one(list[i + 2]) / 10; i += 2; }
    found.push(n);
  }
  if (!found.length && /\b(every|each|an?|per) (single )?(mile|minute|hour)\b/.test(t)) return 1;
  return found.length === 1 ? found[0] : null;
}

/** normal(), but "1.5" keeps its point. @param {string} text */
export const plain = (text) => normal(String(text ?? '').replace(/(\d)\.(\d)/g, '$1dot$2')).replace(/(\d)dot(\d)/g, '$1.$2');

/** The speech recogniser hears "lap" as these beside a distance or a time. */
const LAP = /\b(auto ?)?(laps?|labs?)\b/;
const UNIT = /\b(miles?|minutes?|mins?|hours?|kilometers?|kilometres?|k|km)\b/;
/** Words that make it a request about the setting, not talk about laps ridden ("I did two laps in ten minutes"). */
const SETS = /\b(set|change|update|make|switch|put|setting|settings|config\w*|auto|want|use)\b|\b(laps?|labs?) (me |it )?(every|each|per)\b/;
/** An instructor's laps, and lines that go on after the amount: "last lap, every minute counts". */
const NOT_SETS = /\b(last|final|first|next|another|more|this|dont|not|never)\b/;
const ENDS = /\b(miles?|minutes?|mins?|hours?|kilometers?|kilometres?|km?)( \w+){0,4}$|\b(every|to|at) [\w. ]{1,24}$/;
const OFFS = /\b(turn|switch|set|put|make|change)\b.*\boff\b|\b(turn|switch) off\b|\b(stop|no more|dont|disable|without)\b.*\b(auto|automatic|lapping|every)\b|\bauto ?laps? off\b|\boff\b.*\bauto ?laps?\b/;

/** Laps are the subject already, so they needn't be named: "every two miles", "make that ten minutes". A bare "two
 * minutes" is not enough: a class says that all day. */
const BARE = /^((ok|okay|so|yes|yeah|no|actually|coach) )*((make|change|set|switch|put) (it|that) (to |at )?((every|each) )?|(every|each) )([\w.]+ ){0,4}?(miles?|minutes?|mins?|hours?|kilometers?|kilometres?|km?)( (please|coach))*$/;

/**
 * What a line asks of the lap setting, or null when it asks nothing of it.
 * @param {string} text @param {{about?: boolean}} [o] about: laps are already the subject, so "every two miles" is enough
 * @returns {{rule: {every: number, unit: string}}|{ask: 'unit', every: number}|{ask: 'amount'|'range'|'metric'}|{tell: true}|null}
 */
export function lapWords(text, { about = false } = {}) {
  const t = plain(text);
  const every = numberIn(t);
  const bare = about && every !== null && BARE.test(t);
  if (!t || t.split(' ').length > 24 || (!LAP.test(t) && !bare)) return null;
  if (/^(whats|what is|how often|how long|how far|when|which|do)\b/.test(t) && /\b(setting|set|often|auto|every|long are|far are|laps? (close|end|happen))\b/.test(t) && !/\d/.test(t)) return { tell: true };
  const unit = UNIT.exec(t)?.[1];
  if (OFFS.test(t) && every === null) return { rule: OFF };
  if (NOT_SETS.test(t) || (!bare && (!SETS.test(t) || (every !== null && !ENDS.test(t))))) return null;
  if (every === null) return /\b(set|change|update|switch|setting|config\w*|auto)\b/.test(t) ? { ask: 'amount' } : null;
  if (!unit) return !/\b(every|to|at) (\w+ )?[\w.]+$/.test(t) ? null : LIMITS.min[0] <= every && every <= LIMITS.mi[1] ? { ask: 'unit', every } : { ask: 'range' };
  if (/^k/.test(unit)) return { ask: 'metric' };
  const rule = /^h/.test(unit) ? lapRule(every * 60, 'min') : lapRule(every, /^mil/.test(unit) ? 'mi' : 'min');
  return rule && rule.every ? { rule } : { ask: 'range' };
}
