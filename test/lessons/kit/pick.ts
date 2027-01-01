/** One of a few, and some of a few, come from the kit (ADR 0149): the browser's own radio and checkbox under any face, in a group that says what is asked, and one way to say what is picked. A page holds, letter for letter, what options() writes. */
import { group, options } from '../../../src/kit/pick/pick.ts';
import { bare, place, places, boxesMade, held, isScript, lineAt, boxes, type Found } from '../../kit/code.ts';

export const how = `src/kit/pick/pick.ts: options() and group() for a few side by side (any face, a picture too), optionNodes() makes elements. chooseNode() a list that opens. The style asks for :has(:checked).`;
export const not = /^src\/kit\//;
function inPage(html: string): Found[] {
  const t = bare(html, '.html');
  return [...boxes(html).filter((b) => b.tag === 'select' || b.is.type === 'radio' || b.is['data-part'] === 'atom.pick').flatMap((b) => held(b, () => {
    const { type, name, value, checked, 'data-part': part, 'aria-label': named, 'aria-labelledby': by, ...is } = b.is;
    if (b.tag === 'select') { if (part !== 'atom.pick' || !(named || by || b.label)) throw new Error('a list says which part it is and has a name'); return b.whole; }
    return options({ name, many: type === 'checkbox', now: type === 'checkbox' ? (checked ? [value] : []) : checked ? value : null }, [{ value, words: b.label, named, ...is }]).replace(/^<label class="opt">|[^>]*<\/label>$/g, '');
  })),
  ...[...t.matchAll(/<(\w+)\b((?:"[^"]*"|[^">])*)>\s*<label class="opt/g)].filter((m) => !/role="(radiogroup|group)"/.test(m[2]) || !/aria-label/.test(m[2])).map((m) => place(t, m.index + 1, 'the box round them says what is asked, group()')),
  ...[...t.matchAll(/<\w+\b(?:"[^"]*"|[^">])*>/g)].filter((m) => /\s(role="(tab|radio|option)"|aria-(selected|checked|pressed)=|data-on=)/.test(m[0])).map((m) => ({ line: lineAt(t, m.index), what: `says itself what is picked: ${m[0]}` }))];
}
/** A style that looks for what is picked anywhere but in the input. */
const STYLE: [string, RegExp][] = [['asks for a mark, and the input knows: :has(:checked)', /\.(seg|wk-card|opt|td-grid|moods|ways|sides|chips|carry-q)\b[^{,\n]*\[(data-on|aria-(pressed|checked|selected))/g]];
export const look = (code: string, file: string): Found[] => (file.endsWith('.html') ? inPage(code) : file.endsWith('.css') ? places(bare(code, file), STYLE) : isScript(file) ? boxesMade(code, file, 'pick') : []);

/** What says "pressed" and isn't a pick. Where somebody is carries aria-current. */
export const known = [
  ['ride.html', 'id="pause"', 'Pause: the ride stands still until Resume'],
  ['src/app.ts', 1, 'Pause: the ride stands still until Resume'],
  ['src/dinner/main.ts', 1, 'Nope, Maybe, Yum: a press that votes and goes on to the next plate; pressed is how you voted before'],
  ['src/strength/body-ui.ts', 1, 'one of six round a picture of the body, each with a line to its muscle: it could be a pick, and the picture has to move with it'],
  ['src/strength/finish/page.ts', 1, 'how hard it was, 1 to 10: a second press takes it back, which a radio never does'],
  ['src/strength/week-ui.ts', 1, 'a day\'s card, which turns the page under it to that day'],
  ['src/strength/look-round.ts', 1, 'the way round him that the camera stands: pressed again, it goes there again'],
  ['src/strength/position-ui.ts', 1, 'the microphone: Talk'],
  ['src/how-said-page.ts', 4, 'a word he marks as not true: stays pressed'],
];

/** Beside Pause, on its line. */
export const never = [['ride.html', '<button aria-pressed="true"><b>A</b></button><button id="pause" class="lap pause ride-only" aria-pressed="false">Pause</button>']];

export const caught = [
  ['new.css', '.seg [aria-pressed="true"] { color: red }'],
  '`<select id="a">`', "el('select', {})", "document.createElement('select')", '`<input type="radio">`', "make('input', { type: 'radio' })", "b.setAttribute('role', 'radio')", '`<div role="tablist">`', "b.setAttribute('aria-checked', 'true')", '`<button aria-pressed="${on}">`', "b.setAttribute('aria-pressed', on)", 'b.ariaPressed = on', 'b.ariaSelected = true', "{ role: 'option' }", "toggleAttribute('aria-selected', on)",
  ...['<select><option value="a">A</option></select>', '<label class="opt"><input type="radio" name="a" value="1" data-part="atom.pick"></label>', '<div role="radiogroup" aria-label="By"><label class="opt"><input name="a" type="radio" value="1" data-part="atom.pick">A</label></div>', '<button role="tab">A</button>', '<button aria-pressed="true">A</button>', '<button data-on="true">A</button>', `<div>${options({ name: 'a' }, [{ value: 1, words: 'A' }])}</div>`].map((t) => ['new.html', t]),
];
export const fine = [
  "root.querySelector('[aria-pressed=\"true\"]')", "a.closest('select')", 'x.select()', '// role="radio"', "b.setAttribute('aria-current', 'true')",
  ...[`<div ${group({ named: 'By' })}>${options({ name: 'a', now: 1 }, [{ value: 1, words: 'A' }, { value: 2, words: 'B' }])}</div><button aria-current="true">A</button>`].map((t) => ['new.html', t]),
  ['new.css', '.seg label:has(:checked) { color: red }'],
];
