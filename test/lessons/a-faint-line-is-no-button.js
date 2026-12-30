/**
 * Lesson, from the owner's catch of Dec 29: "The option to change weights is not apparent in the ui". A tap on a weight had worked for two
 * days, and all that said so was a dotted line under it, in the color of the lines between rows. What can be pressed is filled, framed,
 * or in the color of a link: a faint line under it says nothing.
 */
const FAINT = /border-bottom:[^;}]*\b(?:dotted|dashed)\s+var\(--(?:rule|edge|track|muted)\)|text-decoration(?:-color)?:[^;}]*\b(?:dotted|dashed)\b[^;}]*var\(--(?:rule|edge|track|muted)\)/g;

/** Every dotted or dashed line under something, in a color made for what is not read. @param {string} code a file of the app @returns {{line: number, what: string}[]} */
export function look(code) {
  return [...code.matchAll(FAINT)].map((m) => ({ line: code.slice(0, m.index).split('\n').length, what: `${code.slice(code.lastIndexOf('}', m.index) + 1, m.index).split('{')[0].trim().slice(-60)}: ${m[0]}` }));
}

/** What he saw, as it stood: the judge has to catch it. */
export const caught = [
  '.st-tile-set > .st-tile-load { padding-bottom: 3px; border-bottom: 2px dotted var(--rule); }',
  '.st-day-lifts .st-tile-set > .st-day-lb { border-bottom: 2px dotted var(--rule); }',
];

/** What replaced it, and lines that were never the fault: the judge has to let them pass. */
export const fine = [
  '.st-lbs { position: relative; display: grid; border-radius: 13px; background: var(--track); }',
  '.st-plan > li { display: grid; border-top: 1px solid var(--rule); }', // a line between rows
  '.ap-shut { border: 1px dashed var(--rule); }', // a frame round a place that is still empty
  '.tagline a { color: inherit; text-decoration: underline dotted; text-underline-offset: 3px; }', // a link in its sentence, as strong as its words
];
