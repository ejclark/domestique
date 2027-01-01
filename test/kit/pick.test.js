/** The kit's pick (src/kit/pick, ADR 0149): the browser's own radio and checkbox under any face, one way to say what is picked, and no group of its own anywhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseNode, enterPicks, group, optionNodes, options } from '../../src/kit/pick/pick.js';
import { boxes, byHand, pages, scripts } from './marks.js';
import { FakeDoc } from './fake-doc.js';

test('one of a few, and some of them, are written from what is picked now', () => {
  assert.equal(options({ name: 'by', now: 'b' }, [{ value: 'a', words: 'A', id: 'x' }, { value: 'b', words: '<b>B</b>', class: 'card', named: 'B, the big one' }]),
    '<label class="opt"><input id="x" type="radio" name="by" value="a" data-part="atom.pick">A</label><label class="opt card"><input type="radio" name="by" value="b" checked aria-label="B, the big one" data-part="atom.pick"><b>B</b></label>');
  assert.equal(options({ name: 'day', many: true, now: [1] }, [{ value: 0, words: 'Mo' }, { value: 1, words: 'Tu' }]).match(/type="checkbox"/g).length, 2);
  const [a, b] = optionNodes({ name: 'n', now: 2 }, [{ value: 1, words: '1' }, { value: 2, words: '2' }], new FakeDoc());
  assert.deepEqual([a.children[0].checked, b.children[0].checked, b.textContent], [false, true, '2']);
  for (const now of [0, false, '']) assert.match(options({ name: 'n', now }, [{ value: now, words: 'None' }]), / checked /, 'nought, no and nothing can be picked');
  assert.doesNotMatch(options({ name: 'n' }, [{ value: 'null', words: 'None' }]), / checked/);
});
test('a list is the browser\'s own, and what it holds now is on it', () => {
  const doc = new FakeDoc(), by = chooseNode(['By '], [{ value: 'hr', words: 'heart rate' }, { value: 'w', words: 'power' }], { id: 'm', now: 'w' }, doc).children[0];
  assert.deepEqual([by.getAttribute('data-part'), by.children.map((o) => [o.value, o.textContent, o.selected])], ['atom.pick', [['hr', 'heart rate', false], ['w', 'power', true]]]);
  assert.equal(chooseNode(null, [{ value: 1, words: '1' }], { named: 'How many' }, doc).getAttribute('aria-label'), 'How many');
  assert.throws(() => chooseNode(['By'], [{ value: 1, words: '1' }], { now: 2 }, doc), /2 isn't on its list/);
  assert.throws(() => chooseNode(null, [{ value: 1, words: '1' }], {}, doc), /say its name/);
});
test('a lie, or a group nobody can name, is refused', () => {
  const one = [{ value: 1, words: 'One' }];
  for (const [what, go] of Object.entries({ 'no group': () => options({}, one), 'two picked where one can be': () => options({ name: 'n', now: [1] }, one), 'one value where some can be': () => options({ name: 'n', many: true, now: 1 }, one), 'the same twice': () => options({ name: 'n', now: 1 }, [...one, ...one]),
    'picked by hand': () => options({ name: 'n' }, [{ value: 1, words: 'One', checked: true }]), 'pressed beside it': () => options({ name: 'n' }, [{ value: 1, words: 'One', 'aria-pressed': 'true' }]), 'no words': () => options({ name: 'n' }, [{ value: 1, words: '<svg></svg>' }]), 'nothing asked': () => group({}) })) assert.throws(go, /^Error: atom\.pick: /, what);
});
test('Enter picks, once a press; on anything else it does what it did', () => {
  let go, did = 0; enterPicks({ addEventListener: (_, f) => { go = f; } });
  const at = (ours) => ({ matches: () => ours, click: () => { did += 1; } }), key = (o) => { let kept = true; go({ key: 'Enter', preventDefault: () => { kept = false; }, ...o }); return kept; };
  assert.deepEqual([key({ target: at(true) }), key({ target: at(true), repeat: true }), key({ target: at(false) }), key({ key: 'a', target: at(true) }), did], [false, false, true, true, 1]);
});

const HOW = `We have this. Write it with the kit, src/kit/pick/pick.js: options() and group() for a few side by side (any face, a picture too), optionNodes() makes elements. chooseNode() a list that opens. The style asks for :has(:checked).
Is it a press that stays on, or where somebody is? Where somebody is carries aria-current. A press that stays on goes in OWN in this file, with why.`;
/** What says "pressed" and isn't a pick: how many times in a file, and why. */
const OWN = {
  'src/app.js': [1, 'Pause: the ride stands still until Resume'],
  'src/dinner/main.js': [1, 'Nope, Maybe, Yum: a press that votes and goes on to the next plate; pressed is how you voted before'],
  'src/strength/body-ui.js': [1, 'one of six round a picture of the body, each with a line to its muscle: it could be a pick, and the picture has to move with it'],
  'src/strength/finish/page.js': [1, 'how hard it was, 1 to 10: a second press takes it back, which a radio never does'],
  'src/strength/week-ui.js': [1, 'a day\'s card, which turns the page under it to that day'],
  'src/strength/look-round.js': [1, 'the way round him that the camera stands: pressed again, it goes there again'],
  'src/strength/position-ui.js': [1, 'the microphone: Talk'],
  'src/how-said-page.js': [4, 'a word he marks as not true: stays pressed'],
};
test('no script makes a group or a list of its own', () => { for (const [f, t] of scripts) assert.equal(byHand(t).pick.length, OWN[f]?.[0] ?? 0, `${f}: ${byHand(t).pick.join('\n')}\n${HOW}`); });

/** What is wrong with a page's picks: every input and list is what the kit writes, stands in a group with a name, and nothing else says that it is picked. */
export function wrongPicks(html, pressed = []) {
  const out = boxes(html).filter((b) => b.tag === 'select' || b.is.type === 'radio' || b.is['data-part'] === 'atom.pick').flatMap((b) => {
    const { type, name, value, checked, 'data-part': _, 'aria-label': named, 'aria-labelledby': by, ...is } = b.is;
    try {
      if (b.tag === 'select') return is['data-part'] || b.is['data-part'] !== 'atom.pick' || !(named || by || b.label) ? [`${b.whole.slice(0, 80)}: a list says which part it is and has a name`] : [];
      const right = options({ name, many: type === 'checkbox', now: type === 'checkbox' ? (checked ? [value] : []) : checked ? value : null }, [{ value, words: b.label, named, ...is }]).replace(/^<label class="opt">|[^>]*<\/label>$/g, '');
      return right === b.whole ? [] : [`${b.whole}\n  write it as ${right}`];
    } catch (e) { return [`${b.whole}\n  ${e.message}`]; }
  });
  const bare = html.replace(/<!--[^]*?-->/g, '');
  for (const m of bare.matchAll(/<(\w+)\b((?:"[^"]*"|[^">])*)>\s*<label class="opt/g)) if (!/role="(radiogroup|group)"/.test(m[2]) || !/aria-label/.test(m[2])) out.push(`${m[0].slice(0, 80)}: the box round them says what is asked, group()`);
  for (const m of bare.matchAll(/<\w+\b(?:"[^"]*"|[^">])*(role="(?:tab|radio|option)"|aria-(?:selected|checked|pressed)=|data-on=)(?:"[^"]*"|[^">])*>/g)) if (!pressed.some((id) => m[0].includes(`id="${id}"`))) out.push(`${m[0].slice(0, 100)}: ${m[1]}`);
  return out;
}
test('no page has a group or a list of its own', () => assert.deepEqual(pages.flatMap(([f, t]) => wrongPicks(t, f === 'ride.html' ? ['pause'] : []).map((w) => `${f}: ${w}`)), [], HOW));

test('no style looks for what is picked anywhere but in the input', () => {
  for (const f of ['styles.css', 'theme.css', 'start.css', 'start-pages.css', 'today.css', 'dinner.css', 'lab-mode.css', 'feedback.css']) for (const line of readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').split('\n')) assert.doesNotMatch(line, /\.(seg|wk-card|opt|td-grid|moods|ways|sides|chips|carry-q)\b[^{,]*\[(data-on|aria-(pressed|checked|selected))/, `${f}: ${line.slice(0, 120)}`);
});

test('planted, each is caught; what is another part passes', () => {
  for (const js of ['`<select id="a">`', "el('select', {})", "document.createElement('select')", '`<input type="radio">`', "make('input', { type: 'radio' })", "b.setAttribute('role', 'radio')", '`<div role="tablist">`', "b.setAttribute('aria-checked', 'true')", '`<button aria-pressed="${on}">`', "b.setAttribute('aria-pressed', on)", 'b.ariaPressed = on', 'b.ariaSelected = true', "{ role: 'option' }", "toggleAttribute('aria-selected', on)"]) assert.equal(byHand(js).pick.length, 1, js);
  for (const js of ["root.querySelector('[aria-pressed=\"true\"]')", "a.closest('select')", 'x.select()', '// role="radio"', "b.setAttribute('aria-current', 'true')"]) assert.equal(byHand(js).pick.length, 0, js);
  for (const html of ['<select><option value="a">A</option></select>', '<label class="opt"><input type="radio" name="a" value="1" data-part="atom.pick"></label>', '<div role="radiogroup" aria-label="By"><label class="opt"><input name="a" type="radio" value="1" data-part="atom.pick">A</label></div>', '<button role="tab">A</button>', '<button aria-pressed="true">A</button>', '<button data-on="true">A</button>', `<div>${options({ name: 'a' }, [{ value: 1, words: 'A' }])}</div>`]) assert.equal(wrongPicks(html).length, 1, html);
  assert.deepEqual(wrongPicks(`<div ${group({ named: 'By' })}>${options({ name: 'a', now: 1 }, [{ value: 1, words: 'A' }, { value: 2, words: 'B' }])}</div><button aria-current="true">A</button>`), []);
});
