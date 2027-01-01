/**
 * A press that is held has one home, src/kit/hold (ADR 0143). To time a press, code has to hear it begin: so every place that hears a finger or a mouse go down is in there or
 * named here with what it is for. Not seen: a hold by key alone, one timed by a style sheet, or one built into a place that is named here without a clock in the same statement.
 */
import { bare, place, type Found } from '../../kit/code.ts';

export const how = 'src/kit/hold: end.ts holds to end, repeat.ts holds to repeat. press.ts is the bare press, which says nothing of what it does: only those two take it.';
/** The bare press, and the two that say what it does. */
export const not = /^src\/kit\/hold\/(press|end|repeat)\.ts$/;
/** A press beginning, by its name in quotes or as an on… of an element. contextmenu is what Android sends after a long press. */
const DOWN = /(?<!new (?:Pointer|Mouse|Touch)?Event\(\s*)(['"`])(?:pointerdown|mousedown|touchstart|contextmenu)\1|\bon(?:pointerdown|mousedown|touchstart|contextmenu)\s*=/gi;
const CLOCK = /\b(?:setTimeout|setInterval|requestAnimationFrame|timeStamp|performance\.now)\b/;

/** The rest of the statement that a press beginning stands in: to the bracket that closes it. */
function statement(t: string, at: number): string {
  let deep = 0;
  for (let i = at; i < t.length; i += 1) if ('({['.includes(t[i])) deep += 1; else if (')}]'.includes(t[i]) && (deep -= 1) < 0) return t.slice(at, i);
  return t.slice(at);
}
export function look(code: string, file: string): Found[] {
  const t = bare(code, file);
  if (file.endsWith('.css')) return [];
  return [...[...t.matchAll(DOWN)].map((m) => (CLOCK.test(statement(t, m.index)) ? { ...place(t, m.index, 'times a press by itself'), always: true } : place(t, m.index, 'hears a press begin'))),
    ...[...t.matchAll(/['"](?:[^'"]*hold|\.)\/press\.[jt]s['"]/g)].map((m) => ({ ...place(t, m.index, 'takes the bare press'), always: file !== 'src/ride-bar.ts' }))];
}

/** Drags, and notes that somebody is there: how many such places a file has, and what they are. */
export const known = [
  ['src/effort-pop.ts', 1, 'a touch on the target keeps it from tucking itself away'],
  ['src/gauge.ts', 1, 'the effort dial is dragged'],
  ['src/kit/open/open.ts', 1, 'a tap beside a box counts only when it began there'],
  ['src/lift-lesson.ts', 2, 'a swipe between two pictures: put on, and taken off'],
  ['src/strength/look-round.ts', 1, 'the lifter is turned and pinched'],
  ['src/strength/main.ts', 2, 'somebody is at the screen, whatever they press'],
  ['src/strength/spot.ts', 2, 'his own touch ends a scroll of ours'],
  ['src/strength/tips.ts', 1, 'a swipe between tips'],
  ['src/update-note.ts', 1, 'a touch means that he goes on, so nothing is brought back'],
  ['src/views.ts', 1, 'a swipe between views'],
  ['src/ride-bar.ts', 'takes the bare press', 'Pause: a tap that also acts when it is held, so nobody has to hold it'],
];

export const caught = [
  "b.addEventListener('pointerdown', () => { t = setTimeout(go, 900); });", // the old way
  "b.addEventListener('pointerdown', begin);\nfunction begin() { t = setInterval(step, 80); }", // the timer in a function elsewhere
  "b.addEventListener('mousedown', () => { at = Date.now(); }); b.addEventListener('mouseup', () => { if (Date.now() - at > 500) menu(); });", // timed when it lifts
  "for (const [type, fn] of [['touchstart', down], ['touchend', up]]) b.addEventListener(type, fn);", 'b.onpointerdown = down;', ['new.html', '<button onpointerdown="down()">Go</button>'],
  "b.addEventListener('contextmenu', openMenu);", 'b.addEventListener("pointerdown", down);', "import { press } from './kit/hold/press.ts';", ['src/kit/hold/mine.ts', "import { press } from './press.ts';"],
];
export const fine = ["b.addEventListener('click', () => setTimeout(go, 900));", "b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); setTimeout(up, 900);", '/* on pointerdown it waits: setTimeout */ // \'pointerdown\'', 'holdToRepeat(b, step);', "b.addEventListener('pointerup', go);", "import { holdToEnd } from './kit/hold/end.ts';"];
/** A clock in a place that is known as a drag, and the bare press in place of the drag. */
export const never = ["s.addEventListener('pointerdown', (e) => { drag(e); t = setTimeout(go, 500); });", "import { press } from './kit/hold/press.ts';"].map((t) => ['src/gauge.ts', t]);
