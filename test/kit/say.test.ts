/** What the kit says (src/kit/say, ADR 0152): a line is seen and heard from one value, once; of the notes that come by themselves one shows, by one order; and no message is written any other way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { saidLine, saidNode, say, drawn, hear, GONE_MS, MEETS_MS } from '../../src/kit/say/said.ts';
import { notes, first, fits, ORDER, READ_MS, SLIP_MS } from '../../src/kit/say/notes.ts';

/** Enough of a page to hear with: elements with children, attributes and a place in the tree. */
function page() {
  const doc = { dialogs: [], querySelectorAll: () => doc.dialogs };
  const el = (tag) => {
    const e = { tag, children: [], attrs: {}, dataset: {}, hidden: false, on: {}, up: null, textOwn: '', ownerDocument: doc,
      get textContent() { return e.textOwn + e.children.map((c) => c.textContent).join(''); }, set textContent(v) { e.textOwn = String(v); e.children = []; e.writes = (e.writes ?? 0) + 1; },
      get id() { return e.attrs.id ?? ''; }, get className() { return e.attrs.class ?? ''; }, get ariaLive() { return e.attrs['aria-live']; },
      setAttribute: (k, v) => { e.attrs[k] = v; if (k.startsWith('data-')) e.dataset[k.slice(5)] = v; },
      append: (...c) => { for (const x of c) { x.up = e; e.children.push(x); } }, remove: () => { e.up.children = e.up.children.filter((c) => c !== e); },
      contains: (x) => x === e || e.children.some((c) => c.contains(x)), checkVisibility: () => !e.hidden && (e.up ? e.up.checkVisibility() : true),
      addEventListener: (k, f) => (e.on[k] ??= []).push(f), querySelectorAll: () => e.children.flatMap((c) => [...(c.dataset.said !== undefined ? [c] : []), ...c.querySelectorAll()]) };
    return e;
  };
  doc.createElement = el; doc.body = el('body');
  const time = { now: 0, due: [] }, later = (f, ms = 0) => time.due.push([time.now + ms, f]);
  const run = (ms) => { const end = time.now + ms; for (;;) { time.due.sort((a, b) => a[0] - b[0]); if (!time.due.length || time.due[0][0] > end) break; const [at, f] = time.due.shift(); time.now = at; f(); } time.now = end; };
  const lines = (on = doc.body) => on.children.filter((c) => c.dataset.hear !== undefined), heard = (on?) => lines(on).flatMap((l) => l.children.map((c) => c.textContent));
  return { doc, el, run, later, clock: () => time.now, heard, lines };
}
/** say() uses the page's own timers. */
const withTimers = (p, f) => { const real = globalThis.setTimeout; globalThis.setTimeout = p.later; try { f(); } finally { globalThis.setTimeout = real; } };

test('a line says which part it is, and what follows from it can\'t be written by hand', () => {
  assert.equal(saidLine('Copied.', { id: 'x', class: 'hint' }), '<p id="x" class="hint" data-said>Copied.</p>');
  assert.equal(saidLine('', { tag: 'span', class: 'a"b' }), '<span class="a&quot;b" data-said></span>');
  for (const is of [{ role: 'status' }, { 'aria-live': 'polite' }, { hidden: true }, { 'data-said': 'x' }, { tag: 'section' }, { 'a b': 1 }]) assert.throws(() => saidLine('x', is), /^Error: atom\.said: /, JSON.stringify(is));
  const { doc } = page(), n = saidNode('<b>', { class: 'hint' }, doc);
  assert.deepEqual([n.tag, n.textContent, n.attrs], ['p', '<b>', { class: 'hint', 'data-said': '' }]);
});

test('what it says is heard once: when it can be seen, when it is new, and again only for who asked again', () => {
  const p = page(), line = p.el('p'); p.doc.body.append(line);
  withTimers(p, () => {
    say(line, 'Copied.'); p.run(MEETS_MS - 1); assert.deepEqual(p.heard(), [], 'a screen reader meets the unseen line first'); p.run(1); assert.deepEqual(p.heard(), ['Copied.']);
    const writes = line.writes; say(line, 'Copied.'); p.run(200); assert.deepEqual([p.heard(), line.writes], [['Copied.'], writes], 'the same words, drawn again');
    say(line, 'Copied.', { again: true }); p.run(0); assert.deepEqual(p.heard(), ['Copied.', 'Copied.'], 'pressed once more');
    p.run(GONE_MS); assert.deepEqual(p.heard(), [], 'and nobody finds it lying there later');
    line.hidden = true; say(line, 'No key saved.'); p.run(200); assert.deepEqual([line.textContent, p.heard()], ['No key saved.', []], 'nothing is said of what can\'t be seen');
    line.hidden = false; say(line, ''); p.run(200); assert.deepEqual([line.textContent, p.heard()], ['', []]);
    say(null, 'Copied.'); say({ textContent: '' }, 'Copied.'); // a page without the line, and a stand-in
  });
});

test('there is one unseen line a page for each urgency, and one of its own in a box that holds the page back', () => {
  const p = page(), o = { doc: p.doc, later: p.later };
  hear('One.', o); hear('Two.', o); hear('Now!', { ...o, urgent: true }); p.run(MEETS_MS);
  assert.deepEqual(p.lines().map((l) => [l.attrs['aria-live'], l.children.length]), [['polite', 2], ['assertive', 1]]);
  const box = p.el('dialog'); p.doc.dialogs.push(box); hear('Inside.', o); p.run(MEETS_MS);
  assert.deepEqual([p.heard(box), p.heard().includes('Inside.')], [['Inside.'], false]);
});

test('a screen drawn anew hands over what is new on it, once', () => {
  const p = page(), root = p.el('main'); p.doc.body.append(root);
  const draw = (words, more = {}) => { root.children = []; const n = saidNode(words, { id: 'x', ...more }, p.doc); root.append(n); withTimers(p, () => drawn(root)); p.run(200); return p.heard(); };
  assert.deepEqual(draw(''), []); assert.deepEqual(draw('Signing in…'), ['Signing in…']); assert.deepEqual(draw('Signing in…'), ['Signing in…']);
  assert.deepEqual(draw('Done.'), ['Signing in…', 'Done.']); draw(''); assert.deepEqual(draw('Done.'), ['Signing in…', 'Done.', 'Done.'], 'gone and back is new');
  draw('No room.', { 'data-urgent': 'true' }); assert.deepEqual(p.lines().map((l) => l.attrs['aria-live']), ['polite', 'assertive']);
});

const KEYS = Object.keys(ORDER);
/** The notes on a page of their own: what shows, what was told, and a press. */
function lane() {
  const p = page(), box = p.el('div'), body = p.doc.body, told = []; body.append(box);
  const n = notes(box, { clock: p.clock, later: p.later, body, tell: (w, { urgent }) => told.push(urgent ? `${w}!` : w) });
  const made = Object.fromEntries(KEYS.map((k) => { const e = p.el('p'); e.textContent = k; e.hidden = true; box.append(e); return [k, e]; })), next = box.children[0];
  return { ...p, n, box, body, told, next, made, put: (...ks) => ks.forEach((k) => n.set(k, made[k])), over: (...ks) => ks.forEach((k) => n.set(k, null)), shows: () => KEYS.filter((k) => !made[k].hidden).join(), more: () => (next.hidden ? '' : next.textContent), press: () => next.on.click[0]() };
}

test('whatever comes together, in any order, one shows: the one that matters most, and the rest are counted and one press away', () => {
  let seed = 7; const any = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let t = 0; t < 400; t += 1) {
    const l = lane(), on = new Set(); l.body.dataset.riding = String(any(2) === 1); l.body.dataset.paused = String(any(2) === 1);
    for (let i = 0; i < 12; i += 1) { const k = KEYS[any(KEYS.length)]; if (any(3)) { l.put(k); on.add(k); } else { l.over(k); on.delete(k); } if (any(4) === 0) l.run(any(READ_MS)); const up = l.shows(); assert.ok(!up.includes(','), `two at once: ${up}`); }
    l.run(READ_MS);
    const fit = KEYS.filter((k) => on.has(k) && fits(k, l.body.dataset.riding === 'true', l.body.dataset.paused === 'true'));
    assert.equal(l.shows(), fit[0] ?? ''); assert.equal(l.more(), fit.length > 1 ? `${fit.length - 1} more` : '');
    const met = fit.map(() => { const at = l.shows(); if (fit.length > 1) l.press(); return at; }); assert.deepEqual(met.toSorted(), fit.toSorted(), 'each is reached');
  }
});

test('what matters more waits until the one showing could be read; what he turned to stays, but for news that matters more', () => {
  const l = lane(); l.put('update'); l.run(1000); l.put('room'); assert.equal(l.shows(), 'update'); l.run(READ_MS - 1000); assert.equal(l.shows(), 'room');
  l.press(); assert.equal(l.shows(), 'update'); l.run(60000); assert.equal(l.shows(), 'update', 'he turned to it');
  l.put('bluetooth'); l.run(READ_MS); assert.equal(l.shows(), 'update', 'less than what he reads'); l.put('voice'); assert.equal(l.shows(), 'room', 'news that matters more: back to the top');
  const m = lane(); m.put('sensors', 'wake'); m.press(); assert.equal(m.shows(), 'wake'); m.run(READ_MS); m.put('sensors'); assert.equal(m.shows(), 'wake', 'no news'); m.made.sensors.textContent = 'strap and pedals'; m.put('sensors'); assert.equal(m.shows(), 'sensors', 'the second sensor is news too');
});

test('the answer to a press comes at once, and news that matters more still takes its place', () => {
  const l = lane(); l.put('bluetooth', 'update'); l.run(1000); l.n.set('ride', l.made.ride, { asked: true }); assert.equal(l.shows(), 'ride'); l.run(READ_MS); l.put('voice', 'wake'); assert.equal(l.shows(), 'ride', 'its Undo isn\'t pushed away by what only a ride needs'); l.put('room'); assert.equal(l.shows(), 'room');
});

test('each is told once, the grave ones at once; the same note set again with other words is told again', () => {
  const l = lane(); l.put('update'); l.put('update'); assert.deepEqual(l.told, ['update']);
  l.run(READ_MS); l.put('sensors'); assert.deepEqual(l.told, ['update', 'sensors!']);
  l.made.sensors.textContent = 'pedals'; l.put('sensors'); assert.deepEqual(l.told.at(-1), 'pedals!');
});

test('in a ride only what the ride needs shows; a newer version waits for the pause, and how the last ride went for the end', () => {
  assert.deepEqual(KEYS.filter((k) => fits(k, true, false)), ['room', 'sensors', 'voice', 'wake']);
  assert.deepEqual(KEYS.filter((k) => fits(k, true, true) && !fits(k, true, false)), ['update']);
  assert.ok(KEYS.every((k) => fits(k, false, false)));
});

test('a press that lands on a note as it changes by itself was for the one before, and does nothing', () => {
  const l = lane(), tap = (on) => { let stopped = false; l.box.on.click[0]({ target: on, preventDefault() {}, stopImmediatePropagation() { stopped = true; } }); return stopped; };
  l.put('sensors', 'voice'); l.over('sensors'); assert.equal(tap(l.made.voice), true); l.run(SLIP_MS); assert.equal(tap(l.made.voice), false);
  l.made.voice.textContent = 'other words'; l.put('voice'); assert.equal(tap(l.made.voice), true, 'its buttons may have moved under his finger'); l.run(SLIP_MS);
  l.put('wake'); l.press(); assert.equal(tap(l.made.wake), false, 'he brought this one up himself'); assert.equal(first([], 'room', true, false), null);
});

test('the button says how many wait, in one word more for two; and news behind the one that shows leaves a press on it alone', () => {
  const l = lane(), said = () => l.next.attrs['aria-label']; l.put('voice', 'update'); assert.equal(said(), '1 more note'); l.put('bluetooth'); assert.equal(said(), '2 more notes');
  l.run(SLIP_MS); let stopped = false; l.made.update.textContent = 'other words'; l.put('update');
  l.box.on.click[0]({ target: l.made.voice, preventDefault() {}, stopImmediatePropagation() { stopped = true; } }); assert.equal(stopped, false, 'nothing moved under his finger');
});

test('a note without a place in the order is refused, and every place says why it is there', () => {
  assert.throws(() => lane().n.set('sale', {}), /sale has no place in ORDER/);
  for (const [k, o] of Object.entries(ORDER)) assert.ok(o.why.split(' ').length > 4, k);
});

const SRC = new URL('../../', import.meta.url);
const list = (...what) => execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', ...what], { cwd: SRC, encoding: 'utf8' }).split('\n').filter((f) => f && !f.includes('/vendor/'));
const files = list('src', ':(glob)*.html').filter((f) => /\.(m?[jt]s|html)$/.test(f) && !f.startsWith('src/kit/say/')).map((f) => [f, readFileSync(new URL(f, SRC), 'utf8')]);

const HOW = `We have this message. The answer to a press, in its place: say(), saidLine() or saidNode() from src/kit/say/said.ts, heard by itself. A note that comes by itself, over a screen: a place in ORDER and notes.set() from src/kit/say/notes.ts.
Neither fits? Name it in OTHERS (test/kit/say.test.ts) by a piece of its text, with why, in a few words. That list is what the kit doesn't have yet.`;

/** Files left out whole, to be moved later. None today. */
const LATER = /^$/;
/** What only looks like a message, or is one that the kit can't bring: a piece of its text, and why. */
const OTHERS = {
  'id="boot-failed"': 'shown by the style sheet when no script of ours came to run',
  'id="pf-summary"': 'a reading: how many sensors are ready, with the list under it',
  'id="voice-check-state"': 'the small line of a button, part of its words',
  'id="rests"': 'a reading: which stretch of the curve is picked',
  'id="talk-said"': 'the coach\'s own strip: what is said aloud, written',
  'id="talk-check-list"': 'a list that grows with what the microphone heard',
  'id="hear"': 'a page of one screen at a time, read whole at each step',
  'id="said"': 'a page of one screen at a time, read whole at each step',
  "shout.setAttribute('role', 'alert')": 'not moved yet: the talk page says that it hears nothing',
  "told.setAttribute('role', 'status')": 'not moved yet: the talk page says how the talk stands',
  "line.setAttribute('role', 'alert')": 'what is wrong with a box, under that box: src/kit/type/field.ts sayWrong()',
  'id="two"': 'a page of one screen at a time, read whole at each step',
  'id="dn"': 'the dish itself: a swipe puts the next one in its place',
  'class="gear-lost"': 'a sign in the corner: an icon and one word',
  "offer.textContent = 'Feedback saved": 'the button that was pressed says so itself',
  "e.target.textContent = 'Copied'": 'the button that was pressed says so itself',
  "quick.textContent = 'Copied, now paste it'": 'the button that was pressed says so itself',
  'id="buddy-state"': 'how the microphone stands, all the time',
  'id="week-note"': 'a question with its answers, held by the plan',
  'id="ask-box"': 'a question with its answers, and the coach asks it aloud',
  "box.setAttribute('role', 'status')": 'a question with its answers: this weight, or the safe one',
  'id="can-say"': 'a list of what can be said, when they ask for it',
  'class="st-set-next"': 'a reading: the next workout as the settings make it',
  'id="body-pick"': 'the name of the part they picked, over its own page',
  'class="st-pos-words"': 'the step of a lesson, read as it turns',
  "if (many) { text.setAttribute('aria-live'": 'a tip in a row of them, read as it turns',
  'setTimeout(() => stood.remove(), MELT': 'the picture before, melting into the next',
};
const WORDS = '(?:Copied|Saved|Sent|Deleted|Kept|Not saved|Not sent|Done[.:]|Couldn.?t|Could not|Can.?t|Something went wrong|Try again|[\\w ]{0,24} (?:saved|copied|failed)\\b)';
/** Ways a message is written by hand: what gives each away. */
const SIGNS = [
  [/(?<![\w-])aria-?live(?![\w-])(?!['"`]?\s*[=,:\]]+\s*\\?['"`]off)/gi, 'a live region'],
  [/(?<![\w-])role\b['"`\]]*\s*[=,:]\s*\\?['"`](?:status|alert|log)\b/g, 'a live region'],
  [/<output\b|(?<![.\w$])[\w$.]+\(\s*['"`]output['"`]/g, 'a live region'],
  [/\bariaNotify\b/g, 'words handed to a screen reader'],
  [/(?:\bclass(?:Name)?|\bid)\b\s*[=:]\s*\\?["'`][^"'`<>]*?(?<![a-z])(?:toast|snack(?:bar)?|flash-?(?:note|message)|notice|notification|alert)s?(?![a-z])/gi, 'named as a message'],
  [new RegExp(`\\.(?:textContent|innerText|innerHTML)\\s*=\\s*['"\`](?:<[^>]*>)*${WORDS}`, 'g'), 'an answer nobody hears'],
  [new RegExp(`\\.(?:replaceChildren|append|prepend)\\(\\s*['"\`]${WORDS}`, 'g'), 'an answer nobody hears'],
  [new RegExp(`\\btextContent\\s*:\\s*['"\`]${WORDS}`, 'g'), 'an answer nobody hears'],
  [/setTimeout\(\s*(?:\(\)|function ?\(\))\s*(?:=>)?\s*\{?\s*(?:void )?[\w$.?]+\.(?:remove\(\)|hidden = true|classList\.(?:remove|add)\()/g, 'something that goes away by a clock'],
];
/** Comments out, lines and places kept. Only whole ones: a // in an address is no comment. */
const bare = (t, html) => t.replace(html ? /<!--[^]*?-->/g : /\/\*[^]*?\*\/|(?<=^|[\s;,{}()])\/\/ [^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
/** What is written by hand in a file, in words. */
function byHand(f, text, known = OTHERS) {
  const t = bare(text, f.endsWith('.html')), out = [];
  for (const [sign, what] of SIGNS) for (const m of t.matchAll(sign)) {
    const from = Math.max(t.lastIndexOf('<', m.index), t.lastIndexOf('\n', m.index), m.index - 160), near = t.slice(Math.max(0, from), m.index + 160).split('\n')[t[from] === '\n' ? 1 : 0] ?? '';
    if (Object.keys(known).some((k) => near.includes(k))) continue;
    out.push(`${f}:${t.slice(0, m.index).split('\n').length}: ${what}: ${near.trim().slice(0, 110)}`);
  }
  return out;
}

test('no page and no script writes a message of its own', () => {
  assert.deepEqual(files.filter(([f]) => !LATER.test(f)).flatMap(([f, t]) => byHand(f, t)), [], HOW);
});

test('each line in a page is letter for letter what the kit writes', () => {
  let n = 0;
  for (const [f, t] of files) for (const [whole, tag, attrs] of t.matchAll(/<([a-z]+)((?:\s+[\w-]+="[^"]*"|\s+[\w-]+)*)>/g)) if (/\sdata-said\b/.test(attrs)) {
    const is = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]));  n += 1;
    assert.equal(saidLine('', { tag, ...is }), `${whole}</${tag}>`, f);
  }
  assert.ok(n >= 11, `only ${n} lines found: does this still read them?`);
});

test('planted, each is caught: ways somebody would write a message of their own; and what is none passes', () => {
  const caught = ['<p role="status"></p>', "<p role='alert'>x</p>", '`<p class="x" role=\\"status\\">${t}</p>`', "n.setAttribute('role', 'status')", 'n.setAttribute("aria-live", "polite")', "n.ariaLive = 'assertive'", "el('p', { role: 'alert' })", "el('p', { 'aria-live': 'polite' })", "n.role = 'status'",
    '<output id="x"></output>', "doc.createElement('output')", 'el("output", {})', "document.ariaNotify('Saved')", '<div class="x-toast">', "make('div', { className: 'snackbar' })", '<p id="alert">', "said.textContent = 'Copied.'", '$("x").textContent = "Couldn\'t copy here."', "n.innerHTML = '<b>Saved</b>'", 'n.textContent = `Ride saved`',
    "box.replaceChildren('Copied')", "el('p', { textContent: 'Not saved: no room.' })", 'setTimeout(() => note.remove(), 3000)', 'setTimeout(() => { n.hidden = true; }, 4000)', "setTimeout(() => n.classList.remove('up'), 2000)"];
  for (const t of caught) assert.ok(byHand('src/x.js', t, {}).length >= 1, t);
  const fine = ['<section aria-live="off">', "node.ariaLive = 'off'", '<div role="alertdialog">', '<button role="switch">', "// role=\"status\" was here\n", '/* aria-live="polite" */', "say(note, 'Copied.')", "action('Save', { does: 'save' })", "b.textContent = 'Save'", "const toast = (r) => many(r)", "statusOf('log')", "h.textContent = 'Saved workouts'.length", "setTimeout(() => show(''), 3000)", 'class="alerted"', "import { say } from './kit/say/said.ts'"];
  assert.deepEqual(fine.filter((t) => byHand('src/x.js', t, {}).length), ["h.textContent = 'Saved workouts'.length"], 'a title that begins with such a word has to be named: the one price of it');
  assert.equal(byHand('src/x.js', "a.textContent = 'Copied'; // offer.textContent = 'Feedback saved").length, 1, 'a comment excuses nothing');
});

test('what is named here is still there, and says why', () => {
  for (const [k, why] of Object.entries(OTHERS)) { assert.ok(why.split(' ').length > 5, k); assert.ok(files.some(([f, t]) => !LATER.test(f) && t.includes(k)), `${k}: take its line out`); }
});
