/** The library's plain button (src/part-action.js): exactly the HTML it is given, what follows from its values, and no way to write a lie beside them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { action, DOES } from '../../src/part-action.js';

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
const scripts = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], { cwd: SRC, encoding: 'utf8' }).split('\n').filter((f) => /\.m?js$/.test(f) && !f.includes('/vendor/') && f !== 'src/part-action.js').map((f) => [f, readFileSync(new URL(f, SRC), 'utf8')]);

test('every call in the app says what its press does, so no button waits for its screen to be refused', () => {
  let n = 0;
  for (const [f, t] of scripts) if (/import \{ action \} from/.test(t)) for (const m of t.matchAll(/(?<![\w.])action\(/g)) {
    const call = t.slice(m.index, through(t, m.index + 6) + 1), does = /\{ does(?:: ([^]*?))?, /.exec(call); n += 1;
    assert.ok(does, `${f}: ${call.slice(0, 80)} doesn't say what it does`);
    if (/^'\w+'$/.test(does[1] ?? '')) assert.ok(Object.hasOwn(DOES, does[1].slice(1, -1)), `${f}: ${does[1]}`);
    assert.doesNotMatch(call, /'aria-(label|labelledby|pressed|expanded|checked|selected|current|haspopup)'|\brole:/, `${f}: ${call.slice(0, 80)}`);
  }
  assert.ok(n > 50, `only ${n} calls found: does this still read them?`);
});

/** Buttons that read like plain ones here and aren't, such as one whose picture is in a value: a piece of its text, and why. None today. */
const OTHERS = {};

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
  assert.deepEqual(found, [], 'draw it with action() from src/part-action.js, or, if it holds more than words, name it in OTHERS here with why');
});
