/**
 * Is this about somebody's body or health? For what stays on the device (sort-talk.js, idea.js); buddy-safety.js, which stops a set, looks for less.
 * It misses a lot: of 60 made-up mentions by a writer who hadn't seen it, two in three ("yeah that spot again", "sugar's low"). So nothing goes only because it finds nothing.
 * It also takes 10 of 60 harmless lines for one ("keep my back flat?"), so where a line has been read, only how somebody feels counts here, not a part of the body.
 */
import { danger } from './buddy-safety.js';

const PARTS = 'knees?|shoulders?|back|elbows?|wrists?|hips?|neck|spine|ankles?|hamstrings?|groin|chest|ribs?|foot|feet|stomach|heads?|skin|hearts?|pressure|shots?';
const FEELS = 'pains?|painful|hurts?|hurting|sore\\w*|ache[sd]?|achy|aching|injur\\w*|dizzy|faint|sick|ill|nausea\\w*|tired|exhausted|energy|sle(ep|pt)\\w*|doctors?|physio\\w*|surger\\w*|medic\\w*|meds|pills?|cortisone|blood|diabet\\w*|pregnan\\w*|stress\\w*|anxi\\w*|depress\\w*|hangover|hungover|bleed\\w*|bruis\\w*|numb\\w*|cramp\\w*|strain\\w*|sprain\\w*';
const HEALTH = new RegExp(`\\b(${PARTS}|${FEELS})\\b`, 'i');
const FELT = new RegExp(`\\b(${FEELS})\\b`, 'i');
export const aboutBody = (text) => HEALTH.test(text) || danger(text) !== null;

/** For a line that somebody has read (sort-talk.js). @param {string} text */
export const feltWords = (text) => FELT.test(text) || danger(text) !== null;
