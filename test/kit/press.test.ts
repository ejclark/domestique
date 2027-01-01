/** The kit's plain button (src/kit/press, ADR 0145): exactly what it is given, what follows from its values, no way to write a lie beside them, and no plain button written any other way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { action, actionNode, DOES } from '../../src/kit/press/button.ts';

const END = (does) => ` data-part="atom.action" data-does="${does}"`;

test('it writes what it is given, in that order, says which part it is and what a press does', () => {
  assert.equal(action('Try again', { does: 'run', class: 'dv-go', 'data-do': 'copy', type: 'button' }), `<button class="dv-go" data-do="copy" type="button"${END('run')}>Try again</button>`);
});

test('disabled is there or not; data says true and false in words; 0 and an empty value are values', () => {
  assert.equal(action('Back', { does: 'open', disabled: true }), `<button disabled${END('open')}>Back</button>`);
  assert.equal(action('Back', { does: 'open', disabled: false, id: undefined, name: null }), `<button${END('open')}>Back</button>`);
  assert.equal(action('Open', { does: 'open', 'data-n': 0, 'data-open': '', 'data-on': true }), `<button data-n="0" data-open="" data-on="true"${END('open')}>Open</button>`);
});

test('a button without a type stays one without, so it still sends its form', () => {
  assert.doesNotMatch(action('Save', { does: 'save' }), /type=/);
});

test('open and its name follow from values: whether it stands open, and what the name says behind the words', () => {
  assert.equal(action('Hide it', { does: 'open', open: true }), `<button aria-expanded="true"${END('open')}>Hide it</button>`);
  assert.equal(action('See it', { does: 'open', open: false }), `<button aria-expanded="false"${END('open')}>See it</button>`);
  assert.equal(action('Remove', { does: 'delete', about: ' the red one' }), `<button aria-label="Remove the red one"${END('delete')}>Remove</button>`);
});

test('its name holds its words, wherever they stand in it', () => {
  assert.equal(action('How am I doing?', { does: 'run', named: 'Ask the coach: how am I doing, and what next?' }), `<button aria-label="Ask the coach: how am I doing, and what next?"${END('run')}>How am I doing?</button>`);
  assert.throws(() => action('Next day', { does: 'open', named: 'Delete the plan' }), /leaves out its words/);
  assert.throws(() => action('1', { does: 'save', named: '11 reps' }), /leaves out its words/, 'whole words: 1 isn\'t in 11');
  assert.match(action('−', { does: 'save', named: 'Lighter' }), /aria-label="Lighter"/, 'a sign has no word to hold');
  assert.equal(action('Use 8', { does: 'save', named: undefined, about: null }), `<button${END('save')}>Use 8</button>`, 'nothing given is nothing said, as with its other values');
});

test('as an element it is the same button, and one press is one call', () => {
  const made = [], doc = { createElement: (tag) => { const b = { tag, marks: [], on: [], setAttribute: (k, v) => b.marks.push([k, v]), addEventListener: (...a) => b.on.push(a) }; made.push(b); return b; } };
  const go = () => {}, is = { does: 'delete', type: 'button', class: undefined, hidden: true, disabled: false, 'data-n': true, open: false, about: ' the red one' };
  const b = actionNode('Remove', is, go, doc);
  assert.equal(`<${b.tag}${b.marks.map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${v}"`)).join('')}>${b.textContent}</${b.tag}>`, action('Remove', is));
  assert.deepEqual([made.length, b.on], [1, [['click', go]]]);
  assert.equal(actionNode('Go', { does: 'run' }, null, doc).on.length, 0);
  assert.throws(() => actionNode('Go', {}, go, doc), /say what the press does/);
});

test('a lie is refused: each of these could be written when the button took any attribute', () => {
  const lies = {
    'nothing said of what it does': ['Forget these', {}],
    'a word nobody knows': ['Forget these', { does: 'forget' }],
    'a word that every object has': ['Forget these', { does: 'toString' }],
    'pressed, on a button that only opens': ['How it works', { does: 'open', 'aria-pressed': 'true' }],
    'the name of another button': ['Next day', { does: 'open', 'aria-label': 'Delete the plan' }],
    'looks on, says off': ['Louder', { does: 'run', class: 'td-quiet is-on' }],
    'open written by hand': ['See it', { does: 'open', 'aria-expanded': 'false' }],
    'open that is a word': ['See it', { does: 'open', open: 'false' }],
    'dressed as something else': ['Louder', { does: 'run', role: 'switch' }],
    'another part\'s name': ['Louder', { does: 'run', 'data-part': 'atom.number' }],
    'two attributes in one': ['Louder', { does: 'run', 'id="x" aria-pressed': 'true' }],
    'a picture': ['<svg></svg>', { does: 'open' }],
    'no words': [' ', { does: 'open' }],
  };
  for (const [what, [words, is]] of Object.entries(lies)) assert.throws(() => action(words, is), /^Error: atom\.action: /, what);
  assert.throws(() => action('Forget these'), 'no values at all');
  assert.equal(action('Go', { does: 'run', class: 'a" aria-pressed="true' }), `<button class="a&quot; aria-pressed=&quot;true"${END('run')}>Go</button>`, 'a quote ends no value');
});

/** From an opening bracket to the one that closes it, over strings and the ${…} in them. A lone apostrophe, in a comment, ends with its line. */
function through(t, at) {
  let deep = 0;
  for (let i = at; i < t.length; i += 1) {
    const c = t[i];
    if (c === "'" || c === '"') { for (i += 1; i < t.length && t[i] !== c && t[i] !== '\n'; i += 1) if (t[i] === '\\') i += 1; } else if (c === '`') { for (i += 1; i < t.length && t[i] !== '`'; i += 1) if (t[i] === '\\') i += 1; else if (t[i] === '$' && t[i + 1] === '{') i = through(t, i + 1); } else if ('({['.includes(c)) deep += 1; else if (')}]'.includes(c) && (deep -= 1) === 0) return i;
  }
  return t.length;
}
const SRC = new URL('../../', import.meta.url);
const scripts = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], { cwd: SRC, encoding: 'utf8' }).split('\n').filter((f) => /\.m?[jt]s$/.test(f) && !f.includes('/vendor/') && !f.startsWith('src/kit/press/')).map((f) => [f, readFileSync(new URL(f, SRC), 'utf8')]);

test('every call in the app says what its press does, so no button waits for its screen to be refused', () => {
  let n = 0;
  for (const [f, t] of scripts) if (/import \{[^}]*\baction(Node)?\b[^}]*\} from/.test(t)) for (const m of t.matchAll(/(?<![\w.])action(Node)?\(/g)) {
    const call = t.slice(m.index, through(t, m.index + m[0].length - 1) + 1), does = /\{ does(?:: ([^]*?))?, /.exec(call); n += 1;
    assert.ok(does, `${f}: ${call.slice(0, 80)} doesn't say what it does`);
    if (/^'\w+'$/.test(does[1] ?? '')) assert.ok(Object.hasOwn(DOES, does[1].slice(1, -1)), `${f}: ${does[1]}`);
    assert.doesNotMatch(call, /'aria-(label|labelledby|pressed|expanded|checked|selected|current|haspopup)'|\brole:/, `${f}: ${call.slice(0, 80)}`);
  }
  assert.ok(n > 50, `only ${n} calls found: does this still read them?`);
});

const HOW = `We have this button. Draw it with the kit, src/kit/press/button.ts: action() writes text (a page's HTML holds what it writes), actionNode() makes an element. Held for a time: src/kit/hold.
None of them fits, because it stays pressed, picks one of several or holds a picture? Name it in this file with why, in a few words: OTHERS (text in a script), IN_PAGES (a page) or MADE (made by code). Those lists are what the kit doesn't have yet.`;

/** Buttons that read like plain ones here and aren't, such as one whose picture is in a value: a piece of its text, and why. None today. */
const OTHERS: Loose = {};

/** The plain buttons that a script writes by hand as HTML text: a tag that says nothing of staying pressed, round nothing but words. */
function byHand(t) {
  const out = [];
  for (const m of t.matchAll(/<button(?![\w-])/g)) {
    let bare = '';
    for (let i = m.index; i < t.length && !bare.endsWith('</button>'); i += 1) if (t[i] === '$' && t[i + 1] === '{') { const to = through(t, i + 1); bare += `{${/\b(icon|svg|picture\w*)\(|<\w/i.test(t.slice(i, to)) ? '<i' : ''}}`; i = to; } else bare += t[i];
    const [, tag, words] = /^<button((?:"[^"]*"|[^">])*)>([^]*)<\/button>$/.exec(bare) ?? [];
    if (tag === undefined || /aria-(pressed|current|haspopup)|role=/.test(tag) || !words.trim() || /<\w/.test(words) || /<i\}/.test(tag)) continue;
    out.push(bare);
  }
  return out;
}

test('a script it can\'t follow doesn\'t hold it up', () => {
  for (const t of ['`<button>${x /* it\'s */}Go</button>`', '`<button>${x // it\'s\n}Go</button>`', '`<button>${', '`<button']) byHand(t);
});

test('no script writes a plain button by hand: the library draws it', () => {
  assert.equal(byHand('`<p>a</p><button type="button" class="${on ? "a" : "b"}"${x > 1 ? \' disabled\' : \'\'}>Go ${n}</button>`').length, 1);
  assert.equal(byHand('`<button type="button" aria-pressed="${on}">Go</button><button>${icon(\'a\')}Go</button><button><b>a</b></button><button-row>x</button-row><button aria-label="x"></button>`').length, 0, 'these are other parts');
  const found = scripts.flatMap(([f, t]) => byHand(t).filter((b) => !Object.keys(OTHERS).some((k) => b.includes(k))).map((b) => `${f}: ${b.slice(0, 100)}`));
  assert.deepEqual(found, [], HOW);
});

/** In a page: no plain button, though it holds only words. By id or by the attribute that marks the group, and why. */
const IN_PAGES = { 'strength.html': Object.fromEntries(['shoulders', 'arms', 'core', 'chest', 'back', 'legs'].map((a) => [`body-${a}`, 'picks one of six: body-ui.js marks it'])), 'ride.html': {
  'data-plan': 'picks one of several', 'data-cue': 'picks one of several', 'adj-hr': 'picks one of two', 'adj-power': 'picks one of two', 'plan-level': 'shows a value, and its name can\'t hold it',
  start: 'held to finish: src/kit/hold draws it', 'effort-down': 'held: src/kit/hold draws it', 'effort-up': 'held: src/kit/hold draws it', 'sheet-down': 'held: src/kit/hold draws it', 'sheet-up': 'held: src/kit/hold draws it', 'adj-narrow': 'held: src/kit/hold draws it', 'adj-widen': 'held: src/kit/hold draws it',
} };
const list = (...what) => execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', ...what], { cwd: SRC, encoding: 'utf8' }).split('\n').filter((f) => f && !f.includes('/vendor/'));
const pages = list(':(glob)*.html').map((f) => [f, readFileSync(new URL(f, SRC), 'utf8')]);

/** What is wrong with a page's buttons, in words: each plain one is, letter for letter, what action() writes from its own values. */
function wrongIn(html, named = IN_PAGES['ride.html']) {
  const out = [];
  for (const [whole, tag, words] of html.replace(/<!--[^]*?-->/g, '').matchAll(/<button(?![\w-])((?:"[^"]*"|[^">])*)>([^]*?)<\/button>/g)) {
    const has = Object.fromEntries([...tag.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? true]));
    const ours = has['data-part'] === 'atom.action';
    if (!ours && (!words.trim() || /<\w/.test(words) || has['aria-pressed'] || has['aria-current'] || has.role || Object.keys(named).some((k) => k === has.id || k in has))) continue;
    const { 'data-part': _, 'data-does': does, ...rest } = has, is = { does };
    for (const [k, v] of Object.entries(rest)) if (k === 'aria-expanded') is.open = v === 'true'; else if (k === 'aria-label') is[v.startsWith(words) ? 'about' : 'named'] = v.startsWith(words) ? v.slice(words.length) : v; else is[k] = v;
    try { const right = action(words, is); if (right !== whole) out.push(`${whole.slice(0, 120)}\n  write it as ${right}`); } catch (e) { out.push(`${whole.slice(0, 120)}\n  ${e.message}${does ? '' : `. Then it is ${action(words, { ...is, does: 'run' }).replace('"run"', '"…"')}`}`); }
  }
  return out;
}

test('no page writes a plain button of its own: each is letter for letter what the kit writes', () => {
  assert.deepEqual(pages.flatMap(([f, t]) => wrongIn(t, IN_PAGES[f] ?? {}).map((w) => `${f}: ${w}`)), [], HOW);
  for (const f of ['ride.html', 'strength.html']) assert.ok(pages.find(([p]) => p === f)[1].match(/data-part="atom\.action"/g).length > 30, `does this still read ${f}?`);
});

/**
 * Made by code: 'button' as the first word handed to any function of a file's own, whatever it is called (createElement, el, make), not to a question such as closest('button').
 * How many in a file, and what they are. Not seen: a tag name that is held in a value.
 */
const MADE = { 'src/start-steps.ts': [1, 'a workout card: a drawing and five lines, picked'], 'src/how-said-page.ts': [1, 'a word he marks as not true: stays pressed'],
  'src/strength/main.ts': [1, 'a lift on the card of the day: its picture and its numbers'], 'src/strength/front.ts': [1, 'a lift of the day, small: a picture, picked'], 'src/strength/body-ui.ts': [2, 'a lift with its picture, and a part of the body with its bar'],
  'src/strength/finish/page.ts': [1, 'how hard it was, one to ten: a bar that stays pressed'], 'src/strength/lift-tile.ts': [1, 'a tile\'s own: a sign with a word under it, or its picture'], 'src/strength/live-ui.ts': [1, 'a weight to choose: its name, a bar and a time'],
  'src/strength/look-round.ts': [1, 'a side to see him from: stays pressed'], 'src/strength/peek-ui.ts': [1, 'the lifter himself, small: a picture'], 'src/strength/position-ui.ts': [1, 'a step of the way in: the one he is on is marked'],
  'src/strength/settings-ui.ts': [1, 'picks one of a few, each with a line under it'], 'src/strength/technique-ui.ts': [1, 'a picture of the lift with its name'], 'src/strength/tips.ts': [1, 'an arrow: a picture and no words'] };
const madeIn = (t) => [...t.matchAll(/(?:\bcreateElement|(?<![.\w$])[\w$]+)\(\s*(['"`])button\1/g)].length;
test('no script makes a button of its own out of an element', () => {
  for (const [f, t] of scripts) assert.equal(madeIn(t), MADE[f]?.[0] ?? 0, `${f} makes ${madeIn(t)} by hand, ${MADE[f]?.[0] ?? 0} of them known. ${HOW}`);
});

test('planted, each is caught: ways somebody would write a plain button of their own; and what is another part passes', () => {
  for (const html of ['<button>Copy version</button>', '<button id="x" class="fit-use" type="button">Copy version</button>', '<button\n id="x">Copy</button>', '<button data-part="atom.action">Copy</button>', '<button data-part="atom.action" data-does="copy">Copy</button>',
    '<button data-does="send" data-part="atom.action">Copy</button>', '<button aria-label="Delete all" data-part="atom.action" data-does="send">Copy</button>', '<button class="is-on" data-part="atom.action" data-does="run">Louder</button>', '<button data-part="atom.action" data-does="open"><svg></svg></button>']) assert.equal(wrongIn(html).length, 1, html);
  assert.match(wrongIn('<button id="x">Copy</button>')[0], /<button id="x" data-part="atom\.action" data-does="…">Copy<\/button>/, 'it says what to write');
  for (const html of ['<button data-plan="vo2">5 min</button>', '<button id="start">Start ride</button>', '<button aria-pressed="false">Pause</button>', '<button><b>A</b> card</button>', '<button id="lab-open"></button>', '<!-- <button>Old</button> -->', action('Copy', { does: 'send', id: 'x', hidden: true })]) assert.deepEqual(wrongIn(html), [], html);
  for (const js of ["document.createElement('button')", 'doc.createElement("button")', "el('button', { textContent: 'Go' })", "const b = make('button', { type: 'button', textContent: 'Copy report' });", 'h(\n  `button`, {})', "box.append(tag('button'))"]) assert.equal(madeIn(js), 1, js);
  for (const js of ["el('div')", "e.target.closest('button')", "root.querySelectorAll('button')", "act.matches('button')"]) assert.equal(madeIn(js), 0, js);
});

test('what is named here is still there', () => {
  const named = Object.entries(IN_PAGES).flatMap(([f, all]) => Object.entries(all).map(([k, why]) => [f, k, why]));
  for (const [k, why] of [...named.map(([, k, why]) => [k, why]), ...Object.entries(OTHERS), ...Object.entries(MADE).map(([f, [, w]]) => [f, w])]) assert.ok(why.split(' ').length > 3, `${k}: say why no part of the kit fits, in a few words`);
  for (const [f, k] of named) { const t = pages.find(([p]) => p === f)[1]; assert.ok(t.includes(`id="${k}"`) || t.includes(` ${k}="`), `${k}: take its line out`); }
});
