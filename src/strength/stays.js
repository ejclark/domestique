/**
 * What somebody says while lifting: is it a note about the app, and is it one that stays on this device (ADR 0116)? A note about the app goes to their private
 * account. What sounds like it is about their body or health doesn't: nobody has asked them about that yet. Nor does talk that was never for the coach.
 */
import { normal } from '../talk.js';
import { aboutApp, danger } from './buddy-safety.js';
import { unhappy } from './note.js';

/** The word itself that says it is for the builders, at the head of a line. */
const HEAD = /^((ok|okay|hey|so|and|coach|quick|heres|here is|a|an|another|one more|some|new|my|more) )*(feedback|note)( (this|that|it|down|is|for (you|later)))*\b ?/;
/** Did they begin with it? "The feedback on the merger" doesn't. @param {string} text */
export const saysSo = (text) => HEAD.test(normal(text));
/** What was said after it. @param {string} text normal words */
export const afterWord = (text) => normal(text).replace(HEAD, '').trim();

/** Things on the screen the words for a broken page (buddy-safety.js aboutApp) don't name. @param {string} text */
export const aboutScreen = (text) => /\b(picture|drawing|animation|video|film|lifter|figure|clock|text|font|colou?rs?|layout|overlap\w*|upside down)\b/.test(normal(text));

/** How a remark came to be one, when they plainly meant it for the app: by its word, or as the answer to "What went wrong?". */
const PLAIN = new Set(['note', 'feedback', 'why', 'coach']);
/** Any other is one only when it speaks of the app: other people are in the room, and after a workout everything said counts as feedback. @param {{by: string, text: string}} f */
export const forTheApp = ({ by, text }) => PLAIN.has(by) || aboutScreen(text) || aboutApp(text) || unhappy(text);

const FELT = /\b(pains?|painful|hurts?|hurting|sore\w*|aches?|ached|achy|aching|injur\w*|tweaked|sprain\w*|strain\w*|cramp\w*|numb\w*|tingl\w*|swollen|bleed\w*|bruis\w*|dizz\w*|faint|light ?headed|nause\w*|sick|ill|vomit\w*|headaches?|exhausted|sle(ep|pt)|hungover|hangover|doctors?|physio\w*|therap\w*|surger\w*|hospital|medic\w*|meds|pills?|cortisone|diagnos\w*|disease|cancer|diabet\w*|pregnan\w*|stress\w*|anxi\w*|depress\w*|suicid\w*)\b/;
const THEIRS = /\b(my|mine) (\w+ )?(arms?|forearms?|biceps?|triceps?|elbows?|wrists?|hands?|fingers?|shoulders?|neck|chest|ribs?|back|spine|hips?|legs?|thighs?|knees?|calf|calves|shins?|ankles?|foot|feet|toes?|heels?|head|heart|stomach|skin|blood|weight|body)\b/;
/** Is it about their body or how they feel? It takes some harmless ones ("my hands slip off the button") and can miss some. @param {string} text */
export const aboutThem = (text) => FELT.test(normal(text)) || THEIRS.test(normal(text)) || danger(text) !== null;
