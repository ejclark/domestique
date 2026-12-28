/**
 * "Save pain notes with your workouts?" (ADR 0112): each person's own choice. Asked once, after the first workout in which they said something about pain,
 * health or energy, by voice or tap; then a switch in Plan settings. Until they say yes, those lines stay on the device (sort-talk.js).
 * The answer is a time: above 0 yes, below 0 no, none: not asked. The newer one counts, on every device they sign in to.
 */
import { normal } from '../talk.js';
import { feltWords } from './body-words.js';
import { liftName } from './buddy-words.js';
import { EXERCISES } from './library.js';
import { dayLabel } from '../format.js';

export const PAIN = {
  ask: 'Save pain notes with your workouts?',
  why: 'They go to your private account, and your coach can use them next time. Until you say yes, they stay on this device.',
  yes: 'Save them', no: 'Keep them here',
  saved: 'Saved with your workouts.', here: 'They stay on this device.',
  later: 'You can change this in Plan settings.',
  name: 'Save pain notes',
  on: 'What you say about pain, health or energy is stored in your private account. Your coach can use it next time.',
  off: 'What Claude finds about pain, health or energy stays on this device. It can miss some.',
  left: 'The ones already stored stay in your account until you remove them.', wipe: 'Remove the stored ones too', wiped: 'Removed from your account. They are still on the device you lifted with.',
};
/** The question out loud: the same words. */
export const ASK_LINE = `${PAIN.ask} Yes or no.`;

/** Did they speak of it in this workout? @param {{lines: any[]}|null|undefined} w one of the coach's log */
export const spoke = (w) => Boolean(w?.lines.some(([, type, d]) => type === 'heard' && (/^(pain|unwell)$/.test(d.act ?? '') || feltWords(d.mine ?? d.text ?? ''))));

/** Their answer out loud, or null. @param {string} text @returns {boolean|null} */
export function yesOrNo(text) {
  const n = normal(text);
  if (/^(no|nope|nah|dont|do not|not (now|really)|keep (it|them) here)\b/.test(n)) return false;
  return /^(yes|yeah|yep|yup|sure|please|save (it|them)|go ahead)\b/.test(n) && !/\b(but|not|dont|except)\b/.test(n) ? true : null;
}

const DAYS = 14;
const [LIFTS, LINES, LETTERS] = [3, 6, 140];
/** What they chose to save, for Claude in the next workout: the newest first. @param {object[]} rows saved lifts @param {number} now @returns {string[]} */
export const lately = (rows, now) => rows.filter((r) => r.said?.pain > 0 && !r.discarded && now - r.at < DAYS * 864e5 && r.at <= now).sort((a, b) => b.at - a.at).slice(0, LIFTS)
  .flatMap((r) => r.said.lines.filter((l) => l[1] === 'me' && l[6] === 2 && l[2] && (normal(l[2]).split(' ').length > 2 || feltWords(l[2])))
    .map((l) => `${dayLabel(r.at)}${EXERCISES[l[3]] ? `, ${liftName({ ex: l[3], name: EXERCISES[l[3]].name })}` : ''}: "${l[2].slice(0, LETTERS)}"`)).slice(0, LINES);
