/**
 * Lesson, from the owner's catch of Dec 22: the big heart rate number "is off centered because it gets pushed by the label of BPM".
 * What is centred holds the number and nothing else: a unit or a word after it in the same text is centred with it, so the number
 * stands aside, and moves whenever its width changes.
 */
const OPEN = /<text\b/g;

/** Every centred text of a drawing with something joined on after its first words. @param {string} code a file of the app @returns {{line: number, what: string}[]} */
export function look(code) {
  const out = [];
  for (const m of code.matchAll(OPEN)) {
    const end = code.indexOf('</text>', m.index);
    if (end < 0) continue;
    const text = code.slice(m.index, end);
    const joined = text.indexOf('<tspan');
    if (joined < 0 || !text.slice(0, joined).includes('text-anchor="middle"')) continue;
    if (/^<tspan[^>]*\sx=/.test(text.slice(joined))) continue; // a piece with a place of its own pushes nothing
    out.push({ line: code.slice(0, m.index).split('\n').length, what: text.slice(0, 60) });
  }
  return out;
}

/** What he saw and named, as it stood: the judge has to catch it. */
export const caught = [
  '<text class="cl-big" x="${CX}" y="150" text-anchor="middle">${m.value ?? \'--\'}<tspan class="cl-unit" dx="4">${unit}</tspan></text>',
  '<text class="cl-big dl-big" x="${CX}" y="${CY - 22}" text-anchor="middle">${m.value ?? \'--\'}<tspan class="cl-unit" dx="4">${unit}</tspan></text>',
];

/** What replaced it, and what never had the fault: the judge has to let it pass. */
export const fine = [
  '<text class="cl-big ${cls}" x="${CX - 1}" y="${y}" text-anchor="middle">${m.value ?? \'--\'}</text>',
  '<text class="ss-t" x="${l - 2}" y="${f1(base)}" style="font-size:${f1(size)}px">${t}<tspan class="ss-left" dx="8">left</tspan></text>', // starts at its left edge: the word after it moves, the number doesn't
];
