/** Open and close (src/kit/open, ADR 0146): a box and a panel keep their rules, and nothing outside opens or shuts something by hand. A real browser is asked in tools/e2e/opens.mts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { box, panel, redraw } from '../../src/kit/open/open.js';
import { fakeDoc, tapBeside } from '../../tools/evals/fake-dom.mjs';

const at = (x, y) => ({ clientX: x, clientY: y });
function aBox(o = {}) {
  const doc = fakeDoc({ dialogs: ['b'] }), dialog = doc.getElementById('b'), said = [];
  return { doc, dialog, said, b: box(dialog, { track: { open: () => said.push('open'), close: (why) => said.push(why) }, ...o }) };
}

test('a box says why it went, whoever shut it, and an old reason never goes with the next one', () => {
  const { dialog, said, b } = aBox();
  b.open(); b.open(); dialog.pressEscape();
  b.open(); b.because('close-button'); dialog.close();
  b.open(); b.because('completed'); b.close('close-button'); b.close('completed');
  b.open(); dialog.close();
  assert.deepEqual(said, ['open', 'escape', 'open', 'close-button', 'open', 'close-button', 'open', 'programmatic']);
  assert.equal(b.isOpen, false);
});

test('a tap beside it shuts it only where that loses nothing, and only when it began there', () => {
  const plain = aBox(); plain.b.open(); tapBeside(plain.dialog); assert.equal(plain.b.isOpen, true, 'not asked for');
  const { dialog, b, said } = aBox({ beside: true }), edge = dialog.getBoundingClientRect();
  b.open();
  const send = (type, p, target = dialog) => dialog.dispatchEvent({ type, target, ...p });
  send('pointerdown', at(200, 500), {}); send('click', at(200, 40)); assert.equal(b.isOpen, true, 'a drag that slipped off');
  send('pointerdown', at(200, 40)); send('click', at(200, 500)); assert.equal(b.isOpen, true, 'and one that came in');
  for (const p of [at(edge.left, edge.top), at(edge.right, edge.bottom)]) { send('pointerdown', p); send('click', p); assert.equal(b.isOpen, true, 'its own edge'); }
  for (const p of [at(-1, 400), at(401, 400), at(200, 299), at(200, 801)]) { b.open(); send('pointerdown', p); send('click', p); assert.equal(b.isOpen, false, JSON.stringify(p)); }
  assert.ok(said.filter((s) => s !== 'open').every((s) => s === 'backdrop'));
});

test('what has to stop with a box stops however it is shut; with its opener gone the place goes where it was told', () => {
  let stopped = 0; const place = []; const { doc, dialog, b } = aBox({ onShut: () => { stopped += 1; }, back: () => ({ focus: () => place.push('back') }) });
  b.open(); dialog.pressEscape(); b.open(); b.close('close-button');
  assert.deepEqual([stopped, place.length], [2, 2]);
  doc.activeElement = doc.getElementById('its opener'); b.open(); b.close('close-button');
  assert.equal(place.length, 2, 'the browser gave it back already');
  doc.activeElement = { in: dialog }; dialog.contains = (x) => x.in === dialog; b.open(); b.close('close-button'); assert.equal(place.length, 3, 'its own button has it while it slides out');
});

/** Just enough of a page for a panel. */
function aPage() {
  const heard = new Set(), doc = { body: {}, activeElement: null, box: null, querySelector: () => doc.box, addEventListener: (_, f) => heard.add(f), removeEventListener: (_, f) => heard.delete(f) };
  const press = (key) => { const e = { key, defaultPrevented: false, preventDefault() { e.defaultPrevented = true; } }; for (const f of [...heard]) f(e); return e.defaultPrevented; };
  const el = (id) => { const e = { id, on: {}, marks: {}, seen: true, checkVisibility: () => e.seen, contains: (x) => x?.in === e, setAttribute: (k, v) => { e.marks[k] = v; }, addEventListener: (t, f) => { e.on[t] = f; }, focus: () => { doc.activeElement = e; } }; return e; };
  const pair = (id, o = {}) => { const btn = el(`${id}-b`), what = el(id), seen = []; return { btn, what, seen, p: panel(btn, what, { show: (to) => { seen.push(to); what.seen = to; }, doc, ...o }) }; };
  return { doc, press, pair, el, heard };
}

test('a panel: the button says what stands, from the value that shows it', () => {
  const { pair } = aPage(), { btn, seen, p } = pair('list', { words: { open: ['Done', ', keep it'], shut: ['Change', ' it'] } });
  assert.deepEqual([btn.marks, btn.textContent, seen], [{ 'aria-controls': 'list', 'aria-expanded': 'false', 'aria-label': 'Change it' }, 'Change', []]);
  btn.on.click(); assert.deepEqual([btn.marks['aria-expanded'], btn.marks['aria-label'], btn.textContent, p.isOpen], ['true', 'Done, keep it', 'Done', true]);
  p.open(); btn.on.click(); p.close(); assert.deepEqual([seen, btn.marks['aria-expanded'], btn.textContent], [[true, false], 'false', 'Change']);
  assert.equal(pair('own', { press: false }).btn.on.click, undefined);
});

test('Escape shuts the newest panel, one at a time, and leaves it alone while a box stands over it', () => {
  const { pair, press, doc, heard } = aPage(), a = pair('a'), b = pair('b');
  assert.equal(press('Escape'), false, 'nothing is open');
  a.p.open(); b.p.open(); press('Enter'); assert.ok(a.p.isOpen && b.p.isOpen);
  doc.box = {}; press('Escape'); assert.ok(b.p.isOpen); doc.box = null;
  assert.equal(press('Escape'), true); assert.deepEqual([a.p.isOpen, b.p.isOpen], [true, false]);
  press('Escape'); assert.equal(a.p.isOpen, false); assert.equal(heard.size, 0);
  a.p.open(); b.p.open(); a.p.close(); press('Escape'); assert.equal(b.p.isOpen, false, 'the older one went first');
});

test('the place comes back to the button when it was in there and is gone with it, and only then', () => {
  const { pair, doc, el } = aPage(), { btn, what, p } = pair('a');
  p.open(); const inside = el('in'); inside.in = what; doc.activeElement = inside;
  p.close(); assert.equal(doc.activeElement, inside, 'still to be seen, like the workout that was picked');
  p.open(); inside.seen = true; inside.checkVisibility = () => what.seen; p.close(); assert.equal(doc.activeElement, btn);
  const far = el('far'); far.seen = false; p.open(); doc.activeElement = far; p.close(); assert.equal(doc.activeElement, far, 'not its own to move');
});

test('a screen drawn anew keeps its folds and the place, by id or by what a thing is marked with, and nothing else opens', () => {
  const doc = { activeElement: null }, node = (localName, o = {}) => ({ localName, id: '', dataset: {}, textContent: '', querySelector: () => (o.words ? { textContent: o.words } : null), focus() { doc.activeElement = this; }, ...o });
  const screen = () => [node('details', { words: 'What is copied' }), node('details', { words: 'Who sees it' }), node('details', { id: 'mine' }), node('summary', { textContent: 'What is copied' }), node('button', { dataset: { do: 'copy' } }), node('button', { dataset: { do: 'leave' } }), node('a', { textContent: 'More' }), node('a', { textContent: 'More' }), node('details', { words: 'Who sees it' })];
  const root = { ownerDocument: doc, nodes: screen(), contains: (x) => root.nodes.includes(x), querySelectorAll: (q) => root.nodes.filter((n) => (q === 'details[open]' ? n.localName === 'details' && n.open : n.localName === q)), set innerHTML(h) { root.nodes = screen(); root.html = h; } };
  const standing = () => root.nodes.map((n) => Boolean(n.open));
  root.nodes[0].open = root.nodes[2].open = true; doc.activeElement = root.nodes[5];
  redraw(root, 'new'); assert.deepEqual([root.html, standing(), root.nodes.indexOf(doc.activeElement)], ['new', [true, false, true, false, false, false, false, false, false], 5]);
  doc.activeElement = root.nodes[3]; redraw(root, 'again'); assert.equal(root.nodes.indexOf(doc.activeElement), 3, 'a fold\'s own line');
  doc.activeElement = root.nodes[7]; root.nodes[8].open = true; redraw(root, 'twins'); assert.deepEqual([root.nodes.indexOf(doc.activeElement), root.nodes[1].open, root.nodes[8].open], [7, undefined, true], 'the second of two alike stays the second');
  redraw(root, 'elsewhere', { place: false }); assert.equal(root.nodes.indexOf(doc.activeElement), -1, 'a new screen puts it at its title');
  root.nodes[4].textContent = 'Copied 3 times'; root.nodes[3].dataset = { n: 1 }; doc.activeElement = root.nodes[4]; redraw(root, 'a count'); assert.equal(root.nodes.indexOf(doc.activeElement), 4, 'words that change on a button known by its mark');
  root.nodes[3].dataset = { n: 1 }; root.nodes.unshift(node('summary', { dataset: { n: 1 }, textContent: 'Another' })); doc.activeElement = root.nodes[4]; redraw(root, 'folds'); assert.equal(root.nodes.includes(doc.activeElement), false, 'a fold that is gone hands its place to no other');
  const far = node('button'); doc.activeElement = far; redraw(root, 'news'); assert.equal(doc.activeElement, far, 'never taken from somewhere else');
  const drawn        = {}; redraw(drawn, 'x'); assert.equal(drawn.innerHTML, 'x');
});

/* ---- nobody does it by hand ---- */
const HOW = `We have this. Something that opens and shuts comes from src/kit/open/open.ts: a fold is the browser's <details>; over the page is box() on a <dialog>; shown by a button, among the rest, is panel(); a screen drawn anew is redraw(). Its head says which to take.
None of them fits? Say why, in a few words, in this file: OTHERS. That list is what the kit doesn't have yet.`;
/** Lifting hasn't moved over yet: its page, its scripts and its sheets. Take the line out with the move. */
const LATER = /^(strength\.html|src\/strength\/|src\/lifter3d\/|(strength|lift|limits|how-pics|reps|body|week|progress|second-screen)[\w-]*\.css)/;
/** file: [a piece of its text, why no part fits]. */
const OTHERS = {
  'front.css': ['.ap-scene {', 'a picture behind the front page, nothing to open'],
  'night.css': ['z-index: -1', 'the night sky behind everything, nothing to open'],
  'from.css': ['.fr-over', 'the look of a dialog that box() opens (src/apps/from.ts)'],
};
/** Buttons in a page's own HTML that say whether something is open, and the script whose panel() keeps them true. */
const IN_PAGES = { 'lab-open': 'src/lab-list.js', 'effort-tap': 'src/effort-pop.js', 'wk-more': 'src/start-steps.js', 'voice-check': 'src/voice-check.js' };
const BY_HAND = [
  ['opens a dialog itself', /\.showModal\b|\.setAttribute\(\s*['"`]open\b|\bdialog\w*\.show\(/g],
  ['hears Escape itself', /['"`]Esc(?:ape)?['"`]|keyCode\s*={2,3}\s*27\b/g],
  ['says by itself whether something is open', /aria-expanded|ariaExpanded/g],
  ['makes a box of something that is none', /role\s*(?:=|:|['"`]\s*,)\s*\\?['"`]?(?:alert)?dialog|aria-modal|ariaModal|\.inert\b|['"`]inert['"`]/g],
  ['shows what was hidden and the other way round, by itself', /\.hidden\s*=\s*!\s*[\w.$()'"]+\.hidden\b|toggleAttribute\(\s*['"`]hidden|classList\.toggle\(\s*['"`](?:is-)?(?:open|shown|show|visible|expanded)['"`]/g],
];
const KEEPS_A_MARK = /dataset\.\w+\s*=[^=;][^;]*(?<!==\s*)['"`]open['"`]/g;
const COVERS = /\{[^{}]*position:\s*fixed[^{}]*\}/g;
const bare = (t) => t.replace(/\/\*[^]*?\*\/|<!--[^]*?-->/g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');

/** What is wrong with a file, in words. */
function wrong(file, text) {
  if (file.startsWith('src/kit/') || LATER.test(file)) return [];
  const t = bare(text), out = [], takes = (part) => new RegExp(`import \\{[^}]*\\b${part}\\b[^}]*\\} from '[^']*kit/open/open\\.js'`).test(t), tell = (what, i) => { const line = t.slice(t.lastIndexOf('\n', i) + 1, i + 90).split('\n')[0]; if (!line.includes(OTHERS[file]?.[0] ?? '\0')) out.push(`${file}:${t.slice(0, i).split('\n').length} ${what}: ${line.trim().slice(-110)}`); };
  if (file.endsWith('.css')) { for (const m of t.matchAll(COVERS)) if (/inset:\s*0(?![\d.])(?!\s+auto|\s*auto)|(?=[^]*\btop:\s*0)(?=[^]*\bbottom:\s*0)(?=[^]*\bleft:\s*0)|100d?vh/.test(m[0]) && !/::?backdrop/.test(t.slice(t.lastIndexOf('}', m.index) + 1, m.index))) tell('lies over the whole page', m.index); return out; }
  for (const [what, re] of BY_HAND) for (const m of t.matchAll(re)) {
    if (m[0] === 'aria-expanded' && file.endsWith('.html')) { const tag = t.slice(t.lastIndexOf('<', m.index), m.index + 60); if (Object.keys(IN_PAGES).some((id) => tag.includes(`id="${id}"`))) continue; }
    tell(what, m.index);
  }
  if (!file.endsWith('.html')) {
    if (!takes('panel')) for (const m of t.matchAll(KEEPS_A_MARK)) tell('keeps a mark of its own of what is open', m.index);
    if (!takes('box')) for (const m of t.matchAll(/(['"`])dialog\1|<dialog\b/g)) tell('has a dialog that box() doesn\'t open', m.index);
  }
  return out;
}
const SRC = new URL('../../', import.meta.url);
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.js', '*.html', '*.css'], { cwd: SRC, encoding: 'utf8' }).split('\n').filter((f) => f && !/^(test|tools|metrics|docs|home|\.claude|\.github)\/|\/vendor\//.test(f)).flatMap((f) => { try { return [[f, readFileSync(new URL(f, SRC), 'utf8')]]; } catch { return []; } });
const text = Object.fromEntries(files);

test('no screen opens or shuts something by hand', () => {
  assert.ok(files.length > 200 && text['ride.html'] && text['styles.css'], `${files.length} files read`);
  assert.deepEqual(files.flatMap(([f, t]) => wrong(f, t)), [], HOW);
});

test('each dialog and each button named here belongs to the part that keeps it true', () => {
  const all = files.filter(([f]) => f.endsWith('.js')).map(([, t]) => t).join('\n');
  for (const [f, t] of files) if (f.endsWith('.html') && !LATER.test(f)) for (const [, tag] of bare(t).matchAll(/<dialog\b([^>]*)>/g)) { const id = /\bid="([^"]+)"/.exec(tag)?.[1]; assert.ok(id && (all.includes(`box($('${id}')`) || all.includes(`sheet: $('${id}')`)), `${f}: nothing hands <dialog${tag}> to box(). ${HOW}`); assert.doesNotMatch(tag, /\bopen\b/, `${id}: a dialog that is open from the start holds nothing`); }
  for (const [id, f] of Object.entries(IN_PAGES)) { assert.match(text['ride.html'], new RegExp(`id="${id}"[^>]*aria-expanded="false"`), `${id}: take its line out`); assert.match(text[f], /\bpanel\(/, f); }
  for (const [f, [piece, why]] of Object.entries(OTHERS)) { assert.ok(text[f]?.includes(piece), `${f}: take its line out`); assert.ok(why.split(' ').length > 4, f); }
});

test('planted, each is caught: ways somebody would write one of their own', () => {
  const js = { 'a dialog opened directly': "$('x').showModal();", 'and without the browser\'s help': "dialog.setAttribute('open', '');", 'not over the page, but a dialog': 'dialog.show();', 'made by code': "const d = document.createElement('dialog');", 'made by a helper': "const d = el(\"dialog\", {});", 'written as text': '`<dialog id="x">`',
    'Escape by name': "if (e.key === 'Escape') shut();", 'Escape by its old name': "if (e.key === 'Esc') shut();", 'Escape by number': 'if (e.keyCode === 27) shut();', 'its own word on whether it is open': "btn.setAttribute('aria-expanded', String(open));", 'the same as a property': 'btn.ariaExpanded = open;', 'in a drawing': '`<button aria-expanded="${open}">`',
    'a section that says it is a box': '`<section role="dialog">`', 'set by code': "s.setAttribute('role', 'dialog');", 'as a value': "el('div', { role: 'alertdialog' })", 'the page behind put out of use': "$('main').inert = true;",
    'hidden turned round': "box.hidden = !box.hidden;", 'the same through a helper': "$('box').hidden = !$('box').hidden;", 'by the attribute': "box.toggleAttribute('hidden');", 'by a class': "box.classList.toggle('is-open');", 'by a mark on the page': "document.body.dataset.menu = on ? 'open' : 'shut';" };
  for (const [what, code] of Object.entries(js)) assert.ok(wrong('src/new-screen.js', code).length, what);
  for (const html of ['<div role="dialog">', '<div aria-modal="true">', '<button id="x" aria-expanded="false">More</button>']) assert.ok(wrong('new.html', html).length, html);
  for (const css of ['.over { position: fixed; inset: 0; }', '.over { z-index: 9; inset: 0;\n position: fixed }', '.over { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }', '.over { position: fixed; height: 100dvh; }']) assert.ok(wrong('new.css', css).length, css);
  assert.ok(wrong('night.css', '.menu { position: fixed; inset: 0; }').length, 'another one in a file that is named here');
  assert.match(wrong('src/new-screen.js', "\nif (e.key === 'Escape') shut();")[0], /^src\/new-screen\.[jt]s:2 hears Escape itself/, 'it says where');
});

test('and what is none of it passes', () => {
  for (const code of ["import { panel } from './kit/open/open.js';\npanel(btn, list, { show(open) { document.body.dataset.menu = open ? 'open' : 'shut'; } });", "import { box } from './kit/open/open.js';\nconst d = document.createElement('dialog'); const b = box(d); b.open();", '`<details><summary>More</summary>x</details>`', 'd.open = !d.open;', 'box.hidden = !rows.length;', "// Escape: 'Escape'", "row.dataset.state === 'open'", "store.open = 'open';"]) assert.deepEqual(wrong('src/new-screen.js', code), [], code);
  for (const css of ['.bar { position: fixed; inset: auto 0 0; }', '.x::backdrop { position: fixed; inset: 0; }', '.note { position: fixed; top: 8px; }', '.a { position: absolute; inset: 0; }']) assert.deepEqual(wrong('new.css', css), [], css);
});
