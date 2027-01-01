/**
 * A press that is held has one home, src/kit/hold (ADR 0143): the release stops when anything else could time one. To time a press, code has to hear it begin.
 * So every place that hears a finger or a mouse go down is either in there or named here with what it is for; a new one is refused until somebody says that it isn't a hold.
 * Not seen: a hold by key alone, one timed by a style sheet, or one built into a place that is named here without a clock in the same statement.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

/** File: [how many such places, what they are]. Drags, and notes that somebody is there. */
const NOT_A_HOLD = {
  'src/effort-pop.js': [1, 'a touch on the target keeps it from tucking itself away'],
  'src/gauge.js': [1, 'the effort dial is dragged'],
  'src/kit/open/open.js': [1, 'a tap beside a box counts only when it began there'],
  'src/lift-lesson.js': [2, 'a swipe between two pictures: put on, and taken off'],
  'src/strength/look-round.js': [1, 'the lifter is turned and pinched'],
  'src/strength/main.js': [2, 'somebody is at the screen, whatever they press'],
  'src/strength/spot.js': [2, 'his own touch ends a scroll of ours'],
  'src/strength/tips.js': [1, 'a swipe between tips'],
  'src/update-note.js': [1, 'a touch means that he goes on, so nothing is brought back'],
  'src/views.js': [1, 'a swipe between views'],
};

const HOME = 'src/kit/hold/';
/** A press beginning, by its name in quotes or as an on… of an element. contextmenu is what Android sends after a long press. */
const DOWN = /(?<!new (?:Pointer|Mouse|Touch)?Event\(\s*)(['"`])(?:pointerdown|mousedown|touchstart|contextmenu)\1|\bon(?:pointerdown|mousedown|touchstart|contextmenu)\s*=/gi;
const CLOCK = /\b(?:setTimeout|setInterval|requestAnimationFrame|timeStamp|performance\.now)\b/;
const bare = (t) => t.replace(/\/\*[^]*?\*\/|<!--[^]*?-->/g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');

/** The rest of the statement that a press beginning stands in: to the bracket that closes it. */
function statement(t, at) {
  let deep = 0;
  for (let i = at; i < t.length; i += 1) if ('({['.includes(t[i])) deep += 1; else if (')}]'.includes(t[i]) && (deep -= 1) < 0) return t.slice(at, i);
  return t.slice(at);
}

/** What is wrong with a file, in words. */
function wrong(file, text, named = NOT_A_HOLD) {
  if (file.startsWith(HOME)) return [];
  const t = bare(text), found = [...t.matchAll(DOWN)], [most = 0] = named[file] ?? [], out = [];
  for (const m of found) if (CLOCK.test(statement(t, m.index))) out.push(`${file}: times a press by itself`);
  if (found.length > most) out.push(`${file}: hears a press begin in ${found.length} places, ${most} of them known`);
  return out;
}
const HOW = 'a press that is held comes from src/kit/hold (end.ts, repeat.ts). If this is a drag or something else, name it in NOT_A_HOLD here, with what it is for';

const root = new URL('../../', import.meta.url);
const ours = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.js', '*.mjs', '*.html'], { cwd: root, encoding: 'utf8' }).split('\n')
  .filter((f) => f && !/^(test|tools|metrics|docs|\.claude|\.github)\/|\/vendor\//.test(f));

test('no screen times a press by itself', () => {
  assert.ok(ours.includes('src/kit/hold/press.js') && ours.includes('ride.html') && ours.length > 200, `${ours.length} files read`);
  assert.deepEqual(ours.flatMap((f) => { let text; try { text = readFileSync(new URL(f, root), 'utf8'); } catch { return []; } return wrong(f, text); }), [], HOW);
});

/** Who may take the bare press: it says nothing of what it does, so a screen's hold comes from end.ts or repeat.ts. */
const BARE = { 'src/kit/hold/end.js': 'hold to end', 'src/kit/hold/repeat.js': 'hold to repeat', 'src/ride-bar.js': 'Pause: a tap that also acts when it is held, so nobody has to hold it' };
test('only these take the bare press, which says nothing of what it does', () => {
  const takes = ours.filter((f) => { try { return /['"][^'"]*hold\/press\.[jt]s['"]|^import[^;]*'\.\/press\.[jt]s'/m.test(readFileSync(new URL(f, root), 'utf8')); } catch { return false; } });
  assert.deepEqual(takes.sort(), Object.keys(BARE).sort(), HOW);
});

test('what is named here is still there', () => {
  for (const [file, [n, what]] of Object.entries(NOT_A_HOLD)) {
    assert.equal([...bare(readFileSync(new URL(file, root), 'utf8')).matchAll(DOWN)].length, n, `${file}: put its number right, or take its line out`);
    assert.ok(what.split(' ').length > 3, file);
  }
});

test('planted, each is caught: ways somebody would write a hold of their own', () => {
  const plants = {
    'the old way': "b.addEventListener('pointerdown', () => { t = setTimeout(go, 900); }); b.addEventListener('pointerup', () => clearTimeout(t));",
    'the timer in a function elsewhere': "b.addEventListener('pointerdown', begin);\nfunction begin() { t = setInterval(step, 80); }",
    'timed when it lifts': "b.addEventListener('mousedown', () => { at = Date.now(); }); b.addEventListener('mouseup', () => { if (Date.now() - at > 500) menu(); });",
    'a list of names': "for (const [type, fn] of [['touchstart', down], ['touchend', up]]) b.addEventListener(type, fn);",
    'as a property': 'b.onpointerdown = down;',
    'written into the page': '<button onpointerdown="down()">Go</button>',
    'Android\'s own long press': "b.addEventListener('contextmenu', openMenu);",
    'in double quotes': 'b.addEventListener("pointerdown", down);',
  };
  for (const [what, code] of Object.entries(plants)) assert.ok(wrong('src/new-screen.js', code).length, what);
  assert.ok(wrong('src/gauge.js', "s.addEventListener('pointerdown', (e) => { drag(e); t = setTimeout(go, 500); });").length, 'a clock in a place that is known as a drag');
  assert.ok(wrong('src/gauge.js', `${"s.addEventListener('pointerdown', drag);".repeat(2)}`).length, 'a second place in a known file');
});

test('and what is no hold passes', () => {
  for (const code of ["b.addEventListener('click', () => setTimeout(go, 900));", "b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); setTimeout(up, 900);", '/* on pointerdown it waits: setTimeout */ // \'pointerdown\'', "holdToRepeat(b, step);", "b.addEventListener('pointerup', go);"]) assert.deepEqual(wrong('src/new-screen.js', code), [], code);
  assert.deepEqual(wrong('src/gauge.js', "s.addEventListener('pointerdown', drag); setTimeout(teach, 900);"), []);
});
