/**
 * Answers to tap when there is no breath to talk (ADR 0036). Eric, Dec 21: on a hard effort his voice may not be picked
 * up, so tapping a reply that is already written keeps the conversation going. Three at most, big, and only while the
 * coach is waiting for an answer, so they never sit in the way. A tap goes the way the spoken words would. Pure.
 */
import { normal } from './talk.js';
import { ASK } from './voice-settings.js';
import { PLACE } from './quiz.js';
import { FIRST, UNCLEAR, QUESTIONS, CHEERS } from './talk-starter.js';

/** The last one always lets the coach off: "Not now" stops its questions for ten minutes. */
const NOT_NOW = 'Not now';
/** For a setting: nothing changes, and the coach may still ask other things. */
const LEAVE = 'Never mind';
const own = (id) => QUESTIONS.find((q) => q.id === id);
/** For the coach's own questions, answers that fit; each reads on its own. */
const FITS = [
  [(t) => /^Got it(, \d things)?: /.test(t), ['Scrap that', 'Keep it']], // feedback just said back (note-filing.js)
  [(t) => t === FIRST, ['Fresh', 'Heavy', NOT_NOW]],
  [(t) => t === PLACE, ['Trainer', 'Road', NOT_NOW]],
  [(t) => t === UNCLEAR, ['The fans', 'The class', NOT_NOW]],
  [(t) => CHEERS.includes(t), ['Still good', 'Tough but okay', 'Need to ease off']],
  [(t) => t === own('both').text(), ['I hear both', 'You get in the way', NOT_NOW]],
  [(t) => /from one to ten\?$/.test(t), ['Easy, about 3', 'Steady, about 6', 'Hard, about 8']],
  [(t) => t === own('aim').text(), ['Easy spin', 'Some work', NOT_NOW]],
  [(t) => t === own('much').text(), ['Too much', 'Too little', 'About right']],
  [(t) => /^\S+ minutes? or \S+ miles?\?$/.test(t), (t) => [...t.slice(0, -1).split(' or '), LEAVE]], // voice-settings.js
  [(t) => t === ASK.amount(), ['10 minutes', '5 miles', LEAVE]],
  [(t) => t === own('numbers').text() || t === own('wish').text(), [NOT_NOW]], // nothing written can answer these
];
/** A question that yes or no answers, by how its last sentence begins. */
const YES_NO = /^(is|are|was|were|do|does|did|can|could|will|would|should|shall|have|has|had|want|ready|still|feeling|got|any)\b/;

/**
 * The question itself, for the screen: the voice says the rest, and two short lines fit where the talk buttons are.
 * @param {string} text
 */
export function askShown(text) {
  const parts = String(text ?? '').trim().split(/(?<=[.!?])\s+/);
  return parts.filter((p) => p.endsWith('?')).at(-1) ?? parts.join(' ');
}

/**
 * What to offer under this line of the coach's. @param {string} text @returns {string[]} none when it isn't a question
 */
export function cannedFor(text) {
  const t = String(text ?? '').trim();
  const fit = FITS.find(([is]) => is(t));
  if (fit) return typeof fit[1] === 'function' ? fit[1](t) : fit[1];
  if (!t.endsWith('?')) return [];
  const last = t.split(/(?<=[.!?])\s+/).at(-1);
  if (/\bor\b/i.test(last)) return [NOT_NOW]; // "this or that": yes is no answer
  return YES_NO.test(normal(last)) ? ['Yes', 'No', NOT_NOW] : ['Good', 'Not great', NOT_NOW];
}
