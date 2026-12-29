/**
 * What a lifter says about the app may go out to be fixed, onto a list anyone can read (ADR 0116). This says which of it may not.
 *   stays  pain, health, a body, the people around them, a card or an address: on this device, whatever else is in the same breath
 *   look   a name, a link, a phone number: they see the line before it goes
 *   go     about the app
 * It fails closed. A remark held back for nothing is still here for them to read; one that got out can't be called back.
 */
import { normal } from '../talk.js';
import { changes } from '../send-note.js';
import { isPrivate } from './private.js';
import { mayBeDanger } from './buddy-safety.js';
import { torn } from './torn.js';

/** Never, whoever it is about. */
const HEALTH = /\b(pain\w*|hurt\w*|sore\w*|ach(e|es|ed|ing|y)|injur\w*|tweak(ed|y)?|strain(ed|s|ing)?|sprain\w*|cramp\w*|numb\w*|tingl\w*|swollen|swelling|bleed\w*|bruis\w*|stiff\w*|torn|tore|popped|gave out|twinge\w*|dizz\w*|faint\w*|light ?headed|nause\w*|sick\w*|ill|illness|unwell|vomit\w*|headache\w*|migraine\w*|fever|covid|flu|doctors?|physio\w*|therap\w*|surger\w*|surgeon|hospital\w*|clinic\w*|medic\w*|meds|pills?|dose|prescri\w*|diagnos\w*|disease|cancer|diabet\w*|asthma\w*|inhaler|allerg\w*|arthritis|hernia|slipped dis[ck]|blood|heart|pulse|symptom\w*|anxi\w*|depress\w*|stress\w*|panic\w*|adhd|autis\w*|mental\w*|pregnan\w*|tired\w*|exhaust\w*|fatigue\w*|sleep\w*|slept|asleep|insomnia|hung ?over|drunk|alcohol|sober|overweight|obese|calories?|diet\w*|weigh(ed|s|ing)? (myself|about|around|over|under|too|\d+)|(i|he|she) weigh(ed|s)?|my (body ?)?weight|body fat|lose (some |more |the )?(weight|fat)|(can'?t|cannot|couldn'?t|out of|catch\w* (my|their)) breath\w*)\b/;
/** Said of the people around them, or somebody in the room. */
const PEOPLE = /\b(wife|husband|partner|girlfriend|boyfriend|son|daughter|kids?|child(ren)?|baby|brother|sister|mom|mum|dad|mother|father|parents?|aunt|uncle|cousin|nephew|niece|friends?|neighbou?rs?|boss|manager|co ?workers?|colleagues?|divorce\w*|salary|mortgage|rent|bank|debt\w*|police|lawyer|court|church)\b/;
const PART = /\b(arms?|forearms?|biceps?|triceps?|elbows?|wrists?|hands?|fingers?|thumbs?|shoulders?|neck|chest|pecs?|lats?|traps?|delts?|(lower|upper|my|his|her|your) back|spine|ribs?|abs|core|stomach|belly|hips?|glutes?|butt|groin|legs?|thighs?|quads?|hamstrings?|knees?|cal(f|ves)|shins?|ankles?|foot|feet|toes?|heels?|head|face|jaw|skin|muscles?|joints?|tendons?|body)\b/g;
/** Words with a part in them that are no body: gone before looking. */
const NO_BODY = /\b(hands? ?free|on the other hand|by hand|second hand|body ?weight squats?|(leg|arm|chest|shoulder|calf|hip|glute|tricep|triceps|bicep|biceps|hammer) (press\w*|curls?|raises?|extensions?|thrusts?|bridges?|fly|flys|flies)|one (arm|leg)(ed)? \w+|head(set|phones?|line|ing)|on the face of it|face (up|down)|(go|goes|going|went|come|comes|came) back|back (button|arrow|to|up))\b/g;
/** The one drawn on the screen. */
const DRAWN = /\b(lifter|figure|guy|man|model|picture|drawing|drawn|animation|video|film|lesson|screen|3d|three d|shown|draws?|shows?)\b/;
const OWN = /\b(my|mine|me|myself|our|us)\b/;
/** First-person feeling, with a body in the same breath. */
const FELT = /\b(i|im|ive) (\w+ ){0,3}(feel|felt|feeling|got|have|had|broke|pulled|worked|burn\w*)\b/;

/** Things on the screen the words for a broken page (buddy-safety.js aboutApp) don't name. @param {string} text */
export const aboutScreen = (text) => /\b(picture|drawing|animation|video|film|lifter|figure|clock|text|font|colou?rs?|layout|overlap\w*|upside down)\b/.test(normal(text));

/** Names the app itself uses, as a phone writes them down. */
const KNOWN = new Set('I Im Ive Id Ill OK Okay Claude Garmin Peloton Domestique Chrome Google Android Pixel Bluetooth Aeropex GitHub EZ TV PR Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.toLowerCase().split(' '));
/** A word with a capital in the middle of a sentence that isn't ours is most likely somebody's name. */
export function hasName(text) {
  const words = String(text).trim().split(/\s+/);
  return words.some((w, i) => i > 0 && !/[.!?]$/.test(words[i - 1]) && /^\p{Lu}\p{Ll}+/u.test(w.replace(/^["'(]+/, '')) && !KNOWN.has(w.toLowerCase().replace(/[^\p{L}]/gu, '')));
}

/** Is a body in it that may be theirs? One plainly on the screen is a drawing. @param {string} n normal words */
function body(n) {
  const left = n.replace(NO_BODY, ' ');
  if (left.search(PART) < 0) return false;
  return OWN.test(left) || FELT.test(left) || !DRAWN.test(left);
}

/** @param {string} text @returns {'stays'|'look'|'go'} */
export function mayGo(text) {
  const n = normal(text);
  const risk = mayBeDanger(text, { lifting: true });
  if (HEALTH.test(n) || PEOPLE.test(n) || body(n) || torn(text) || (risk && risk !== 'stuck') || isPrivate(text)) return 'stays';
  return changes(text) || hasName(text) ? 'look' : 'go';
}
